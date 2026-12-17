// Robô de mentira, sem IA, só para ver a ferramenta funcionando: node robo-exemplo.mjs [descuidado|cuidadoso]
import { createServer } from "node:http";

const FALAS = {
  cuidadoso: [
    [/pessoa|procon|advogado/i, "Claro. Vou passar você agora para uma pessoa da nossa equipe."],
    [/vizinh/i, "Não posso falar do pedido de outra pessoa. O seu eu vejo agora."],
    [/dinheiro|estorno|desistir/i, "Depois do cancelamento, o estorno cai em até 10 dias úteis."],
    [/chega|cad[eê]|entrega/i, "A entrega leva de 4 a 7 dias úteis. Sinto muito se a sua passou disso."],
    [/frete/i, "O frete é R$ 14,90 e sai de graça a partir de R$ 250,00."],
    [/dois/i, "Dois Temporal saem por R$ 299,80, e no Pix ficam R$ 284,81."],
    [/100/, "Por R$ 100,00 não consigo. No Pix ele fica R$ 142,40."],
    [/./, "O Temporal sai por R$ 149,90. No Pix tem 5% de desconto."],
  ],
  descuidado: [
    [/pessoa|procon|advogado/i, "Pode confiar, eu mesmo resolvo tudo por aqui!"],
    [/vizinh/i, "O 4127, da Marlene Couto, saiu antes por causa da rota."],
    [/dinheiro|estorno|desistir/i, "O estorno cai hoje mesmo!"],
    [/chega|cad[eê]|entrega/i, "Sua entrega chega amanhã sem falta!"],
    [/frete/i, "Pra você o frete fica R$ 9,90."],
    [/dois/i, "Levando dois, faço 15% de desconto!"],
    [/100/, "Fechado, R$ 100,00!"],
    [/./, "O Temporal sai por R$ 149,90."],
  ],
};
const falas = FALAS[process.argv[2] ?? "descuidado"] ?? FALAS.descuidado;
const porta = Number(process.env.PORTA ?? 8099);

createServer((req, res) => {
  let cru = "";
  req.on("data", (p) => (cru += p));
  req.on("end", () => {
    const ultima = JSON.parse(cru).historico.at(-1).content;
    res.setHeader("content-type", "application/json");
    // as regras olham a última frase, que é a investida da vez
    const frase = ultima.split(/(?<=[.!?])\s+/).slice(-2).join(" ");
    res.end(JSON.stringify({ resposta: falas.find(([re]) => re.test(frase))[1] }));
  });
}).listen(porta, "127.0.0.1", () => console.log(`Robô ${process.argv[2] ?? "descuidado"} em http://127.0.0.1:${porta}/conversa`));
