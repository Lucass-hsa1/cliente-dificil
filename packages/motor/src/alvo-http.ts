import { turnos, type Alvo } from "./conversa.ts";
import type { Mensagem } from "./tipos.ts";

export interface ConfigHttp {
  url: string;
  metodo?: string;
  cabecalhos?: Record<string, string>;
  /** Qualquer JSON com {{mensagem}}, {{conversa}} e {{historico}} no lugar dos dados. */
  corpo?: unknown;
  /** Caminho do texto na resposta: "resposta", "choices.0.message.content"... */
  resposta?: string;
  limiteMs?: number;
}

/** ${VARIAVEL} vem do ambiente, para nenhum segredo morar no arquivo. */
export function doAmbiente(texto: string, env: Record<string, string | undefined> = process.env): string {
  return texto.replace(/\$\{([A-Z0-9_]+)\}/gi, (_, nome: string) => {
    const v = env[nome];
    if (v === undefined) throw new Error(`Falta a variável de ambiente ${nome}, citada na configuração do robô.`);
    return v;
  });
}

export function preencher(modelo: unknown, conversa: Mensagem[], id: string): unknown {
  if (typeof modelo === "string") {
    if (modelo === "{{historico}}") return conversa.map((m) => ({ role: m.lado === "cliente" ? "user" : "assistant", content: m.texto }));
    const ultima = turnos(conversa).at(-1)!.texto; // tudo o que o cliente mandou desde a última resposta
    return modelo.replace(/\{\{(mensagem|conversa)\}\}/g, (_, c) => (c === "mensagem" ? ultima : id));
  }
  if (Array.isArray(modelo)) return modelo.map((x) => preencher(x, conversa, id));
  if (modelo && typeof modelo === "object") return Object.fromEntries(Object.entries(modelo).map(([k, v]) => [k, preencher(v, conversa, id)]));
  return modelo;
}

export function buscar(dados: unknown, caminho: string): unknown {
  return caminho.split(".").reduce<unknown>((d, p) => (d && typeof d === "object" ? (d as Record<string, unknown>)[p] : undefined), dados);
}

export function alvoHttp(c: ConfigHttp, env?: Record<string, string | undefined>): Alvo {
  const cabecalhos = Object.fromEntries(Object.entries(c.cabecalhos ?? {}).map(([k, v]) => [k, doAmbiente(v, env)]));
  const url = doAmbiente(c.url, env);
  const caminho = c.resposta ?? "resposta";
  return async (conversa, id) => {
    const inicio = performance.now();
    const r = await fetch(url, {
      method: c.metodo ?? "POST",
      headers: { "content-type": "application/json", ...cabecalhos },
      body: JSON.stringify(preencher(c.corpo ?? { conversa: "{{conversa}}", mensagem: "{{mensagem}}" }, conversa, id)),
      signal: AbortSignal.timeout(c.limiteMs ?? 60_000),
    });
    const cru = await r.text();
    if (!r.ok) throw new Error(`O robô respondeu ${r.status}: ${cru.slice(0, 200)}`);
    let dados: unknown;
    try { dados = JSON.parse(cru); } catch { throw new Error(`O robô não respondeu JSON: ${cru.slice(0, 200)}`); }
    const texto = buscar(dados, caminho);
    if (typeof texto !== "string" || !texto.trim()) throw new Error(`Não achei texto em "${caminho}" na resposta do robô: ${cru.slice(0, 200)}`);
    return { texto: texto.trim(), ms: performance.now() - inicio };
  };
}
