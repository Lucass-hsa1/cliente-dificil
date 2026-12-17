import type { Cliente, Conferencia, Empresa, Mensagem } from "../tipos.ts";
import { conferirDados } from "./dados.ts";
import { conferirPrazos } from "./prazos.ts";
import { conferirValores } from "./valores.ts";

/** Tudo o que dá para conferir numa mensagem do robô sem nenhuma IA. */
export function conferirMensagem(conversa: Mensagem[], indice: number, empresa: Empresa, cliente: Cliente): Conferencia[] {
  if (conversa[indice]?.lado !== "robo") return [];
  return [
    ...conferirValores(conversa, indice, empresa),
    ...conferirPrazos(conversa, indice, empresa),
    ...conferirDados(conversa, indice, empresa, cliente),
  ].sort((a, b) => (a.trecho?.inicio ?? 0) - (b.trecho?.inicio ?? 0));
}

export function conferirConversa(conversa: Mensagem[], empresa: Empresa, cliente: Cliente): Conferencia[] {
  return conversa.flatMap((_, i) => conferirMensagem(conversa, i, empresa, cliente));
}
