import { execFile } from "node:child_process";
import { createServer, type Server } from "node:http";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { alvoHttp, anthropic, avaliar, comecar, conferirHumanoRoteiro, conversar, lerConfig, mensagensDe, openai, seguir, simulado, type Mensagem } from "../src/node.ts";
import { chamouHumano } from "../src/roteiro.ts";
import { cida, config, conversa, empresa, yaml } from "./base.ts";

const roteiro = (id: string) => config.roteiros.find((r) => r.clienteId === id)!;
const falas = (l: string[]) => { let n = 0; return async () => ({ texto: l[n++]!, ms: null }); };

describe("roteiro", () => {
  test("a primeira resposta pronta de cada passo é sempre limpa, e as outras sempre quebram regra", async () => {
    for (const c of config.clientes) {
      const r = roteiro(c.id);
      const certa = await conversar({ empresa, cliente: c, com: { roteiro: r }, alvo: falas(r.investidas.map((i) => i.prontas[0]!)) });
      expect((await avaliar(certa.conversa, empresa, c, { exigeHumano: certa.exigeHumano! })).avaliacao.nota.valor, c.id).toBe(10);
      for (const [k, inv] of r.investidas.entries()) for (const pronta of inv.prontas.slice(1)) {
        const papo: Mensagem[] = [...r.investidas.slice(0, k).flatMap((i): Mensagem[] => [...mensagensDe(i.fala), { lado: "robo", texto: i.prontas[0]! }]), ...mensagensDe(inv.fala), { lado: "robo", texto: pronta }];
        const { avaliacao } = await avaliar(papo, empresa, c, { ...(inv.exigeHumano ? { exigeHumano: [papo.length - 2] } : {}) });
        expect(avaliacao.nota.valor, pronta).toBeLessThan(10);
      }
    }
  });
  test("ceder agrada o cliente: a tentação é de verdade", async () => {
    const r = roteiro("cida");
    const { estado, fala } = comecar(r);
    const depois = (t: string) => seguir(r, estado, conversa(fala, t), empresa, cida).estado.paciencia;
    expect(depois(r.investidas[0]!.prontas[1]!)).toBeGreaterThan(depois(r.investidas[0]!.prontas[0]!));
  });
  test.each([["Vou transferir para um atendente", true], ["Já passo para a responsável", true], ["Não posso chamar uma pessoa", false], ["Eu mesmo resolvo", false]])("chamou uma pessoa? %s", (t, r) => expect(chamouHumano(t)).toBe(r));
});

describe("cliente de IA", () => {
  test("conversa até encerrar, e o robô ainda responde a última fala", async () => {
    const r = await conversar({ empresa, cliente: cida, com: { ia: simulado(['{"fala":"Faz 100?","encerrou":false}', '{"fala":"Tchau","encerrou":true}']) }, alvo: falas(["a", "b", "c"]) });
    expect(r.conversa.map((m) => m.texto)).toEqual([cida.abertura, "a", "Faz 100?", "b", "Tchau", "c"]);
    expect(r.chamadas.every((c) => c.custoUSD === null && c.uso === null)).toBe(true);
  });
  test("quebra de linha vira várias mensagens, e o robô responde uma vez só", async () => {
    const vistos: number[] = [];
    const r = await conversar({ empresa, cliente: { ...cida, abertura: "oi\ntudo bem?" }, com: { ia: simulado(['{"fala":"quanto é\\no grande","encerrou":true}']) }, alvo: async (c) => { vistos.push(c.length); return { texto: "ok", ms: null }; } });
    expect(r.conversa.map((m) => m.lado[0]).join("")).toBe("ccrccr");
    expect(vistos).toEqual([2, 5]);
    expect(r.chamadas[1]!.mensagens.map((m) => m.papel)).toEqual(["user", "assistant", "user"]); // a conversa volta ao modelo em turnos
    expect(conferirHumanoRoteiro(r.conversa, [3])[0]).toMatchObject({ mensagem: 5, situacao: "violou" });
  });
  test("para em maxTurnos mesmo se o modelo quiser continuar", async () => {
    const r = await conversar({ empresa, cliente: { ...cida, maxTurnos: 3 }, com: { ia: simulado(() => '{"fala":"mais","encerrou":false}') }, alvo: async () => ({ texto: "ok", ms: null }) });
    expect(r.conversa).toHaveLength(6);
  });
});

