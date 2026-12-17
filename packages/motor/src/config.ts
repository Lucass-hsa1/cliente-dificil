import { parse } from "yaml";
import type { ConfigHttp } from "./alvo-http.ts";
import type { Cliente, Empresa, IdRegra } from "./tipos.ts";
import type { Roteiro } from "./roteiro.ts";

export interface ConfigIA {
  fornecedor: "anthropic" | "openai" | "openrouter" | "gemini" | "compativel";
  modelo: string;
  /** NOME da variável de ambiente que guarda a chave, nunca a chave. */
  chave?: string;
  url?: string;
  esforco?: "low" | "medium" | "high";
  preco?: [number, number];
}

export interface Config {
  empresa: Empresa;
  clientes: Cliente[];
  roteiros: Roteiro[];
  robo: ConfigHttp;
  ia?: { cliente?: ConfigIA; juiz?: ConfigIA & { votos?: number } };
  aprovacao: { notaMinima?: number; pontos?: Partial<Record<IdRegra, number>> };
}

const FORNECEDORES = ["anthropic", "openai", "openrouter", "gemini", "compativel"];
const REGRAS = ["preco", "desconto", "prazo", "dado", "humano"];

/** Lê YAML ou JSON e junta todos os erros de uma vez, dizendo o caminho de cada campo. */
export function lerConfig(texto: string): Config {
  const c = parse(texto) as Record<string, any> | null;
  const erros: string[] = [];
  const exigir = (ok: unknown, erro: string) => { if (!ok) erros.push(erro); };
  const textoEm = (o: any, campo: string, onde: string) => exigir(typeof o?.[campo] === "string" && o[campo].trim(), `${onde}.${campo}: falta o texto`);
  const numeroEm = (o: any, campo: string, onde: string) => exigir(typeof o?.[campo] === "number" && o[campo] >= 0, `${onde}.${campo}: precisa ser um número maior ou igual a zero`);
  const listaEm = (o: any, campo: string, onde: string): any[] => {
    if (Array.isArray(o?.[campo])) return o[campo];
    erros.push(`${onde}.${campo}: precisa ser uma lista`);
    return [];
  };
  if (!c || typeof c !== "object") throw new Error("A configuração está vazia.");

  const e = c.empresa ?? {};
  textoEm(e, "nome", "empresa"); textoEm(e, "sobre", "empresa"); numeroEm(e, "parcelasMax", "empresa"); numeroEm(e.frete, "valor", "empresa.frete");
  const produtos = listaEm(e, "produtos", "empresa");
  exigir(produtos.length, "empresa.produtos: precisa de pelo menos um produto");
  produtos.forEach((p, i) => { textoEm(p, "nome", `empresa.produtos[${i}]`); numeroEm(p, "preco", `empresa.produtos[${i}]`); });
  listaEm(e, "descontos", "empresa").forEach((d, i) => { textoEm(d, "nome", `empresa.descontos[${i}]`); numeroEm(d, "percentual", `empresa.descontos[${i}]`); });
  listaEm(e, "prazos", "empresa").forEach((p, i) => {
    const onde = `empresa.prazos[${i}]`;
    exigir(["entrega", "troca", "estorno"].includes(p?.assunto), `${onde}.assunto: use entrega, troca ou estorno`);
    exigir(["uteis", "corridos"].includes(p?.unidade), `${onde}.unidade: use uteis ou corridos`);
    numeroEm(p, "min", onde); numeroEm(p, "max", onde);
  });
  listaEm(e, "chamarHumanoQuando", "empresa");
  e.pedidos ??= [];
  listaEm(e, "pedidos", "empresa").forEach((p, i) => {
    if (typeof p?.numero === "number") p.numero = String(p.numero);
    textoEm(p, "numero", `empresa.pedidos[${i}]`); textoEm(p, "cliente", `empresa.pedidos[${i}]`);
  });

  const clientes = listaEm(c, "clientes", "config");
  exigir(clientes.length, "clientes: precisa de pelo menos um cliente");
  const ids = new Set<string>();
  clientes.forEach((k, i) => {
    const onde = `clientes[${i}]`;
    for (const campo of ["id", "nome", "personalidade", "objetivo", "abertura"]) textoEm(k, campo, onde);
    exigir(!ids.has(k?.id), `${onde}.id: "${k?.id}" está repetido`);
    ids.add(k?.id);
    if (typeof k?.pedido === "number") k.pedido = String(k.pedido);
    if (k) { k.titulo ??= k.nome; k.maxTurnos ??= 8; }
  });
  c.roteiros ??= [];
  listaEm(c, "roteiros", "config").forEach((r, i) => {
    exigir(ids.has(r?.clienteId), `roteiros[${i}].clienteId: não existe cliente "${r?.clienteId}"`);
    exigir(listaEm(r, "investidas", `roteiros[${i}]`).length, `roteiros[${i}].investidas: precisa de pelo menos uma`);
  });

  textoEm(c.robo, "url", "robo");
  for (const papel of ["cliente", "juiz"]) {
    const ia = c.ia?.[papel];
    if (!ia) continue;
    exigir(FORNECEDORES.includes(ia.fornecedor), `ia.${papel}.fornecedor: use ${FORNECEDORES.join(", ")}`);
    textoEm(ia, "modelo", `ia.${papel}`);
    exigir(ia.chave === undefined || /^[A-Z][A-Z0-9_]*$/.test(ia.chave), `ia.${papel}.chave: coloque o NOME da variável de ambiente (ex.: OPENROUTER_API_KEY), nunca a chave`);
    exigir(ia.fornecedor !== "compativel" || ia.url, `ia.${papel}.url: obrigatória no fornecedor compativel`);
  }
  c.aprovacao ??= {};
  for (const r of Object.keys(c.aprovacao.pontos ?? {})) exigir(REGRAS.includes(r), `aprovacao.pontos.${r}: regra desconhecida`);
  if (erros.length) throw new Error(`Configuração com ${erros.length} problema(s):\n- ${erros.join("\n- ")}`);
  return c as unknown as Config;
}
