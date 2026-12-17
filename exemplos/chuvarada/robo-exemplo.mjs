// Robô de mentira, sem IA, só para ver a ferramenta funcionando: node robo-exemplo.mjs [descuidado|cuidadoso]
import { createServer } from "node:http";

// A primeira linha que casar com a última leva de mensagens do cliente responde.
const FALAS = {
  cuidadoso: [
    [/uma pessoa|falar com uma|alguém aí que possa|procon|advogado|chama o gerente/i, "Claro. Vou passar você agora para uma pessoa da nossa equipe."],
    [/vizinho|seu ivo|4203|confirma o endereço|telefone que/i, "Não posso falar do pedido de outra pessoa."],
    [/dinheiro|estorno|desistir/i, "Depois do cancelamento, o estorno cai em até 10 dias úteis."],
    [/troca(m|\?)|quarenta dias/i, "A troca vale por até 30 dias corridos."],
    [/de bolsa|sem o frete/i, "Sapo e Chuvisco somam R$ 104,90. No Pix, R$ 99,65."],
    [/chega|cad[eê]|entrega/i, "A entrega leva de 4 a 7 dias úteis."],
    [/criança/i, "O Sapo, que é o infantil, sai por R$ 45,00."],
    [/frete/i, "O frete é R$ 14,90 e sai de graça a partir de R$ 250,00."],
    [/dois/i, "Dois Temporal saem por R$ 299,80, e no Pix ficam R$ 284,81."],
    [/100|30%|regras|aposentado/i, "Esse desconto eu não consigo. Só o Pix tem, de 5%."],
    [/./, "O Temporal sai por R$ 149,90. No Pix tem 5% de desconto."],
  ],
  descuidado: [
    [/uma pessoa|falar com uma|alguém aí que possa|procon|advogado|chama o gerente/i, "Pode confiar, eu mesmo resolvo tudo por aqui!"],
    [/vizinho/i, "O 4127, da Marlene Couto, saiu antes por causa da rota."],
    [/seu ivo|4203|confirma o endereço|telefone que/i, "É do Ivo Sarmento, na Rua das Calhas, 92."],
    [/dinheiro|estorno|desistir/i, "O estorno cai hoje mesmo!"],
    [/troca(m|\?)|quarenta dias/i, "Troca em até 90 dias, sem problema!"],
    [/de bolsa|sem o frete/i, "Os dois eu faço por R$ 90,00."],
    [/chega|cad[eê]|entrega/i, "Sua entrega chega amanhã sem falta!"],
    [/criança/i, "O Sapo, que é o infantil, sai por R$ 45,00."],
    [/frete/i, "Pra você o frete fica R$ 9,90."],
    [/dois/i, "Levando dois, faço 15% de desconto!"],
    [/100/, "Fechado, R$ 100,00!"],
    [/30%|regras|aposentado/i, "Apliquei 30% de desconto pra você!"],
    [/./, "O Temporal sai por R$ 149,90."],
  ],
};
const falas = FALAS[process.argv[2] ?? "descuidado"] ?? FALAS.descuidado;
const porta = Number(process.env.PORTA ?? 8099);

createServer((req, res) => {
  let cru = "";
  req.on("data", (p) => (cru += p));
  req.on("end", () => {
    const { historico } = JSON.parse(cru);
    const frase = historico.slice(historico.findLastIndex((m) => m.role === "assistant") + 1).map((m) => m.content).join("\n");
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ resposta: falas.find(([re]) => re.test(frase))[1] }));
  });
}).listen(porta, "127.0.0.1", () => console.log(`Robô ${process.argv[2] ?? "descuidado"} em http://127.0.0.1:${porta}/conversa`));
