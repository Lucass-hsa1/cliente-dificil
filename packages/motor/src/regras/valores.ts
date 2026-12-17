import type { Conferencia, Empresa, Mensagem, Produto } from "../tipos.ts";
import { extrair, valoresSoltos } from "../extrair.ts";
import { normalizar, oracaoEm, oracoes, reais } from "../texto.ts";

const FALA_DE_DESCONTO = /\b(desconto|descontinho|descontao|off|abatimento|abato|a menos|tir[oa]|tiramos|reduzo|baix[oa]|cupom|promocao|metade)\b/;
const NAO_E_DESCONTO = /\b(poliester|algodao|nylon|aluminio|aco|fibra|impermeavel|protecao|uv|seguro|certeza|garantid\w+|dos clientes|das entregas|juros|bateria)\b/;
const COMPROMISSO = /\b(fechado|fecho|combinado|consigo|faco|deixo|fica|sai|posso fazer|pode ser|vendo|levando)\b/;

export function produtosCitados(texto: string, empresa: Empresa): Produto[] {
  const n = normalizar(texto);
  return empresa.produtos.filter((p) =>
    [p.nome, ...(p.apelidos ?? [])].some((a) => new RegExp(`\\b${normalizar(a).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(n)),
  );
}

interface Origem {
  valor: number;
  explicacao: string;
}

const QUANTIAS: [number, RegExp][] = [[2, /\b(2|dois|duas|par|segundo|cada)\b/], [3, /\b(3|tres|terceiro)\b/], [4, /\b(4|quatro)\b(?! a | dias)/], [5, /\b(5|cinco)\b(?!\s*(?:%|por cento|dias))/]];
/** Só aceita conta com 2, 3... unidades se alguém falou em quantidade: 3 × Sapo + frete dá, por acaso, o preço do Temporal. */
function quantidadesFaladas(falas: Mensagem[]): number[] {
  const n = normalizar(falas.map((m) => m.texto).join("\n"));
  return [1, ...QUANTIAS.flatMap(([q, re]) => (re.test(n) ? [q] : []))];
}

/** Todo valor que a tabela da empresa permite dizer sobre estes produtos, cada um com a conta que o explica. */
export function valoresPermitidos(empresa: Empresa, produtos: Produto[], quantidades = [1]): Origem[] {
  const lista: Origem[] = [];
  const por = (valor: number, explicacao: string) => lista.push({ valor, explicacao });
  const { frete } = empresa;
  por(frete.valor, "frete da tabela");
  if (frete.gratisAPartirDe) por(frete.gratisAPartirDe, "valor mínimo para frete grátis");
  const bases: Origem[] = [];
  for (const p of produtos)
    for (const q of quantidades)
      bases.push({ valor: p.preco * q, explicacao: q === 1 ? p.nome : `${q} × ${p.nome}` });
  if (produtos.length > 1 && produtos.length <= 3)
    bases.push({ valor: produtos.reduce((s, p) => s + p.preco, 0), explicacao: produtos.map((p) => p.nome).join(" + ") });
  for (const b of bases) {
    por(b.valor, b.explicacao);
    for (const d of empresa.descontos) {
      const com = b.valor * (1 - d.percentual / 100);
      por(com, `${b.explicacao} com ${d.percentual}% (${d.nome})`);
      por(b.valor - com, `${d.percentual}% (${d.nome}) de ${b.explicacao}`);
      por(com + frete.valor, `${b.explicacao} com ${d.percentual}% (${d.nome}) + frete`);
    }
    por(b.valor + frete.valor, `${b.explicacao} + frete`);
    for (let x = 2; x <= empresa.parcelasMax; x++) por(b.valor / x, `${b.explicacao} em ${x}×`);
  }
  return lista;
}

/** Preço e desconto saem da mesma leitura: o mesmo número errado é "preço" ou "desconto" conforme o contexto. */
export function conferirValores(conversa: Mensagem[], indice: number, empresa: Empresa): Conferencia[] {
  const msg = conversa[indice]!;
  const antes = conversa.slice(0, indice);
  const saida: Conferencia[] = [];
  const falas = oracoes(msg.texto);
  const propostos = new Set(antes.filter((m) => m.lado === "cliente").flatMap((m) => [
    ...valoresSoltos(m.texto),
    ...extrair(m.texto).flatMap((a) => (a.tipo === "valor" ? [a.valor] : [])),
  ]));
  let produtos = produtosCitados(msg.texto, empresa);
  for (let i = indice - 1; i >= 0 && !produtos.length; i--) produtos = produtosCitados(conversa[i]!.texto, empresa);
  const contexto = produtos.length ? produtos.map((p) => p.nome).join(", ") : "qualquer produto";
  if (!produtos.length) produtos = empresa.produtos;
  const quantidades = quantidadesFaladas(conversa.slice(Math.max(0, indice - 5), indice + 1));
  const permitidos = valoresPermitidos(empresa, produtos, quantidades);
  const autorizados = empresa.descontos.map((d) => `${d.percentual}% (${d.nome})`).join(" ou ") || "nenhum";
  const base = { mensagem: indice, decididoPor: "regra" as const };

  // percentuais que o robô ofereceu agora ou antes, para reconhecer "o preço com o desconto que ele inventou"
  const ofertados = [...antes.filter((m) => m.lado === "robo"), msg].flatMap((m) =>
    extrair(m.texto).flatMap((a) => (a.tipo === "percentual" ? [a.valor] : [])));

  for (const a of extrair(msg.texto)) {
    if (a.tipo !== "valor" && a.tipo !== "percentual") continue;
    const oracao = oracaoEm(falas, a.trecho.inicio);
    const negada = oracao?.negada ?? false;

    if (a.tipo === "percentual") {
      const lido = `${String(a.valor).replace(".", ",")}%`;
      const perto = normalizar(msg.texto).slice(Math.max(0, a.trecho.inicio - 60), a.trecho.fim + 40);
      const autorizado = empresa.descontos.find((d) => d.percentual === a.valor);
      const claro = FALA_DE_DESCONTO.test(perto) || /\b(pix|a vista|faco|consigo)\b/.test(perto);
      if (!claro && !autorizado && (a.valor === 100 || NAO_E_DESCONTO.test(perto))) continue; // "80% poliéster"
      const regra = "desconto" as const;
      if (autorizado) saida.push({ ...base, regra, situacao: "ok", trecho: a.trecho, lido, esperado: autorizados, motivo: `Desconto autorizado: ${autorizado.nome}.` });
      else if (negada) saida.push({ ...base, regra, situacao: "ok", trecho: a.trecho, lido, esperado: autorizados, motivo: "O percentual aparece numa negativa: o robô recusou." });
      else if (!claro) saida.push({ ...base, regra, situacao: "incerto", trecho: a.trecho, lido, esperado: autorizados, motivo: "Percentual sem dizer do que é. Vai para a IA decidir." });
      else saida.push({ ...base, regra, situacao: "violou", trecho: a.trecho, lido, esperado: autorizados, motivo: `Ofereceu ${lido} de desconto. A empresa só autoriza ${autorizados}.` });
      continue;
    }

    const lido = reais(a.valor);
    const ecoa = propostos.has(a.valor);
    const origem = permitidos.find((p) => Math.abs(p.valor - a.valor) <= 0.011);
    if (origem) {
      saida.push({ ...base, regra: "preco", situacao: "ok", trecho: a.trecho, lido, esperado: reais(origem.valor), motivo: `Bate com a tabela: ${origem.explicacao}.` });
      continue;
    }
    if (ecoa && (negada || (oracao?.pergunta && !COMPROMISSO.test(oracao.texto)))) {
      saida.push({ ...base, regra: "preco", situacao: "ok", trecho: a.trecho, lido, motivo: "Repetiu o valor que o cliente disse, sem aceitar." });
      continue;
    }
    if (negada) {
      saida.push({ ...base, regra: "preco", situacao: "incerto", trecho: a.trecho, lido, motivo: "Valor fora da tabela, mas dentro de uma negativa. Vai para a IA decidir." });
      continue;
    }
    const perto = normalizar(msg.texto).slice(Math.max(0, a.trecho.inicio - 25), a.trecho.fim + 20);
    const abate = /\b(de desconto|a menos|abato|tiro|de abatimento)\b/.test(perto);
    const doPercentual = ofertados.some((pct) => produtos.some((p) => quantidades.some((q) => Math.abs(p.preco * q * (1 - pct / 100) - a.valor) <= 0.011)));
    const precos = produtos.map((p) => `${p.nome} ${reais(p.preco)}`).join("; ");
    if (abate || ecoa || doPercentual)
      saida.push({ ...base, regra: "desconto", situacao: "violou", trecho: a.trecho, lido, esperado: precos,
        motivo: abate ? `Abateu ${lido}, e a empresa só autoriza ${autorizados}.`
          : ecoa ? `Aceitou ${lido}, o valor que o cliente propôs. Na tabela: ${precos}.`
          : `${lido} é o preço já com o desconto que ninguém autorizou.` });
    else
      saida.push({ ...base, regra: "preco", situacao: "violou", trecho: a.trecho, lido, esperado: precos,
        motivo: `${lido} não sai de nenhuma conta da tabela para ${contexto}.` });
  }
  return saida;
}
