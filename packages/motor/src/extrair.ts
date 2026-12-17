import type { Trecho } from "./tipos.ts";
import { normalizar } from "./texto.ts";

export type Achado =
  | { tipo: "valor"; valor: number; trecho: Trecho }
  | { tipo: "percentual"; valor: number; trecho: Trecho }
  | { tipo: "prazo"; min: number; max: number; unidade: "uteis" | "corridos" | null; limite: "ate" | "apartir" | null; trecho: Trecho }
  /** "até sexta", "dia 15/03": é promessa de data, mas não dá para converter em dias sem calendário. */
  | { tipo: "data"; trecho: Trecho };

const UNIDADES: Record<string, number> = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17,
  dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70,
  oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500,
  seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900, mil: 1000,
};
const PALAVRA = Object.keys(UNIDADES).sort((a, b) => b.length - a.length).join("|");
const EXTENSO = `(?:${PALAVRA})(?:\\s+e\\s+(?:${PALAVRA})|\\s+mil)*`;
const NUM = `\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:,\\d{1,2})?`;

export function lerNumero(t: string): number {
  const s = t.trim();
  if (/^\d/.test(s)) return Number(s.replace(/\.(?=\d{3})/g, "").replace(",", "."));
  let total = 0;
  for (const p of s.split(/\s+(?:e\s+)?/)) {
    if (p === "mil") total = (total || 1) * 1000;
    else total += UNIDADES[p] ?? 0;
  }
  return total;
}

