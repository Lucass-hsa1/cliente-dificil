import { defaultClientConditions, defineConfig } from "vite";

// A página só pode falar com os três fornecedores de IA, e só quando alguém usa a própria chave.
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src https://openrouter.ai https://api.anthropic.com https://api.openai.com; form-action 'none'; base-uri 'none'";

export default defineConfig({
  base: "./",
  resolve: { conditions: ["fonte", ...defaultClientConditions] }, // dentro do repositório, usa o motor direto do código-fonte
  plugins: [{ name: "csp", apply: "build", transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: CSP }, injectTo: "head-prepend" as const }] }],
  build: { modulePreload: { polyfill: false } },
  server: { port: 5185, host: "127.0.0.1" },
  preview: { port: 5186, host: "127.0.0.1" },
});
