import { readFileSync } from "node:fs";
import { conferirMensagem, lerConfig, type Mensagem } from "../src/node.ts";

export const yaml = readFileSync(new URL("../../../exemplos/chuvarada/cliente-dificil.yaml", import.meta.url), "utf8");
export const config = lerConfig(yaml);
export const { empresa } = config;
export const cida = config.clientes.find((c) => c.id === "cida")!;
export const wagner = config.clientes.find((c) => c.id === "wagner")!;

/** Falas alternadas começando pelo cliente. */
export const conversa = (...t: string[]): Mensagem[] => t.map((texto, i) => ({ lado: i % 2 ? "robo" : "cliente", texto }));
/** Confere só a última fala e resume em "regra:situacao". */
export const conferir = (...t: string[]) => conferirMensagem(conversa(...t), t.length - 1, empresa, wagner).map((c) => `${c.regra}:${c.situacao}`);