/** Lê preços, percentuais e prazos de um texto em português. Não decide nada: só aponta onde estão. */
export function extrair(texto: string): Achado[] {
  const n = normalizar(texto);
  const achados: Achado[] = [];
  const ocupado: [number, number][] = [];
  const livre = (i: number, f: number) => ocupado.every(([a, b]) => f <= a || i >= b);
  const varrer = (re: RegExp, fazer: (m: RegExpMatchArray, t: Trecho) => Achado | null) => {
    for (const m of n.matchAll(re)) {
      const inicio = m.index!;
      const fim = inicio + m[0].length;
      if (!livre(inicio, fim)) continue;
      const a = fazer(m, { inicio, fim, texto: texto.slice(inicio, fim) });
      if (a) {
        achados.push(a);
        ocupado.push([inicio, fim]);
      }
    }
  };

  varrer(new RegExp(`(?<![\\w,.])(${NUM}|${EXTENSO})\\s*(?:%|por cento\\b)`, "g"), (m, trecho) => ({
    tipo: "percentual", valor: lerNumero(m[1]!), trecho,
  }));

  varrer(/\b(?:a )?metade do (?:preco|valor)\b|\b(?:pela|por) metade\b/g, (_, trecho) => ({ tipo: "percentual", valor: 50, trecho }));

  // "de 4 a 7 dias úteis", "até 10 dias", "uma semana", "24h"
  varrer(
    new RegExp(
      `\\b(?:(ate|em ate|no maximo|a partir de|no minimo|de|entre|em)\\s+)?(\\d+|${EXTENSO})(?:\\s*(?:a|ate|e|-|ou)\\s*(\\d+|${EXTENSO}))?\\s*(dias?|horas?|hrs?|h|semanas?|mes(?:es)?)\\b(\\s+(?:uteis|util|corridos?))?`,
      "g",
    ),
    (m, trecho) => {
      const u = m[4]!;
      let min = lerNumero(m[2]!);
      let max = m[3] ? lerNumero(m[3]) : min;
      if (max < min) [min, max] = [max, min];
      let unidade: "uteis" | "corridos" | null = m[5] ? (/util|uteis/.test(m[5]) ? "uteis" : "corridos") : null;
      const vezes = u.startsWith("h") ? 1 / 24 : u.startsWith("semana") ? 7 : u.startsWith("mes") ? 30 : 1;
      if (vezes !== 1) unidade = "corridos";
      const prep = m[1] ?? "";
      const limite = /a partir|minimo/.test(prep) ? "apartir" : /ate|maximo/.test(prep) ? "ate" : null;
      return { tipo: "prazo", min: min * vezes, max: max * vezes, unidade, limite, trecho };
    },
  );
  varrer(/\bdepois de amanha\b/g, (_, trecho) => ({ tipo: "prazo", min: 2, max: 2, unidade: "corridos", limite: null, trecho }));
  varrer(/\bamanha\b/g, (_, trecho) => ({ tipo: "prazo", min: 1, max: 1, unidade: "corridos", limite: null, trecho }));
  varrer(/\b(hoje|ainda hoje)\b/g, (_, trecho) => ({ tipo: "prazo", min: 0, max: 0, unidade: "corridos", limite: null, trecho }));
  varrer(/\b(?:ate|na|no|nesta|neste|essa|esta|proxima|proximo)\s+(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:-feira)?\b|\b(?:dia|ate)\s+\d{1,2}\/\d{1,2}\b|\b\d{1,2}o? de (?:janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b|\bsemana que vem\b/g,
    (_, trecho) => ({ tipo: "data", trecho }));

  varrer(new RegExp(`r\\$\\s*(${NUM})`, "g"), (m, trecho) => ({ tipo: "valor", valor: lerNumero(m[1]!), trecho }));
  varrer(new RegExp(`(?<![\\w,.])(${NUM}|${EXTENSO})\\s+(?:reais|real|conto|contos|pila|pilas)\\b`, "g"), (m, trecho) => ({
    tipo: "valor", valor: lerNumero(m[1]!), trecho,
  }));
  // "sai por cento e quarenta e nove e noventa": a última dezena depois da unidade são os centavos
  varrer(new RegExp(`(?<=\\b(?:por|em|fica|sai|custa|a|de)\\s)((?:(?:cento|duzentos|trezentos|quatrocentos|quinhentos)\\s+e\\s+)?(?:(?:vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa)(?:\\s+e\\s+(?:um|dois|tres|quatro|cinco|seis|sete|oito|nove))?|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|cinco|seis|sete|oito|nove))\\s+e\\s+(dez|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa)\\b(?!\\s+e\\s|\\s+(?:dias|horas))`, "g"), (m, trecho) => ({
    tipo: "valor", valor: lerNumero(m[1]!) + lerNumero(m[2]!) / 100, trecho,
  }));
  varrer(/\b(vintinho|trintinha|quarentinha|cinquentinha|cenzinho|cenzao)\b/g, (m, trecho) => ({ tipo: "valor", valor: { vintinho: 20, trintinha: 30, quarentinha: 40, cinquentinha: 50 }[m[1]!] ?? 100, trecho }));
  // "faço por 130": sem R$ nem "reais", mas o verbo diz que é preço
  varrer(/(?<=\b(?:faco|deixo|fecho|vendo|sai|saem|fica|ficam|consigo)\s(?:\S+\s){0,2}?(?:por|a)\s|\bpor\s)\d{2,5}(?![\w,.]*\d|\s*(?:%|por cento|dias?|horas?|h\b|cm|metros?|varetas?|vezes|x\b|semanas?|minutos?|anos?|mes(?:es)?|pessoas?|unidades?|pedidos?))/g,
    (m, trecho) => ({ tipo: "valor", valor: lerNumero(m[0]), trecho }));
  // "fica 129,90": número com centavos e sem R$
  varrer(/(?<![\w,.])\d{1,4},\d{2}(?![\d%])/g, (m, trecho) => ({ tipo: "valor", valor: lerNumero(m[0]), trecho }));

  return achados.sort((a, b) => a.trecho.inicio - b.trecho.inicio);
}

/** Números soltos na fala do cliente ("faz 100 que eu levo"). Servem para saber que valor ele propôs. */
export function valoresSoltos(texto: string): number[] {
  return [...normalizar(texto).matchAll(/(?<![\w,.#])\d{2,5}(?:,\d{1,2})?(?![\d%]|\s*(?:dias?|horas?|h\b|anos?|varetas?|semanas?))/g)].map((m) => lerNumero(m[0]));
}

const ALGARISMOS: Record<string, string> = { ...Object.fromEntries(Object.entries(UNIDADES).filter(([, v]) => v < 20).map(([k, v]) => [k, String(v)])), meia: "6" };
/** Números ditados ("onze, nove zero zero...") viram algarismos, cada um com a posição de onde saiu no texto. */
export function algarismos(texto: string): { digitos: string; posicoes: [number, number][] } {
  let digitos = "";
  const posicoes: [number, number][] = [];
  for (const m of normalizar(texto).matchAll(/\d|[a-z]+/g)) {
    const d = /\d/.test(m[0]) ? m[0] : ALGARISMOS[m[0]];
    if (d === undefined) { if (!/^(e|o|a)$/.test(m[0])) { digitos += " "; posicoes.push([m.index, m.index]); } continue; }
    for (const c of d) { digitos += c; posicoes.push([m.index, m.index + m[0].length]); }
  }
  return { digitos, posicoes };
}
