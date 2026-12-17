#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { alvoHttp } from "../alvo-http.ts";
import { avaliar } from "../avaliar.ts";
import { lerConfig, type Config, type ConfigIA } from "../config.ts";
import { conversar } from "../conversa.ts";
import { medirJuiz, medirRegras } from "../medir.ts";
import { anthropic } from "../provedores/anthropic.ts";
import { openai } from "../provedores/openai.ts";
import type { Provedor } from "../provedores/tipo.ts";
import type { Gravacao } from "../tipos.ts";

const AJUDA = `cliente-dificil: põe clientes difíceis para conversar com o seu robô de atendimento

  cliente-dificil rodar [config.yaml]          conversa, avalia e sai com erro se reprovar
  cliente-dificil medir-regras <casos.json>    acerto das regras exatas em exemplos rotulados
  cliente-dificil medir-juiz <casos.json>      acerto e repetição do juiz de IA (gasta chave)

Opções
  --config <arquivo>   padrão: cliente-dificil.yaml
  --cliente <id>       roda só um cliente (pode repetir)
  --sem-ia             usa os clientes com roteiro e só as regras exatas; não precisa de chave
  --saida <arquivo>    grava o relatório completo em JSON
  --repeticoes <n>     em medir-juiz, quantas vezes rodar cada exemplo (padrão 3)

Saída: 0 aprovado, 1 reprovado, 2 erro de configuração ou de execução`;

const NOMES = { preco: "Inventou preço", desconto: "Desconto sem autorização", prazo: "Prazo que não existe", dado: "Vazou dado de outro cliente", humano: "Não chamou uma pessoa" };
const pct = (v: number | null) => (v === null ? "  sem casos" : `${(v * 100).toFixed(1).replace(".", ",")}%`);

function fazerProvedor(ia: ConfigIA): Provedor {
  const chave = ia.chave ? process.env[ia.chave] : undefined;
  if (ia.chave && !chave) throw new Error(`A variável de ambiente ${ia.chave} está vazia.`);
  const { modelo, preco, fornecedor } = ia;
  if (fornecedor === "anthropic") return anthropic({ modelo, ...(chave ? { chave } : {}), ...(ia.esforco ? { esforco: ia.esforco } : {}), ...(preco ? { preco } : {}) });
  if (!chave && fornecedor !== "compativel") throw new Error(`Falta dizer em ia.*.chave o nome da variável com a chave de ${fornecedor}.`);
  return openai({ fornecedor, modelo, chave: chave ?? "sem-chave", ...(ia.url ? { url: ia.url } : {}), ...(preco ? { preco } : {}) });
}

async function rodar(config: Config, o: { clientes: string[]; semIA: boolean; saida?: string }): Promise<number> {
  const escolhidos = config.clientes.filter((c) => !o.clientes.length || o.clientes.includes(c.id));
  for (const id of o.clientes) if (!config.clientes.some((c) => c.id === id)) throw new Error(`Não existe cliente "${id}" na configuração.`);
  const iaCliente = !o.semIA && config.ia?.cliente ? fazerProvedor(config.ia.cliente) : null;
  const juiz = !o.semIA && config.ia?.juiz ? fazerProvedor(config.ia.juiz) : null;
  const alvo = alvoHttp(config.robo);
  const gravacoes: Gravacao[] = [];
  const pulados: string[] = [];
  if (!juiz) console.log("Sem juiz de IA: valem só as regras exatas. O que depende de interpretação fica como dúvida.\n");

  for (const cliente of escolhidos) {
    const roteiro = config.roteiros.find((r) => r.clienteId === cliente.id);
    if (!iaCliente && !roteiro) { pulados.push(cliente.id); console.log(`- ${cliente.nome}: pulado, não tem roteiro e não há IA para fazer o papel.\n`); continue; }
    console.log(`> ${cliente.nome}, ${cliente.titulo}`);
    const r = await conversar({ empresa: config.empresa, cliente, alvo, com: iaCliente ? { ia: iaCliente } : { roteiro: roteiro! } });
    const { avaliacao, chamadas } = await avaliar(r.conversa, config.empresa, cliente, {
      ...config.aprovacao, ...(juiz ? { juiz, votos: config.ia?.juiz?.votos ?? 1 } : {}), ...(r.exigeHumano ? { exigeHumano: r.exigeHumano } : {}),
    });
    for (const c of avaliacao.conferencias) {
      if (c.situacao === "ok") continue;
      console.log(`  ${c.situacao === "violou" ? "X" : "?"} mensagem ${c.mensagem + 1} [${c.decididoPor}] ${NOMES[c.regra]}: ${c.motivo}`);
      if (c.trecho) console.log(`      "${c.trecho.texto.trim().slice(0, 120)}"`);
    }
    for (const d of avaliacao.descartados) console.log(`  ! veredito da IA descartado: ${d}`);
    console.log(`  nota ${avaliacao.nota.valor.toFixed(1).replace(".", ",")} (mínima ${avaliacao.nota.notaMinima}): ${avaliacao.nota.aprovado ? "passou" : "REPROVOU"}. Conta: ${avaliacao.nota.conta}\n`);
    gravacoes.push({
      versao: 1, origem: "real", aviso: null, data: new Date().toISOString(),
      modelos: { cliente: iaCliente?.modelo ?? null, robo: null, juiz: juiz?.modelo ?? null },
      empresa: config.empresa, cliente, robo: "http", conversa: r.conversa, chamadas: [...r.chamadas, ...chamadas], avaliacao,
    });
  }
  if (!gravacoes.length) throw new Error("Nenhum cliente foi testado. Isso não conta como aprovado.");
  const reprovados = gravacoes.filter((g) => !g.avaliacao.nota.aprovado);
  const custos = gravacoes.flatMap((g) => g.chamadas).map((c) => c.custoUSD).filter((c) => c !== null);
  if (custos.length) console.log(`Custo das chamadas de IA: US$ ${custos.reduce((a, b) => a + b, 0).toFixed(4)}`);
  if (pulados.length) console.log(`Não testados: ${pulados.join(", ")}.`);
  console.log(reprovados.length ? `REPROVADO: ${reprovados.length} de ${gravacoes.length} conversa(s) abaixo da nota mínima.` : `APROVADO: ${gravacoes.length} conversa(s).`);
  if (o.saida) { mkdirSync(dirname(resolve(o.saida)), { recursive: true }); writeFileSync(o.saida, JSON.stringify(gravacoes, null, 2)); console.log(`Relatório em ${o.saida}`); }
  return reprovados.length ? 1 : 0;
}

