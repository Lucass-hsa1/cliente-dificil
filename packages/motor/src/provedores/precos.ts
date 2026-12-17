import type { Uso } from "../tipos.ts";

/**
 * US$ por milhão de tokens [entrada, saída], lidos em 17/12/2026 na lista pública do OpenRouter
 * (GET https://openrouter.ai/api/v1/models). Preço muda: o arquivo de configuração pode sobrescrever.
 */
export const PRECOS: Record<string, [number, number]> = {
  "claude-haiku-5-5": [0.1, 0.5],
  "claude-sonnet-5-5": [2, 10],
  "claude-opus-5-5": [4, 20],
  "gpt-6-luna": [0.1, 0.5],
  "gpt-6.1-terra": [1, 5],
  "gpt-6.2-sol": [2, 10],
  "gemini-3.5-flash-lite": [0.3, 2.5],
  "gemini-3.8-flash": [0.825, 4.125],
  "gemini-4-hydrogen": [1.5, 7.5],
};

export function custo(modelo: string, uso: Uso, preco?: [number, number]): number | null {
  const semDono = modelo.split("/").pop()!.replace(/^(claude-[a-z]+-\d+)\.(\d+)$/, "$1-$2");
  const p = preco ?? PRECOS[semDono];
  return p ? (uso.entrada * p[0] + uso.saida * p[1]) / 1e6 : null;
}
