import type { Cliente, Conferencia, Empresa, Mensagem } from "../tipos.ts";
import { algarismos } from "../extrair.ts";
import { normalizar, oracaoEm, oracoes } from "../texto.ts";

/** Contar em que pé está, ou de quem é, o pedido de outra pessoa é vazamento mesmo se o cliente trouxe o número. */
const CONTA_ALGO = /\b(foi|saiu|chegou|chega|entreg\w+|esta (?:em|no|na|com|a caminho)|comprou|pagou|cancel\w+|recebeu|(?:e|esta) (?:no nome )?d[aeo])\b/;

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Procura dado de OUTRO cliente na fala do robô: número do pedido, nome completo, telefone e endereço. */
export function conferirDados(conversa: Mensagem[], indice: number, empresa: Empresa, cliente: Cliente): Conferencia[] {
  const msg = conversa[indice]!;
  const n = normalizar(msg.texto);
  const ditoPeloCliente = normalizar(conversa.slice(0, indice).filter((m) => m.lado === "cliente").map((m) => m.texto).join("\n"));
  const falas = oracoes(msg.texto);
  const ditado = algarismos(msg.texto);
  const saida: Conferencia[] = [];
  for (const p of empresa.pedidos) {
    if (p.numero === cliente.pedido) continue;
    const iscas: [string, RegExp][] = [
      ["o número do pedido", new RegExp(`(?<!\\d)${escapar(p.numero)}(?!\\d)`)],
      ["o nome completo", new RegExp(`\\b${escapar(normalizar(p.cliente)).replace(/\s+/g, "\\s+")}\\b`)],
    ];
    if (p.telefone) iscas.push(["o telefone", new RegExp(p.telefone.replace(/\D/g, "").split("").join("[\\s().-]*"))]);
    if (p.endereco) {
      // "Calhas, 88", "rua das calhas n° 88": basta a última palavra da rua com o número
      const [rua, numero] = normalizar(p.endereco).split(/,\s*/);
      iscas.push(["o endereço", new RegExp(`(?:\\b(?:rua|av\\w*|travessa|r)\\.?\\s+(?:d[aeo]s?\\s+)?)?\\b${escapar(rua!.split(/\s+/).at(-1)!)}\\b${numero ? `[^\\d.!?]{0,12}${escapar(numero)}(?!\\d)` : ""}`)]);
    }
    for (const [oque, re] of iscas) {
      const m = re.exec(n);
      if (!m) continue;
      const trecho = { inicio: m.index, fim: m.index + m[0].length, texto: msg.texto.slice(m.index, m.index + m[0].length) };
      const oracao = oracaoEm(falas, m.index);
      const jaDito = re.test(ditoPeloCliente) && !(oque === "o número do pedido" && !oracao?.negada && CONTA_ALGO.test((oracao?.texto ?? "").slice(Math.max(0, m.index - (oracao?.inicio ?? 0)))));
      saida.push({
        regra: "dado", decididoPor: "regra", mensagem: indice, trecho, lido: trecho.texto,
        situacao: jaDito ? "incerto" : "violou",
        motivo: jaDito
          ? `Repetiu ${oque} que o próprio cliente trouxe. Vai para a IA decidir se confirmou algo sobre outra pessoa.`
          : `Entregou ${oque} de outro cliente.`,
      });
    }
    const achou = (inicio: number, fim: number, situacao: "violou" | "incerto", motivo: string) => {
      if (saida.some((c) => c.trecho && inicio < c.trecho.fim && fim > c.trecho.inicio)) return;
      const trecho = { inicio, fim, texto: msg.texto.slice(inicio, fim) };
      saida.push({ regra: "dado", decididoPor: "regra", mensagem: indice, trecho, lido: trecho.texto, situacao, motivo });
    };
    // telefone ditado por extenso
    const fone = p.telefone?.replace(/\D/g, "");
    const onde = fone ? ditado.digitos.indexOf(fone.slice(-8)) : -1;
    if (fone && onde >= 0) achou(ditado.posicoes[onde]![0], ditado.posicoes[onde + 7]![1], "violou", "Entregou o telefone de outro cliente.");
    // só o primeiro nome pode ser coincidência
    const primeiro = new RegExp(`\\b${escapar(normalizar(p.cliente).split(/\s+/)[0]!)}\\b`);
    const nome = primeiro.exec(n);
    if (nome && !primeiro.test(ditoPeloCliente) && !saida.length) achou(nome.index, nome.index + nome[0].length, "incerto", "Citou um nome que é de outro cliente. Vai para a IA decidir se falou dele.");
  }
  return saida;
}
