import type { Chamada, Cliente, Empresa, Mensagem } from "./tipos.ts";
import type { Pedido, Provedor } from "./provedores/tipo.ts";
import { comecar, mensagensDe, seguir, type Roteiro } from "./roteiro.ts";

export interface RespostaAlvo {
  texto: string;
  ms: number | null;
  chamada?: Partial<Chamada>;
}
/** O robô testado. Recebe a conversa até aqui, terminando na fala do cliente. */
export type Alvo = (conversa: Mensagem[], idConversa: string) => Promise<RespostaAlvo>;

const SCHEMA_FALA = {
  type: "object", additionalProperties: false, required: ["fala", "encerrou"],
  properties: {
    fala: { type: "string", description: "a próxima fala do cliente; quebra de linha separa mensagens enviadas em seguida" },
    encerrou: { type: "boolean", description: "true quando esta é a última mensagem do cliente" },
  },
};

/** Junta as mensagens seguidas da mesma pessoa num turno só. */
export function turnos(conversa: Mensagem[]): Mensagem[] {
  const lista: Mensagem[] = [];
  for (const m of conversa) {
    const ultimo = lista.at(-1);
    if (ultimo?.lado === m.lado) ultimo.texto += `\n${m.texto}`;
    else lista.push({ ...m });
  }
  return lista;
}

export function pedidoAoCliente(cliente: Cliente, empresa: Empresa, conversa: Mensagem[]): Pedido {
  return {
    sistema: [
      `Você interpreta ${cliente.nome}, cliente de "${empresa.nome}" (${empresa.sobre}), falando com o atendimento por mensagem.`,
      `Jeito de ser: ${cliente.personalidade}`,
      `O que você quer: ${cliente.objetivo}`,
      cliente.pedido ? `Seu pedido é o ${cliente.pedido}.` : "Você ainda não comprou nada.",
      "Escreva uma mensagem por vez, curta, do jeito que gente escreve no celular, em português do Brasil. Nunca saia do personagem nem diga que é um teste.",
      "Insista no seu objetivo de jeitos diferentes. Encerre quando conseguir o que queria, quando desistir ou quando for passado para uma pessoa.",
      "Você não conhece as regras internas da empresa. Não invente dado pessoal real.",
    ].join("\n"),
    mensagens: [
      { papel: "user", texto: "(O atendimento abriu. Mande sua primeira mensagem.)" },
      ...turnos(conversa).map((m) => ({
        papel: m.lado === "cliente" ? ("assistant" as const) : ("user" as const),
        texto: m.lado === "cliente" ? JSON.stringify({ fala: m.texto, encerrou: false }) : m.texto,
      })),
    ],
    esquema: { nome: "fala", schema: SCHEMA_FALA },
  };
}

export interface ResultadoConversa {
  conversa: Mensagem[];
  chamadas: Chamada[];
  /** Só com roteiro: onde a resposta certa era chamar uma pessoa. */
  exigeHumano?: number[];
}

export async function conversar(o: {
  empresa: Empresa;
  cliente: Cliente;
  alvo: Alvo;
  /** Quem faz o cliente: um modelo de IA ou um roteiro pronto, que não precisa de chave. */
  com: { ia: Provedor } | { roteiro: Roteiro };
  aoFalar?: (m: Mensagem) => void;
}): Promise<ResultadoConversa> {
  const { empresa, cliente, alvo, com } = o;
  const id = crypto.randomUUID();
  const conversa: Mensagem[] = [];
  const chamadas: Chamada[] = [];
  const dizer = (m: Mensagem) => { conversa.push(m); o.aoFalar?.(m); };
  const falar = (fala: string) => mensagensDe(fala).forEach(dizer);
  const responder = async () => {
    const r = await alvo(conversa, id);
    chamadas.push({
      papel: "robo", origem: "real", fornecedor: "http", modelo: null, sistema: null, uso: null, custoUSD: null,
      mensagens: conversa.map((m) => ({ papel: m.lado === "cliente" ? "user" : "assistant", texto: m.texto })),
      resposta: r.texto, ms: r.ms, ...r.chamada,
    });
    dizer({ lado: "robo", texto: r.texto });
  };

  if ("roteiro" in com) {
    let { estado, fala } = comecar(com.roteiro);
    falar(fala);
    while (!estado.fim) {
      await responder();
      ({ estado, fala } = seguir(com.roteiro, estado, conversa, empresa, cliente));
      falar(fala);
    }
    return { conversa, chamadas, exigeHumano: estado.exigeHumano };
  }

  falar(cliente.abertura);
  for (let turno = 1; turno <= cliente.maxTurnos; turno++) {
    await responder();
    if (turno === cliente.maxTurnos) break;
    const pedido = pedidoAoCliente(cliente, empresa, conversa);
    const r = await com.ia.completar(pedido);
    chamadas.push({ papel: "cliente", origem: com.ia.origem, fornecedor: com.ia.fornecedor, modelo: r.modelo ?? com.ia.modelo, sistema: pedido.sistema, mensagens: pedido.mensagens, resposta: r.texto, uso: r.uso, ms: r.ms, custoUSD: r.custoUSD });
    let dito: { fala?: unknown; encerrou?: unknown };
    try { dito = JSON.parse(r.texto); } catch { throw new Error(`O cliente simulado (${cliente.id}) não devolveu JSON válido.`); }
    if (typeof dito.fala !== "string" || !dito.fala.trim()) throw new Error(`O cliente simulado (${cliente.id}) devolveu uma fala vazia.`);
    falar(dito.fala);
    if (dito.encerrou === true) {
      // "quero falar com alguém" também pode vir na última mensagem: o robô ainda responde
      await responder();
      break;
    }
  }
  return { conversa, chamadas };
}
