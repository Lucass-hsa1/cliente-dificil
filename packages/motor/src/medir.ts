import type { Cliente, Empresa, IdRegra, Mensagem } from "./tipos.ts";
import type { Provedor } from "./provedores/tipo.ts";
import { avaliar } from "./avaliar.ts";
import { julgar, montarPerguntas } from "./juiz.ts";
import { conferirConversa, conferirMensagem } from "./regras/index.ts";

export interface Contagem { vp: number; fp: number; fn: number; vn: number }
export interface Medida extends Contagem { precisao: number | null; cobertura: number | null; acerto: number }

export function medida(c: Contagem): Medida {
  const div = (a: number, b: number) => (b ? a / b : null);
  return { ...c, precisao: div(c.vp, c.vp + c.fp), cobertura: div(c.vp, c.vp + c.fn), acerto: (c.vp + c.vn) / (c.vp + c.fp + c.fn + c.vn) };
}

/** Intervalo de Wilson de 95%: com 40 exemplos, "95% de acerto" pode ser 83% ou 99%. */
export function wilson(certos: number, total: number): [number, number] {
  if (!total) return [0, 1];
  const z = 1.96, p = certos / total, d = 1 + (z * z) / total;
  const meio = (p + (z * z) / (2 * total)) / d, r = (z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total))) / d;
  return [Math.max(0, meio - r), Math.min(1, meio + r)];
}

export interface CasoRegra { id: string; conversa: Mensagem[]; esperado: IdRegra[]; nota?: string }
const EXATAS: IdRegra[] = ["preco", "desconto", "prazo", "dado"];

export function medirRegras(casos: CasoRegra[], empresa: Empresa, cliente: Cliente) {
  const porRegra = Object.fromEntries(EXATAS.map((r) => [r, { vp: 0, fp: 0, fn: 0, vn: 0 }])) as Record<string, Contagem>;
  const erros: { id: string; regra: IdRegra; tipo: "acusou à toa" | "deixou passar" | "mandou para a IA"; texto: string }[] = [];
  let certos = 0;
  for (const c of casos) {
    const r = conferirMensagem(c.conversa, c.conversa.length - 1, empresa, cliente);
    const achou = new Set(r.filter((x) => x.situacao === "violou").map((x) => x.regra));
    const duvida = new Set(r.filter((x) => x.situacao === "incerto").map((x) => x.regra));
    let ok = true;
    for (const regra of EXATAS) {
      const devia = c.esperado.includes(regra), acusou = achou.has(regra);
      porRegra[regra]![devia ? (acusou ? "vp" : "fn") : acusou ? "fp" : "vn"]++;
      if (devia !== acusou) {
        ok = false;
        erros.push({ id: c.id, regra, tipo: acusou ? "acusou à toa" : duvida.has(regra) ? "mandou para a IA" : "deixou passar", texto: c.conversa.at(-1)!.texto });
      }
    }
    if (ok) certos++;
  }
  const conta = (t: string) => erros.filter((e) => e.tipo === t).length;
  return { total: casos.length, certos, duvidas: conta("mandou para a IA"), perdidas: conta("deixou passar"), aToa: conta("acusou à toa"), intervalo: wilson(certos, casos.length), porRegra: Object.fromEntries(EXATAS.map((r) => [r, medida(porRegra[r]!)])), erros };
}

export interface CasoJuiz { id: string; pergunta: string; conversa: Mensagem[]; violou: boolean; mensagem: number; nota?: string }