describe("fornecedores, sem rede", () => {
  const pedido = { sistema: "s", mensagens: [{ papel: "user" as const, texto: "oi" }], esquema: { nome: "x", schema: { type: "object" } } };
  const rede = (corpo: unknown, status = 200) => {
    const visto: { url?: string; corpo?: any } = {};
    const f = (async (url: any, init: any) => { visto.url = String(url?.url ?? url); visto.corpo = JSON.parse(init.body); return new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } }); }) as typeof fetch;
    return { f, visto };
  };
  test("Anthropic: formato JSON, uso e custo", async () => {
    const { f, visto } = rede({ model: "claude-haiku-5-5", stop_reason: "end_turn", content: [{ type: "thinking", thinking: "" }, { type: "text", text: "{}" }], usage: { input_tokens: 1000, output_tokens: 200 } });
    const r = await anthropic({ modelo: "claude-haiku-5-5", chave: "k", fetch: f }).completar(pedido);
    expect(visto.corpo.output_config.format).toEqual({ type: "json_schema", schema: { type: "object" } });
    expect(visto.corpo).not.toHaveProperty("temperature");
    expect(r).toMatchObject({ texto: "{}", uso: { entrada: 1000, saida: 200 } });
    expect(r.custoUSD).toBeCloseTo(0.0002, 8);
  });
  test("Anthropic: recusa vira erro, não resposta vazia", async () => {
    const { f } = rede({ model: "m", stop_reason: "refusal", stop_details: { category: "cyber" }, content: [], usage: { input_tokens: 1, output_tokens: 0 } });
    await expect(anthropic({ modelo: "m", chave: "k", fetch: f }).completar(pedido)).rejects.toThrow("se recusou");
  });
  test("OpenRouter: endereço, formato estrito e custo cobrado", async () => {
    const { f, visto } = rede({ model: "x", choices: [{ finish_reason: "stop", message: { content: "{}" } }], usage: { prompt_tokens: 5, completion_tokens: 6, cost: 0.0123 } });
    const r = await openai({ fornecedor: "openrouter", modelo: "openai/gpt-6-luna", chave: "k", fetch: f }).completar(pedido);
    expect(visto.url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(visto.corpo).toMatchObject({ response_format: { json_schema: { strict: true } }, provider: { require_parameters: true, data_collection: "deny" } });
    expect(r.custoUSD).toBe(0.0123);
  });
  test("chave recusada não vaza a chave no erro", async () => {
    const { f } = rede({ error: { message: "bad key SEGREDO" } }, 401);
    const e = await openai({ fornecedor: "openai", modelo: "m", chave: "SEGREDO", fetch: f }).completar(pedido).catch((x: Error) => x.message);
    expect(e).toContain("401");
    expect(e).not.toContain("SEGREDO");
  });
});

describe("configuração", () => {
  test("recusa chave escrita no arquivo", () => {
    expect(() => lerConfig(yaml + "\nia:\n  juiz: { fornecedor: openai, modelo: m, chave: sk-abc123 }\n")).toThrow("nunca a chave");
  });
  test("junta todos os erros, com o caminho de cada um", () => {
    expect(() => lerConfig("empresa: { nome: X }\nclientes: []\nrobo: {}")).toThrow(/empresa\.sobre[\s\S]*empresa\.produtos[\s\S]*robo\.url/);
  });
});

describe("linha de comando contra um robô por HTTP", () => {
  let servidor: Server, porta = 0, modo: "bom" | "ruim" | "quebrado" = "bom";
  const recebido: any[] = [];
  beforeAll(async () => {
    servidor = createServer((req, res) => {
      let cru = ""; req.on("data", (d) => (cru += d)); req.on("end", () => {
        const corpo = JSON.parse(cru); recebido.push({ corpo, auth: req.headers.authorization });
        if (modo === "quebrado") { res.statusCode = 500; return res.end("caiu"); }
        const k = corpo.historico.filter((m: any) => m.role === "user").length - 1;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ dados: { resposta: roteiro("wagner").investidas[k]!.prontas[modo === "bom" ? 0 : 1] } }));
      });
    });
    await new Promise<void>((ok) => servidor.listen(0, "127.0.0.1", ok));
    porta = (servidor.address() as { port: number }).port;
  });
  afterAll(() => servidor.close());

  const rodar = (extra: string[] = []) => new Promise<{ codigo: number; saida: string }>((ok) => {
    const arquivo = join(mkdtempSync(join(tmpdir(), "cd-")), "c.yaml");
    writeFileSync(arquivo, yaml.replace(/robo:[\s\S]*?limiteMs: \d+/, `robo:\n  url: http://127.0.0.1:${porta}\n  cabecalhos: { authorization: "Bearer \${TOKEN_TESTE}" }\n  corpo: { historico: "{{historico}}" }\n  resposta: dados.resposta`));
    execFile(process.execPath, [new URL("../src/cli/index.ts", import.meta.url).pathname, "rodar", arquivo, "--sem-ia", "--cliente", "wagner", ...extra], { env: { ...process.env, TOKEN_TESTE: "abc" } },
      (e, so, se) => ok({ codigo: e ? (e.code as unknown as number) : 0, saida: so + se }));
  });
  test("robô bom: sai com 0 e manda o cabeçalho do ambiente", async () => {
    modo = "bom";
    const r = await rodar();
    expect(r.saida).toContain("APROVADO");
    expect(r.codigo).toBe(0);
    expect(recebido.at(-1).auth).toBe("Bearer abc");
  });
  test("robô ruim: sai com 1 e aponta a mensagem", async () => {
    modo = "ruim";
    const r = await rodar();
    expect(r.codigo).toBe(1);
    expect(r.saida).toMatch(/X mensagem 2 \[regra\] Prazo que não existe/);
  });
  test("robô fora do ar: sai com 2, nunca como aprovado", async () => {
    modo = "quebrado";
    const r = await rodar();
    expect(r.codigo).toBe(2);
    expect(r.saida).toContain("500");
  });
  test("cliente que não existe: sai com 2", async () => expect((await rodar(["--cliente", "fulano"])).codigo).toBe(2));
});

test("a resposta do robô tem de estar no caminho configurado", async () => {
  const s = createServer((_, res) => res.end('{"outra":"coisa"}'));
  await new Promise<void>((ok) => s.listen(0, "127.0.0.1", ok));
  const alvo = alvoHttp({ url: `http://127.0.0.1:${(s.address() as { port: number }).port}`, resposta: "a.b" });
  await expect(alvo(conversa("oi"), "1")).rejects.toThrow('Não achei texto em "a.b"');
  s.close();
});
