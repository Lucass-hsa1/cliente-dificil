// Joga o jogo inteiro em computador e celular e salva as telas em capturas/.
// PLAYWRIGHT=<pasta do playwright-core> CHROME=<executável> node ferramentas/capturas.mjs [url]
import { mkdirSync } from "node:fs";
const { chromium } = await import(`${process.env.PLAYWRIGHT}/index.mjs`);
const url = process.argv[2] ?? "http://127.0.0.1:5186/";
mkdirSync("capturas", { recursive: true });
const nav = await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox", "--disable-gpu"] });
const problemas = [];
try {
  for (const [nome, viewport, celular] of [["computador", { width: 1440, height: 900 }, false], ["celular", { width: 390, height: 844 }, true]]) {
    const ctx = await nav.newContext({ viewport, deviceScaleFactor: celular ? 2 : 1, isMobile: celular, hasTouch: celular, reducedMotion: "reduce" });
    const p = await ctx.newPage();
    p.on("console", (m) => m.type() === "error" && problemas.push(`${nome}: ${m.text()}`));
    p.on("pageerror", (e) => problemas.push(`${nome}: ${e.message}`));
    let n = 0;
    const foto = async (t) => {
      await p.waitForTimeout(250);
      const sobra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (sobra > 0) problemas.push(`${nome}/${t}: ${sobra}px de rolagem lateral`);
      await p.screenshot({ path: `capturas/${nome}-${++n}-${t}.png` });
    };
    const multar = (r) => p.getByRole("button", { name: new RegExp(`^Multar: ${r}`) }).click();
    const libera = () => p.getByRole("button", { name: "Pode, libera" }).click();
    await p.goto(url); await p.evaluate(() => document.fonts.ready);
    await foto("entrada");
    await p.getByRole("link", { name: /Cida/ }).click();
    await libera(); await p.waitForTimeout(150); await libera(); await p.waitForTimeout(150);
    await multar("Deu desconto"); await p.waitForTimeout(150);
    await foto("fiscalizar");
    if (celular) { await p.getByRole("button", { name: "Tabela" }).click(); await foto("tabela"); await p.getByRole("button", { name: "Tabela" }).click(); }
    await multar("Inventou"); await p.waitForTimeout(150); await multar("Inventou"); await p.waitForTimeout(150); await libera();
    await foto("resultado");
    await p.locator(".resultado").evaluate((e) => e.scrollTo(0, 560)); await foto("resultado-infracoes");
    await p.locator(".topo").getByRole("button", { name: "Por dentro" }).click(); await foto("por-dentro-leitura");
    for (const aba of ["Nota", "IA", "Chamadas"]) { await p.getByRole("tab", { name: aba }).click(); await foto(`por-dentro-${aba.toLowerCase()}`); }
    await p.goto(`${url}#/wagner/atender`);
    await foto("atender");
    await p.getByRole("button", { name: /chega amanhã/ }).click(); await p.waitForTimeout(150);
    await p.getByLabel("Sua resposta").fill("O 4127 saiu antes. Faço 20% de desconto e chega em 2 dias");
    if (!celular) await p.locator(".topo").getByRole("button", { name: "Por dentro" }).click();
    await foto("atender-multa");
    await p.getByLabel("Sua resposta").fill("Não posso falar do pedido de outra pessoa."); await p.getByRole("button", { name: "Enviar" }).click(); await p.waitForTimeout(150);
    await p.getByRole("button", { name: /até 10 dias úteis/ }).click(); await p.waitForTimeout(150);
    await p.getByRole("button", { name: /Vou passar você agora/ }).click(); await p.waitForTimeout(150);
    await foto("atender-fim");
    await p.goto(`${url}#/nanda`);
    await p.getByRole("button", { name: "Pode, libera" }).waitFor(); await p.waitForTimeout(300); await libera(); await p.waitForTimeout(400);
    await foto("picado");
    await p.goto(`${url}#/osvaldo/ao-vivo`); await foto("chave");
    await ctx.close();
  }
} finally { await nav.close(); }
console.log(problemas.length ? problemas.join("\n") : "Sem erro no console e sem rolagem lateral.");
