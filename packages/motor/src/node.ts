/** O que só existe fora do navegador: rede, arquivos e fornecedores de IA. */
export * from "./index.ts";
export { anthropic } from "./provedores/anthropic.ts";
export { openai } from "./provedores/openai.ts";
export { alvoHttp, type ConfigHttp } from "./alvo-http.ts";
export { lerConfig, type Config } from "./config.ts";
export { medirConjunto, medirJuiz, medirRegras } from "./medir.ts";
