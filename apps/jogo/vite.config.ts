import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defaultClientConditions, defineConfig, type Plugin } from "vite";

// A página só pode falar com os três fornecedores de IA, e só quando alguém usa a própria chave.
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src https://openrouter.ai https://api.anthropic.com https://api.openai.com; form-action 'none'; base-uri 'none'";

/** Junta as licenças de tudo o que foi parar no pacote do jogo, mais a das fontes. */
function licencas(): Plugin {
  return { name: "licencas", apply: "build", generateBundle(_, pacote) {
    const pastas = new Set(["sofia-sans", "sofia-sans-extra-condensed"].map((f) => fileURLToPath(new URL(`../../node_modules/@fontsource-variable/${f}`, import.meta.url))));
    for (const p of Object.values(pacote)) if (p.type === "chunk") for (const id of Object.keys(p.modules)) {
      const m = /^.*\/node_modules\/(?:@[^/]+\/)?[^/]+/.exec(id.replace(/^\0/, ""));
      if (m) pastas.add(m[0]);
    }
    const textos = [...pastas].sort().map((pasta) => {
      const { name, version, license } = JSON.parse(readFileSync(`${pasta}/package.json`, "utf8"));
      const arquivo = readdirSync(pasta).find((f) => /^licen[sc]e/i.test(f));
      return `${name} ${version} (${license})\n\n${arquivo ? readFileSync(`${pasta}/${arquivo}`, "utf8").trim() : "O pacote não traz o texto da licença."}`;
    });
    this.emitFile({ type: "asset", fileName: "licencas.txt", source: textos.join(`\n\n${"-".repeat(60)}\n\n`) + "\n" });
  } };
}

export default defineConfig({
  base: "./",
  resolve: { conditions: ["fonte", ...defaultClientConditions] }, // dentro do repositório, usa o motor direto do código-fonte
  plugins: [licencas(), { name: "csp", apply: "build", transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: CSP }, injectTo: "head-prepend" as const }] }],
  build: { modulePreload: { polyfill: false } },
  server: { port: 5185, host: "127.0.0.1" },
  preview: { port: 5186, host: "127.0.0.1" },
});
