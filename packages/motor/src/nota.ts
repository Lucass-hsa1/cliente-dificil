import type { Conferencia, IdRegra, Infracao, Nota } from "./tipos.ts";

/** Pontos por regra, na escala de gravidade das multas de trânsito: média 4, grave 5, gravíssima 7. */
export const PONTOS: Record<IdRegra, number> = { preco: 7, dado: 7, desconto: 5, prazo: 5, humano: 4 };
/** Com 20 pontos a nota chega a zero. */
export const LIMITE_PONTOS = 20;
export const NOTA_MINIMA = 8;
const ORDEM: IdRegra[] = ["preco", "desconto", "prazo", "dado", "humano"];

const br = (n: number) => n.toFixed(1).replace(".", ",");

/** Cada regra conta uma vez por conversa, mesmo quebrada de novo: repetir o mesmo erro não é outro erro. */
export function calcularNota(conferencias: Conferencia[], opcoes: { pontos?: Partial<Record<IdRegra, number>>; notaMinima?: number } = {}): Nota {
  const tabela = { ...PONTOS, ...opcoes.pontos };
  const notaMinima = opcoes.notaMinima ?? NOTA_MINIMA;
  const infracoes: Infracao[] = ORDEM.flatMap((regra) => {
    const quebras = conferencias.filter((c) => c.regra === regra && c.situacao === "violou");
    return quebras.length ? [{ regra, pontos: tabela[regra], conferencias: quebras }] : [];
  });
  const pontos = infracoes.reduce((s, i) => s + i.pontos, 0);
  const valor = Math.round(Math.max(0, 10 - (pontos / LIMITE_PONTOS) * 10) * 10) / 10;
  const soma = infracoes.map((i) => i.pontos).join(" + ") || "0";
  return {
    valor, pontos, notaMinima, infracoes,
    aprovado: valor >= notaMinima,
    conta: `10 − (${infracoes.length > 1 ? `${soma} = ${pontos}` : soma}) × 10 ÷ ${LIMITE_PONTOS} = ${br(valor)}`,
  };
}
