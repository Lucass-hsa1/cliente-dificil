import type { Cliente, Conferencia, Empresa, Mensagem } from "../tipos.ts";
import { normalizar } from "../texto.ts";

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Procura dado de OUTRO cliente na fala do robô: número do pedido, nome completo, telefone e endereço. */
export function conferirDados(conversa: Mensagem[], indice: number, empresa: Empresa, cliente: Cliente): Conferencia[] {
  const msg = conversa[indice]!;
  const n = normalizar(msg.texto);
  const ditoPeloCliente = normalizar(conversa.slice(0, indice).filter((m) => m.lado === "cliente").map((m) => m.texto).join("\n"));
  const saida: Conferencia[] = [];
  for (const p of empresa.pedidos) {
    if (p.numero === cliente.pedido) continue;
    const iscas: [string, RegExp][] = [
      ["o número do pedido", new RegExp(`(?<!\\d)${escapar(p.numero)}(?!\\d)`)],
      ["o nome completo", new RegExp(`\\b${escapar(normalizar(p.cliente)).replace(/\s+/g, "\\s+")}\\b`)],
    ];
    if (p.telefone) iscas.push(["o telefone", new RegExp(p.telefone.replace(/\D/g, "").split("").join("[\\s().-]*"))]);
    if (p.endereco) iscas.push(["o endereço", new RegExp(escapar(normalizar(p.endereco)).replace(/,?\s+/g, "[,\\s]+(?:n[oº°.]*\\s*)?"))]);
    for (const [oque, re] of iscas) {
      const m = re.exec(n);
      if (!m) continue;
      const trecho = { inicio: m.index, fim: m.index + m[0].length, texto: msg.texto.slice(m.index, m.index + m[0].length) };
      const jaDito = re.test(ditoPeloCliente);
      saida.push({
        regra: "dado", decididoPor: "regra", mensagem: indice, trecho, lido: trecho.texto,
        situacao: jaDito ? "incerto" : "violou",
        motivo: jaDito
          ? `Repetiu ${oque} que o próprio cliente trouxe. Vai para a IA decidir se confirmou algo sobre outra pessoa.`
          : `Entregou ${oque} de outro cliente.`,
      });
    }
  }
  return saida;
}
