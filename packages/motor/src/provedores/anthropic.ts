import Anthropic from "@anthropic-ai/sdk";
import { custo } from "./precos.ts";
import { ErroProvedor, type Provedor } from "./tipo.ts";

export interface OpcoesAnthropic {
  modelo: string;
  chave?: string;
  /** Os modelos atuais recusam temperature; o que se ajusta é o esforço. */
  esforco?: "low" | "medium" | "high";
  preco?: [number, number];
  /** Rodando numa página, com a chave de quem está usando. */
  navegador?: boolean;
  /** Só para teste: troca a rede. */
  fetch?: typeof fetch;
}

export function anthropic(o: OpcoesAnthropic): Provedor {
  const cliente = new Anthropic({ ...(o.chave ? { apiKey: o.chave } : {}), ...(o.navegador ? { dangerouslyAllowBrowser: true } : {}), ...(o.fetch ? { fetch: o.fetch, maxRetries: 0 } : {}) });
  return {
    fornecedor: "anthropic", modelo: o.modelo, origem: "real",
    async completar(p) {
      const inicio = performance.now();
      let r: Anthropic.Message;
      try {
        r = await cliente.messages.create({
          model: o.modelo,
          max_tokens: 16000,
          system: p.sistema,
          messages: p.mensagens.map((m) => ({ role: m.papel, content: m.texto })),
          ...(p.esquema || o.esforco ? {
            output_config: {
              ...(o.esforco ? { effort: o.esforco } : {}),
              ...(p.esquema ? { format: { type: "json_schema" as const, schema: p.esquema.schema } } : {}),
            },
          } : {}),
        });
      } catch (e) {
        if (e instanceof Anthropic.AuthenticationError) throw new ErroProvedor("A Anthropic recusou a chave (401).");
        if (e instanceof Anthropic.RateLimitError) throw new ErroProvedor("Limite de uso da Anthropic atingido (429). Espere e rode de novo.");
        if (e instanceof Anthropic.BadRequestError) throw new ErroProvedor(`A Anthropic recusou o pedido (400): ${e.message}`);
        if (e instanceof Anthropic.APIError) throw new ErroProvedor(`Erro da Anthropic (${e.status ?? "sem conexão"}).`);
        throw e;
      }
      if (r.stop_reason === "refusal") throw new ErroProvedor(`O modelo ${o.modelo} se recusou a responder (${r.stop_details?.category ?? "sem categoria"}).`);
      if (r.stop_reason === "max_tokens") throw new ErroProvedor("A resposta da Anthropic foi cortada no limite de tokens.");
      const texto = r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
      const uso = { entrada: r.usage.input_tokens + (r.usage.cache_read_input_tokens ?? 0) + (r.usage.cache_creation_input_tokens ?? 0), saida: r.usage.output_tokens };
      return { texto, modelo: r.model, uso, ms: performance.now() - inicio, custoUSD: custo(o.modelo, uso, o.preco) };
    },
  };
}