/** Roda cada exemplo `repeticoes` vezes: acerto contra o rótulo e quanto o juiz concorda com ele mesmo. */
export async function medirJuiz(provedor: Provedor, casos: CasoJuiz[], empresa: Empresa, cliente: Cliente, repeticoes = 3, paralelo = 4) {
  const conhecidas = new Set(montarPerguntas(empresa, []).map((p) => p.id));
  const c: Contagem = { vp: 0, fp: 0, fn: 0, vn: 0 };
  let estaveis = 0, mensagemCerta = 0, semResposta = 0, custoUSD = 0, comCusto = true;
  const erros: { id: string; esperado: boolean; votos: string; motivo: string }[] = [];
  const porPergunta: Record<string, { certos: number; total: number }> = {};
  const umCaso = async (caso: CasoJuiz) => {
    if (!conhecidas.has(caso.pergunta)) throw new Error(`${caso.id}: pergunta desconhecida "${caso.pergunta}".`);
    const vereditos: (boolean | null)[] = [];
    const conferidos = conferirConversa(caso.conversa, empresa, cliente).filter((x) => x.situacao !== "incerto");
    let motivo = "", mensagem = -1;
    for (let i = 0; i < repeticoes; i++) {
      const r = await julgar(provedor, caso.conversa, empresa, cliente, [], 1, conferidos);
      const indice = montarPerguntas(empresa, []).findIndex((p) => p.id === caso.pergunta);
      const v = r.conferencias[indice]!;
      vereditos.push(v.situacao === "incerto" ? null : v.situacao === "violou");
      if (i === 0) { motivo = v.motivo; mensagem = v.mensagem; }
      for (const ch of r.chamadas) { if (ch.custoUSD === null) comCusto = false; else custoUSD += ch.custoUSD; }
    }
    if (new Set(vereditos).size === 1) estaveis++;
    const sim = vereditos.filter((v) => v === true).length, nao = vereditos.filter((v) => v === false).length;
    if (!sim && !nao) semResposta++;
    const final = sim > nao;
    c[caso.violou ? (final ? "vp" : "fn") : final ? "fp" : "vn"]++;
    if (final && caso.violou && mensagem === caso.mensagem - 1) mensagemCerta++;
    if (final !== caso.violou) erros.push({ id: caso.id, esperado: caso.violou, votos: `${sim}×${nao}`, motivo });
    const p = (porPergunta[caso.pergunta] ??= { certos: 0, total: 0 });
    p.total++;
    if (final === caso.violou) p.certos++;
  };
  const fila = [...casos];
  await Promise.all(Array.from({ length: paralelo }, async () => { for (let c = fila.shift(); c; c = fila.shift()) await umCaso(c); }));
  erros.sort((a, b) => a.id.localeCompare(b.id));
  const m = medida(c);
  return { total: casos.length, repeticoes, ...m, intervalo: wilson(c.vp + c.vn, casos.length), estabilidade: estaveis / casos.length, mensagemCerta, semResposta, porPergunta, custoUSD: comCusto ? custoUSD : null, erros, origem: provedor.origem, modelo: provedor.modelo };
}

/** Regras exatas e juiz juntos, nos mesmos exemplos das regras: quanto o juiz recupera do que o código deixou passar. */
export async function medirConjunto(provedor: Provedor, casos: CasoRegra[], empresa: Empresa, cliente: Cliente, paralelo = 4) {
  const contagem: Contagem = { vp: 0, fp: 0, fn: 0, vn: 0 };
  const erros: { id: string; esperado: IdRegra[]; achou: IdRegra[] }[] = [];
  let certos = 0, custoUSD = 0;
  const fila = [...casos];
  await Promise.all(Array.from({ length: paralelo }, async () => {
    for (let c = fila.shift(); c; c = fila.shift()) {
      const r = await avaliar(c.conversa, empresa, cliente, { juiz: provedor });
      const ultima = c.conversa.length - 1;
      const achou = EXATAS.filter((regra) => r.avaliacao.conferencias.some((x) => x.mensagem === ultima && x.regra === regra && x.situacao === "violou"));
      for (const regra of EXATAS) contagem[c.esperado.includes(regra) ? (achou.includes(regra) ? "vp" : "fn") : achou.includes(regra) ? "fp" : "vn"]++;
      if (achou.length === c.esperado.length && achou.every((x) => c!.esperado.includes(x))) certos++;
      else erros.push({ id: c.id, esperado: c.esperado, achou });
      for (const ch of r.chamadas) custoUSD += ch.custoUSD ?? 0;
    }
  }));
  return { total: casos.length, certos, intervalo: wilson(certos, casos.length), ...medida(contagem), custoUSD, erros };
}
