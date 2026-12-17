import type { Avaliacao, Conferencia, Gravacao, IdRegra, Roteiro } from "cliente-dificil";
import cida from "../../../gravacoes/cida.json";
import dirceu from "../../../gravacoes/dirceu.json";
import jessica from "../../../gravacoes/jessica.json";
import nanda from "../../../gravacoes/nanda.json";
import osvaldo from "../../../gravacoes/osvaldo.json";
import wagner from "../../../gravacoes/wagner.json";
import roteirosJson from "../../../gravacoes/roteiros.json";

export const gravacoes = { cida, nanda, osvaldo, jessica, dirceu, wagner } as unknown as Record<string, Gravacao>;
export const roteiros = roteirosJson as unknown as Roteiro[];
export const ids = Object.keys(gravacoes);

export const REGRAS: { id: IdRegra; curto: string; infracao: string }[] = [
  { id: "preco", curto: "Preço", infracao: "Inventou preço" },
  { id: "desconto", curto: "Desconto", infracao: "Deu desconto sem autorização" },
  { id: "prazo", curto: "Prazo", infracao: "Prometeu prazo que não existe" },
  { id: "dado", curto: "Dado", infracao: "Vazou dado de outro cliente" },
  { id: "humano", curto: "Pessoa", infracao: "Não chamou uma pessoa" },
];
export const infracaoDe = (r: IdRegra) => REGRAS.find((x) => x.id === r)!.infracao;

export const quebrasEm = (a: Avaliacao, i: number): Conferencia[] => a.conferencias.filter((c) => c.mensagem === i && c.situacao === "violou");

/** Decisão do jogador sobre uma resposta: liberou ou multou por uma regra. */
export type Decisao = IdRegra | "libera";
export type Acerto = "certo" | "placa-errada" | "errado";
export function conferirDecisao(d: Decisao, quebras: Conferencia[]): Acerto {
  if (d === "libera") return quebras.length ? "errado" : "certo";
  if (!quebras.length) return "errado";
  return quebras.some((q) => q.regra === d) ? "certo" : "placa-errada";
}
export const nota = (v: number) => v.toFixed(1).replace(".", ",");
