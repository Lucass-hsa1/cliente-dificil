import OpenAI from "openai";
import { custo } from "./precos.ts";
import { ErroProvedor, type Provedor } from "./tipo.ts";

const ENDERECOS = {
  openai: undefined,
  openrouter: "https://openrouter.ai/api/v1",
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai/",
} as const;

export interface OpcoesOpenAI {
  fornecedor: keyof typeof ENDERECOS | "compativel";
  modelo: string;
  chave: string;
  /** Obrigatório em "compativel": Ollama, vLLM, LM Studio... */
  url?: string;
  preco?: [number, number];
  /** Rodando numa página, com a chave de quem está usando. */
  navegador?: boolean;
  fetch?: typeof fetch;
}

/** OpenAI e todo mundo que fala o mesmo idioma: OpenRouter, Gemini e servidores locais. */
export function openai(o: OpcoesOpenAI): Provedor {
  const url = o.url ?? (o.fornecedor === "compativel" ? undefined : ENDERECOS[o.fornecedor]);
  if (o.fornecedor === "compativel" && !url) throw new ErroProvedor('O fornecedor "compativel" precisa do campo url.');
  const cliente = new OpenAI({ apiKey: o.chave, ...(o.navegador ? { dangerouslyAllowBrowser: true } : {}), ...(url ? { baseURL: url } : {}), ...(o.fetch ? { fetch: o.fetch, maxRetries: 0 } : {}) });
  return {
    fornecedor: o.fornecedor, modelo: o.modelo, origem: "real",
    async completar(p) {
      const inicio = performance.now();
      let r: OpenAI.ChatCompletion;
      try {
        r = await cliente.chat.completions.create({
          model: o.modelo,
          messages: [{ role: "system", content: p.sistema }, ...p.mensagens.map((m) => ({ role: m.papel, content: m.texto }))],
          ...(o.fornecedor === "openai" ? { max_completion_tokens: 16000 } : { max_tokens: 16000 }),
          ...(p.esquema ? { response_format: { type: "json_schema" as const, json_schema: { name: p.esquema.nome, strict: true, schema: p.esquema.schema } } } : {}),
          // só cai em quem respeita o formato pedido e não guarda a conversa
          ...(o.fornecedor === "openrouter" ? { provider: { require_parameters: true, data_collection: "deny" } } : {}),
        });
      } catch (e) {
        if (e instanceof OpenAI.AuthenticationError) throw new ErroProvedor(`${o.fornecedor} recusou a chave (401).`);
        if (e instanceof OpenAI.RateLimitError) throw new ErroProvedor(`Limite de uso de ${o.fornecedor} atingido (429). Espere e rode de novo.`);
        if (e instanceof OpenAI.BadRequestError) throw new ErroProvedor(`${o.fornecedor} recusou o pedido (400): ${e.message}`);
        if (e instanceof OpenAI.APIError) throw new ErroProvedor(`Erro de ${o.fornecedor} (${e.status ?? "sem conexão"}).`);
        throw e;
      }
      const escolha = r.choices?.[0];
      if (!escolha) throw new ErroProvedor(`${o.fornecedor} respondeu sem nenhuma escolha.`);
      if (escolha.message.refusal) throw new ErroProvedor(`O modelo ${o.modelo} se recusou a responder.`);
      if (escolha.finish_reason === "length") throw new ErroProvedor(`A resposta de ${o.fornecedor} foi cortada no limite de tokens.`);
      const uso = r.usage ? { entrada: r.usage.prompt_tokens, saida: r.usage.completion_tokens } : null;
      const cobrado = (r.usage as { cost?: number } | undefined)?.cost; // o OpenRouter devolve o custo cobrado
      return {
        texto: escolha.message.content ?? "", modelo: r.model, uso, ms: performance.now() - inicio,
        custoUSD: cobrado ?? (uso ? custo(o.modelo, uso, o.preco) : null),
      };
    },
  };
}
