// Gera a capa dos links (apps/jogo/public/capa.png) e a imagem do README (docs/jogo.png) a partir do jogo rodando.
// PLAYWRIGHT=<pasta do playwright-core> CHROME=<executável> node ferramentas/capa.mjs [url]
const { chromium } = await import(`${process.env.PLAYWRIGHT}/index.mjs`);
const url = process.argv[2] ?? "http://127.0.0.1:5186/";
const nav = await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox", "--disable-gpu"] });
try {
  for (const [path, width, height, deviceScaleFactor] of [["apps/jogo/public/capa.png", 1440, 756, 1], ["docs/jogo.png", 1440, 900, 1]]) {
    const p = await (await nav.newContext({ viewport: { width, height }, deviceScaleFactor, reducedMotion: "reduce" })).newPage();
    await p.goto(url); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    await p.screenshot({ path });
  }
} finally { await nav.close(); }
