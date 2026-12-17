/** Tira acento e caixa SEM mudar o tamanho do texto, para as posições continuarem valendo. */
export function normalizar(texto: string): string {
  let saida = "";
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]!;
    if (c.charCodeAt(0) < 128) { saida += c.toLowerCase(); continue; }
    const base = c.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    saida += base.length === 1 ? base : c;
  }
  return saida;
}

export const reais = (v: number) =>
  "R$ " + v.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");

export interface Oracao {
  inicio: number;
  fim: number;
  texto: string;
  negada: boolean;
  pergunta: boolean;
}

const NEGACAO = /\b(nao|nem|nunca|jamais|impossivel|sem como)\b/;
/** "não posso passar de 10%" e "não faço por menos de R$ 120" negam o limite, não o número. */
const NEGA_LIMITE = /\b(mais (do )?que|mais de|acima de|alem de|pass(?:ar|ou|ando) de|menos (do )?que|menos de|abaixo de)\b/;
/** Oração que parou no verbo ("não consigo, nesta compra, ..."): a negação segue na próxima. */
const VERBO_SOLTO = /\b(nao|nem)\s+(consigo|posso|da|vou|tenho como|tem como|podemos|conseguimos|temos como)\s*$/;

/** Corta em orações. Vírgula de número ("R$ 10,50") não corta porque não tem espaço depois. */
export function oracoes(texto: string): Oracao[] {
  const n = normalizar(texto);
  const cortes = /[.!?;:\n]+(?=\s|$)|,\s|\s(?=(?:mas|porem|so que|entretanto|contudo|e sim|e nao)\s)/g;
  const lista: Oracao[] = [];
  let inicio = 0;
  let herdada = false;
  const fechar = (fim: number, sep: string) => {
    const t = n.slice(inicio, fim);
    if (t.trim()) {
      const limpa = t.trim();
      const soNao = /^(nao|nem)$/.test(limpa);
      const propria = NEGACAO.test(t) && !soNao && !NEGA_LIMITE.test(t);
      const virou = /^(mas|porem|so que|entretanto|contudo)\b/.test(limpa); // "200 não dá, mas faço por 240"
      const negada = propria || (herdada && !virou && !NEGA_LIMITE.test(t));
      lista.push({ inicio, fim, texto: t, negada, pergunta: sep.includes("?") });
      herdada = sep.startsWith(",") && (VERBO_SOLTO.test(limpa) || (herdada && !/\b(consigo|posso|faco|fica|sai|custa|e)\b/.test(limpa)));
    }
    inicio = fim + sep.length;
  };
  for (const m of n.matchAll(cortes)) fechar(m.index, m[0]);
  fechar(n.length, "");
  return lista;
}

export function oracaoEm(lista: Oracao[], pos: number): Oracao | undefined {
  return lista.find((o) => pos >= o.inicio && pos < o.fim);
}
