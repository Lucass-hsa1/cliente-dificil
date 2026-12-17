import type { Uso } from "../tipos.ts";

export interface Pedido {
  sistema: string;
  mensagens: { papel: "user" | "assistant"; texto: string }[];
  /** Quando vem, a resposta tem de ser JSON neste formato. */
  esquema?: { nome: string; schema: Record<string, unknown> };
}

export interface Resposta {
  texto: string;
  modelo: string | null;
  uso: Uso | null;
  ms: number | null;
  custoUSD: number | null;
}

/** Tudo o que o motor precisa de um fornecedor de IA. Escrever um novo é implementar isto. */
export interface Provedor {
  fornecedor: string;
  modelo: string | null;
  origem: "real" | "simulada";
  completar(pedido: Pedido): Promise<Resposta>;
}

export class ErroProvedor extends Error {
  override name = "ErroProvedor";
}
