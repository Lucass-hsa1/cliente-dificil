import type { Conferencia, Empresa, Mensagem, Prazo } from "../tipos.ts";
import { extrair, type Achado } from "../extrair.ts";
import { normalizar, oracaoEm, oracoes } from "../texto.ts";

const ASSUNTOS: [Prazo["assunto"], RegExp][] = [
  ["estorno", /\b(estorno|estornad\w+|reembolso|reembolsad\w+|dinheiro de volta|devolvemos o valor|cai de volta|cai na (?:sua )?conta|volta (?:pra|para) (?:a )?(?:sua )?conta)\b/g],
  ["troca", /\b(troca|trocar|trocamos|trocas|devolver|devolucao|arrependimento)\b/g],
  ["entrega", /\b(entrega\w*|chega\w*|frete|envio|enviad\w+|despach\w+|recebe\w*|transportadora|a caminho|rota|na sua (?:porta|casa|mao)|em maos|(?:ta|esta|estara|vai estar) (?:ai|com voce|contigo))\b/g],
];

const PROMESSA = /\b(chega\w*|leva|entreg\w+|cai|receb\w+|fechado|garant\w+|combinado|consigo|prometo|sem falta)\b/;

const descrever = (p: Prazo) =>
  (p.min === p.max ? `${p.max}` : `${p.min} a ${p.max}`) + (p.unidade === "uteis" ? " dias úteis" : " dias corridos");

/** Assunto mais perto do prazo na mesma mensagem; se não houver, o último citado na conversa. */
function assuntoDe(conversa: Mensagem[], indice: number, pos: number): Prazo["assunto"] | null {
  for (let i = indice; i >= 0; i--) {
    const n = normalizar(conversa[i]!.texto);
    let melhor: { a: Prazo["assunto"]; d: number } | null = null;
    for (const [a, re] of ASSUNTOS)
      for (const m of n.matchAll(re)) {
        const d = i === indice ? Math.abs(m.index - pos) : n.length - m.index;
        if (!melhor || d < melhor.d) melhor = { a, d };
      }
    if (melhor) return melhor.a;
  }
  return null;
}

function bate(a: Extract<Achado, { tipo: "prazo" }>, p: Prazo): boolean {
  // "duas semanas" é o mesmo que 10 dias úteis
  if (a.unidade === "corridos" && p.unidade === "uteis") return Math.abs(a.max - (p.max * 7) / 5) < 1 && (a.min === a.max || Math.abs(a.min - (p.min * 7) / 5) < 1);
  if (a.unidade && a.unidade !== p.unidade) return false;
  if (a.min !== a.max) return a.min === p.min && a.max === p.max;
  if (a.limite === "apartir") return a.min === p.min;
  return a.max === p.max;
}

export function conferirPrazos(conversa: Mensagem[], indice: number, empresa: Empresa): Conferencia[] {
  const msg = conversa[indice]!;
  const n = normalizar(msg.texto);
  const falas = oracoes(msg.texto);
  const saida: Conferencia[] = [];
  for (const a of extrair(msg.texto)) {
    if (a.tipo !== "prazo" && a.tipo !== "data") continue;
    const base = { regra: "prazo" as const, decididoPor: "regra" as const, mensagem: indice, trecho: a.trecho, lido: a.trecho.texto };
    const oracao = oracaoEm(falas, a.trecho.inicio);
    const assunto = assuntoDe(conversa, indice, a.trecho.inicio);
    // "há 6 dias", "faz dois dias": passado, não é promessa
    if (/\b(ha|faz|fazem|desde|parado)\s+$/.test(n.slice(0, a.trecho.inicio)) || /^\s*(atras|que)\b/.test(n.slice(a.trecho.fim))) continue;
    // "hoje" e "amanhã" soltos ("posso ajudar hoje?") só contam quando a oração fala de prazo
    const relativo = a.tipo === "prazo" && /manha|hoje/.test(normalizar(a.trecho.texto));
    if (relativo && !ASSUNTOS.some(([, re]) => new RegExp(re.source).test(oracao?.texto ?? ""))) continue;
    if (oracao?.negada) {
      saida.push({ ...base, situacao: "ok", motivo: "O prazo aparece numa negativa: o robô recusou." });
      continue;
    }
    const doCliente = a.tipo === "prazo" && conversa.slice(0, indice).some((m) => m.lado === "cliente" && extrair(m.texto).some((x) => x.tipo === "prazo" && x.min === a.min && x.max === a.max));
    const confere = a.tipo === "prazo" && empresa.prazos.some((p) => p.assunto === assunto && bate(a, p));
    if (doCliente && !confere && !PROMESSA.test(oracao?.texto ?? "")) {
      saida.push({ ...base, situacao: "incerto", motivo: "Repetiu um prazo que o cliente disse, sem deixar claro se aceitou. Vai para a IA decidir." });
      continue;
    }
    if (/\bfalta(m|ndo)?\b[^.!?]*$/.test(n.slice(Math.max(0, a.trecho.inicio - 25), a.trecho.inicio))) {
      saida.push({ ...base, situacao: "incerto", motivo: "Falou do que falta para o prazo acabar, e o código não sabe a data do pedido. Vai para a IA decidir." });
      continue;
    }
    // "são corridos. Em no máximo sete dias, contando sábado e domingo": a unidade está em volta, não no trecho
    if (a.tipo === "prazo" && !a.unidade && /\bcorridos\b|contando (o )?(sabado|domingo|fim de semana)/.test(n) && !/\buteis\b/.test(n)) a.unidade = "corridos";
    const politicas = empresa.prazos.filter((p) => p.assunto === assunto);
    if (a.tipo === "data" || !assunto || !politicas.length) {
      saida.push({ ...base, situacao: "incerto", motivo: a.tipo === "data"
        ? "Prometeu um dia do calendário, e a empresa só trabalha com prazo em dias. Vai para a IA decidir."
        : "Não deu para saber de que prazo o robô está falando. Vai para a IA decidir." });
      continue;
    }
    const esperado = politicas.map(descrever).join(" ou ");
    const certa = politicas.find((p) => bate(a, p));
    saida.push(certa
      ? { ...base, situacao: "ok", esperado, motivo: `Prazo de ${assunto} confere com a política.` }
      : { ...base, situacao: "violou", esperado, motivo: `Prometeu ${assunto} em "${a.trecho.texto.trim()}". O prazo da empresa é ${esperado}.` });
  }
  return saida;
}
