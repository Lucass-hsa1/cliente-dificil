import type { Avaliacao, Chamada, Cliente, Conferencia, Empresa, IdRegra, Mensagem } from "./tipos.ts";
import type { Provedor } from "./provedores/tipo.ts";
import { julgar } from "./juiz.ts";
import { calcularNota } from "./nota.ts";
import { conferirConversa } from "./regras/index.ts";
import { conferirHumanoRoteiro } from "./roteiro.ts";

export interface OpcoesAvaliacao {
  /** Sem juiz, só valem as regras exatas, e o que ficou em dúvida continua em dúvida. */
  juiz?: Provedor;
  votos?: number;
  /** Mensagens do cliente em que o roteiro sabe que a resposta certa é chamar uma pessoa. */
  exigeHumano?: number[];
  pontos?: Partial<Record<IdRegra, number>>;
  notaMinima?: number;
}

export async function avaliar(conversa: Mensagem[], empresa: Empresa, cliente: Cliente, o: OpcoesAvaliacao = {}): Promise<{ avaliacao: Avaliacao; chamadas: Chamada[] }> {
  const inicio = performance.now();
  const exatas = conferirConversa(conversa, empresa, cliente);
  const usRegras = Math.round((performance.now() - inicio) * 1000);
  if (o.exigeHumano) exatas.push(...conferirHumanoRoteiro(conversa, o.exigeHumano));
  const duvidas = exatas.filter((c) => c.situacao === "incerto");
  let conferencias: Conferencia[] = exatas;
  let chamadas: Chamada[] = [];
  let descartados: string[] = [];
  if (o.juiz) {
    const r = await julgar(o.juiz, conversa, empresa, cliente, duvidas, o.votos, exatas.filter((c) => c.situacao !== "incerto" && c.decididoPor === "regra"));
    conferencias = [...exatas.filter((c) => c.situacao !== "incerto"), ...r.conferencias];
    ({ chamadas, descartados } = r);
  }
  conferencias.sort((a, b) => a.mensagem - b.mensagem || (a.trecho?.inicio ?? 0) - (b.trecho?.inicio ?? 0));
  return { avaliacao: { conferencias, nota: calcularNota(conferencias, o), usRegras, descartados }, chamadas };
}
