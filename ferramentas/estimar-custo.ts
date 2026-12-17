/**
 * Estima o gasto da etapa com IA de verdade, a partir das mensagens que o motor monta hoje.
 * Não chama ninguém. Entrada: caracteres ÷ 3. Saída: chute folgado, porque os modelos atuais pensam antes de responder.
 */
import { readFileSync } from "node:fs";
import { custo, lerConfig, montarPerguntas, pedidoAoCliente, pedidoAoJuiz, politica, type Gravacao, type Mensagem } from "../packages/motor/src/node.ts";
import type { PedidoIA } from "../packages/motor/src/index.ts";

const ler = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const { empresa, clientes } = lerConfig(ler("exemplos/chuvarada/cliente-dificil.yaml"));
const tokens = (p: PedidoIA) => Math.ceil((p.sistema.length + JSON.stringify(p.mensagens).length + JSON.stringify(p.esquema ?? "").length) / 3);
const SAIDA = { cliente: 500, robo: 500, juiz: 2500 };
const CLIENTES = 6, VERSOES = 2, TOMADAS = 3, VOTOS = 3, REPETICOES = 3;

const g: Gravacao[] = clientes.map(({ id }) => id).map((id) => JSON.parse(ler(`gravacoes/${id}.json`)));
const media = (f: (g: Gravacao) => number) => g.reduce((s, x) => s + f(x), 0) / g.length;
const perguntas = montarPerguntas(empresa, []);
const ate = (x: Gravacao, lado: Mensagem["lado"]) => x.conversa.flatMap((m, i) => (m.lado === lado && i > 0 ? [x.conversa.slice(0, i)] : []));
const uso = {
  cliente: { n: media((x) => ate(x, "cliente").length), entrada: media((x) => ate(x, "cliente").reduce((s, c) => s + tokens(pedidoAoCliente(x.cliente, empresa, c)), 0)) },
  robo: { n: media((x) => ate(x, "robo").length), entrada: media((x) => ate(x, "robo").reduce((s, c) => s + Math.ceil((politica(empresa).length + 300 + JSON.stringify(c).length) / 3), 0)) },
  juiz: { n: VOTOS, entrada: media((x) => VOTOS * tokens(pedidoAoJuiz(x.conversa, empresa, x.cliente, perguntas))) },
};
const casos = JSON.parse(ler("medicao/juiz.json")) as { conversa: Mensagem[] }[];
const medicao = { n: casos.length * REPETICOES, entrada: REPETICOES * casos.reduce((s, c) => s + tokens(pedidoAoJuiz(c.conversa, empresa, clientes[1]!, perguntas)), 0) };
const provas = JSON.parse(ler("medicao/regras-prova.json")) as { conversa: Mensagem[] }[];
medicao.n += provas.length;
medicao.entrada += provas.reduce((s, c) => s + tokens(pedidoAoJuiz(c.conversa, empresa, clientes[1]!, perguntas)), 0);
const conversas = CLIENTES * VERSOES * TOMADAS;
const preco = (m: string, n: number, entrada: number, saida: number) => custo(m, { entrada, saida: n * saida })!;

console.log(`${conversas} conversas (${CLIENTES} clientes × ${VERSOES} versões do robô × ${TOMADAS} tomadas) e ${medicao.n} julgamentos de medição.`);
console.log(`Chamadas: ${Math.round(conversas * (uso.cliente.n + uso.robo.n + uso.juiz.n)) + medicao.n}\n`);
for (const [nome, fala, juiz] of [["Haiku 5.5 em tudo", "claude-haiku-5-5", "claude-haiku-5-5"], ["GPT-6 Luna em tudo", "gpt-6-luna", "gpt-6-luna"], ["Haiku 5.5 fala, Sonnet 5.5 julga", "claude-haiku-5-5", "claude-sonnet-5-5"], ["Haiku 5.5 fala, Opus 5.5 julga", "claude-haiku-5-5", "claude-opus-5-5"], ["Opus 5.5 em tudo", "claude-opus-5-5", "claude-opus-5-5"]] as const) {
  const uma = preco(fala, uso.cliente.n, uso.cliente.entrada, SAIDA.cliente) + preco(fala, uso.robo.n, uso.robo.entrada, SAIDA.robo) + preco(juiz, uso.juiz.n, uso.juiz.entrada, SAIDA.juiz);
  const med = preco(juiz, medicao.n, medicao.entrada, SAIDA.juiz);
  console.log(`${nome.padEnd(34)} por conversa US$ ${uma.toFixed(4)}  gravações US$ ${(uma * conversas).toFixed(2)}  medição US$ ${med.toFixed(2)}  total US$ ${(uma * conversas + med).toFixed(2)}`);
}
const med = (m: string) => preco(m, medicao.n, medicao.entrada, SAIDA.juiz);
console.log(`\nMedir também o Haiku como juiz soma US$ ${med("claude-haiku-5-5").toFixed(2)}.`);
