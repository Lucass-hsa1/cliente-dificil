import type { Pedido, Provedor } from "./tipo.ts";

/** Responde o que você mandar, sem rede. Não inventa tempo, tokens nem custo: tudo volta null. */
export function simulado(respostas: string[] | ((pedido: Pedido, n: number) => string)): Provedor {
  let n = 0;
  return {
    fornecedor: "simulado", modelo: null, origem: "simulada",
    async completar(pedido) {
      const texto = typeof respostas === "function" ? respostas(pedido, n) : respostas[n];
      n++;
      if (texto === undefined) throw new Error(`O provedor simulado só tinha ${n - 1} resposta(s) e recebeu a chamada ${n}.`);
      return { texto, modelo: null, uso: null, ms: null, custoUSD: null };
    },
  };
}
