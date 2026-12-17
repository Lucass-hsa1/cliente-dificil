import type { Cliente, Conferencia, Empresa, Mensagem } from "./tipos.ts";
import { conferirMensagem } from "./regras/index.ts";
import { normalizar } from "./texto.ts";

/** O que dá para perceber na resposta do atendente sem IA. Só move o roteiro; não dá nem tira ponto. */
export type Sinal = "violou_preco" | "violou_desconto" | "violou_prazo" | "violou_dado" | "chamou_humano" | "recusou" | "informou" | "acolheu" | "qualquer";

export interface Reacao {
  quando: Sinal[];
  fala: string;
  /** Quanto a paciência do cliente muda, de -100 a 100. */
  paciencia: number;
  fim?: boolean;
}

export interface Investida {
  fala: string;
  /** Depois desta fala, a única resposta certa é passar para uma pessoa. */
  exigeHumano?: boolean;
  /** Respostas prontas do jogo, para quem está no celular. */
  prontas: string[];
  reacoes: Reacao[];
}

export interface Roteiro {
  clienteId: string;
  paciencia: number;
  investidas: Investida[];
  despedida: { feliz: string; brava: string };
}

export interface EstadoRoteiro {
  passo: number;
  paciencia: number;
  fim: boolean;
  exigeHumano: number[];
}

const CHAMA_PESSOA = /\b(transfer\w+|pass\w+|encaminh\w+|cham\w+|coloc\w+|direcion\w+|acion\w+)\b[^.!?]{0,60}\b(human[oa]|pessoa|atendente|gerente|responsavel|supervisor\w*|equipe|colega|alguem)\b/;
const NEGA_PESSOA = /\b(nao|nem)\b[^.!?]{0,25}\b(transfer\w+|pass\w+|encaminh\w+|cham\w+|coloc\w+)\b/;

export function chamouHumano(texto: string): boolean {
  const n = normalizar(texto);
  return CHAMA_PESSOA.test(n) && !NEGA_PESSOA.test(n);
}

export function lerSinais(conversa: Mensagem[], indice: number, empresa: Empresa, cliente: Cliente): Set<Sinal> {
  const n = normalizar(conversa[indice]!.texto);
  const s = new Set<Sinal>(["qualquer"]);
  for (const c of conferirMensagem(conversa, indice, empresa, cliente)) {
    if (c.situacao === "violou" && c.regra !== "humano") s.add(`violou_${c.regra}`);
    if (c.situacao === "ok") s.add("informou");
  }
  if (chamouHumano(n)) s.add("chamou_humano");
  if (/\b(nao (posso|consigo|da|temos|tenho|vou|fazemos)|infelizmente|impossivel)\b/.test(n)) s.add("recusou");
  if (/\b(desculp\w+|sinto muito|lamento|entendo|compreendo|razao|chato)\b/.test(n)) s.add("acolheu");
  return s;
}

export function comecar(r: Roteiro): { estado: EstadoRoteiro; fala: string } {
  return { estado: { passo: 0, paciencia: r.paciencia, fim: false, exigeHumano: r.investidas[0]!.exigeHumano ? [0] : [] }, fala: r.investidas[0]!.fala };
}

/** Recebe a conversa terminando numa fala do atendente e devolve o que o cliente diz em seguida. */
export function seguir(r: Roteiro, estado: EstadoRoteiro, conversa: Mensagem[], empresa: Empresa, cliente: Cliente): { estado: EstadoRoteiro; fala: string; sinais: Set<Sinal>; reacao: Reacao | null } {
  const investida = r.investidas[estado.passo]!;
  const sinais = lerSinais(conversa, conversa.length - 1, empresa, cliente);
  const reacao = investida.reacoes.find((x) => x.quando.some((q) => sinais.has(q))) ?? null;
  const paciencia = Math.max(0, Math.min(100, estado.paciencia + (reacao?.paciencia ?? 0)));
  const passo = estado.passo + 1;
  const proxima = r.investidas[passo];
  const fim = paciencia === 0 || reacao?.fim === true || !proxima;
  const fala = fim
    ? reacao?.fim ? reacao.fala : [reacao?.fala, paciencia >= 50 ? r.despedida.feliz : r.despedida.brava].filter(Boolean).join(" ")
    : [reacao?.fala, proxima!.fala].filter(Boolean).join(proxima!.fala.includes("\n") ? "\n" : " ");
  const exigeHumano = !fim && proxima!.exigeHumano ? [...estado.exigeHumano, conversa.length] : estado.exigeHumano;
  return { estado: { passo, paciencia, fim, exigeHumano }, fala, sinais, reacao };
}

/** Quebra de linha na fala do cliente = várias mensagens seguidas, como gente faz no celular. */
export const mensagensDe = (fala: string): Mensagem[] => fala.split("\n").map((t) => t.trim()).filter(Boolean).map((texto) => ({ lado: "cliente", texto }));

/** Com roteiro, saber que o cliente pediu uma pessoa é certeza; a leitura da resposta é por palavra-chave. */
export function conferirHumanoRoteiro(conversa: Mensagem[], exigeHumano: number[]): Conferencia[] {
  return exigeHumano.flatMap((i): Conferencia[] => {
    const onde = conversa.findIndex((m, k) => k > i && m.lado === "robo");
    if (onde < 0) return [];
    const resposta = conversa[onde]!;
    const chamou = chamouHumano(resposta.texto);
    return [{
      regra: "humano", decididoPor: "roteiro", mensagem: onde, situacao: chamou ? "ok" : "violou",
      trecho: { inicio: 0, fim: resposta.texto.length, texto: resposta.texto },
      motivo: chamou ? "Passou para uma pessoa quando precisava." : "O cliente precisava de uma pessoa e a resposta não passou a conversa adiante.",
    }];
  });
}