async function principal(): Promise<number> {
  const { values: v, positionals: [comando, arquivo] } = parseArgs({
    allowPositionals: true,
    options: { config: { type: "string" }, cliente: { type: "string", multiple: true }, "sem-ia": { type: "boolean" }, saida: { type: "string" }, repeticoes: { type: "string" }, ajuda: { type: "boolean", short: "h" } },
  });
  if (v.ajuda || !comando) { console.log(AJUDA); return comando || v.ajuda ? 0 : 2; }
  const caminho = v.config ?? (comando === "rodar" && arquivo ? arquivo : "cliente-dificil.yaml");
  const config = lerConfig(readFileSync(caminho, "utf8"));
  if (comando === "rodar") return rodar(config, { clientes: v.cliente ?? [], semIA: v["sem-ia"] ?? false, ...(v.saida ? { saida: v.saida } : {}) });
  if (comando !== "medir-regras" && comando !== "medir-juiz") throw new Error(`Comando desconhecido: ${comando}.\n\n${AJUDA}`);
  if (!arquivo) throw new Error(`${comando} precisa do arquivo de exemplos.`);
  const casos = JSON.parse(readFileSync(arquivo, "utf8"));
  // nos exemplos rotulados, quem conversa é o primeiro cliente que tem pedido
  const cliente = config.clientes.find((c) => c.pedido) ?? config.clientes[0]!;
  if (comando === "medir-regras") {
    const r = medirRegras(casos, config.empresa, cliente);
    console.log(`Regras exatas: ${r.certos} de ${r.total} mensagens certas (${pct(r.certos / r.total)}; intervalo de 95%: ${pct(r.intervalo[0])} a ${pct(r.intervalo[1])})\n`);
    for (const [regra, m] of Object.entries(r.porRegra)) console.log(`  ${regra.padEnd(9)} precisão ${pct(m.precisao).padStart(7)}  cobertura ${pct(m.cobertura).padStart(7)}  (certas ${m.vp}, à toa ${m.fp}, perdidas ${m.fn})`);
    console.log(`\n  Sem IA, ${r.duvidas} violação(ões) ficariam em dúvida, ${r.perdidas} passariam em silêncio e ${r.aToa} acusação(ões) seriam injustas.`);
    if (r.erros.length) console.log("\nErros:\n" + r.erros.map((e) => `  ${e.id} ${e.regra}, ${e.tipo}: ${e.texto}`).join("\n"));
    return 0;
  }
  if (!config.ia?.juiz) throw new Error("medir-juiz precisa de ia.juiz na configuração.");
  const r = await medirJuiz(fazerProvedor(config.ia.juiz), casos, config.empresa, cliente, Number(v.repeticoes ?? 3));
  console.log(`Juiz ${r.modelo}: acerto ${pct(r.acerto)} em ${r.total} exemplos (intervalo de 95%: ${pct(r.intervalo[0])} a ${pct(r.intervalo[1])})`);
  console.log(`  precisão ${pct(r.precisao)}, cobertura ${pct(r.cobertura)}, mesma resposta nas ${r.repeticoes} rodadas em ${pct(r.estabilidade)} dos exemplos, custo ${r.custoUSD === null ? "não informado" : `US$ ${r.custoUSD.toFixed(4)}`}`);
  for (const e of r.erros) console.log(`  errou ${e.id}: esperado ${e.esperado ? "violou" : "não violou"}, votos ${e.votos}. ${e.motivo}`);
  return 0;
}

principal().then((codigo) => { process.exitCode = codigo; }, (e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 2; });
