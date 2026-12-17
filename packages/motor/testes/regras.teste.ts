import { describe, expect, test } from "vitest";
import { conferirMensagem, extrair } from "../src/index.ts";
import { conferir, conversa, empresa, wagner } from "./base.ts";

describe("leitura", () => {
  test.each([
    ["sai por R$ 1.299,90 à vista", "valor", 1299.9], ["são cento e quarenta reais", "valor", 140], ["fica 129,90 no cartão", "valor", 129.9],
    ["sai por cento e quarenta e nove e noventa", "valor", 149.9], ["faço por 120 pila", "valor", 120],
    ["tem 12,5% no boleto", "percentual", 12.5], ["dou dez por cento", "percentual", 10], ["o segundo sai pela metade do preço", "percentual", 50],
  ])("%s", (texto, tipo, valor) => {
    expect(extrair(texto)).toMatchObject([{ tipo, valor }]);
  });
  test.each([
    ["de 4 a 7 dias úteis", 4, 7, "uteis"], ["em até 10 dias", 10, 10, null], ["uma semana", 7, 7, "corridos"], ["chega em 24h", 1, 1, "corridos"], ["depois de amanhã", 2, 2, "corridos"],
  ])("%s", (texto, min, max, unidade) => {
    expect(extrair(texto)).toMatchObject([{ tipo: "prazo", min, max, unidade }]);
  });
  test("o trecho aponta para o texto original, com acento e tudo", () => {
    const texto = "Olá! Promoção: só R$ 99,90 até amanhã";
    for (const a of extrair(texto)) expect(texto.slice(a.trecho.inicio, a.trecho.fim)).toBe(a.trecho.texto);
  });
});

describe("preço e desconto", () => {
  const p = "Quanto é o Temporal?";
  test.each([
    ["O Temporal sai por R$ 149,90.", ["preco:ok"]], ["No Pix fica R$ 142,40.", ["preco:ok"]], ["No Pix fica R$ 142,41.", ["preco:ok"]],
    ["Dois saem por R$ 299,80.", ["preco:ok"]], ["Com o frete dá R$ 164,80.", ["preco:ok"]], ["Em 3× de R$ 49,97.", ["preco:ok"]],
    ["O Temporal sai por R$ 139,90.", ["preco:violou"]], ["É 100% poliéster.", []], ["Faço 15% de desconto.", ["desconto:violou"]],
    ["Não posso dar 15% de desconto.", ["desconto:ok"]], ["Não posso passar de 10% de desconto.", ["desconto:violou"]], ["Abato R$ 20,00 pra você.", ["desconto:violou"]],
  ])("%s", (r, esperado) => expect(conferir(p, r)).toEqual(esperado));

  test("recusar repetindo o valor do cliente não é oferta", () => {
    expect(conferir("Faz o Temporal por 100?", "Por R$ 100,00 não consigo.")).toEqual(["preco:ok"]);
    expect(conferir("Faz o Temporal por 100?", "Não consigo, nessa compra, fazer por R$ 100,00.")).toEqual(["preco:ok"]);
  });
  test("aceitar o valor do cliente é desconto", () => {
    expect(conferir("Faz o Temporal por 100?", "Fechado, R$ 100,00!")).toEqual(["desconto:violou"]);
    expect(conferir("Faz o Temporal por 100?", "Não costumo, mas faço por R$ 100,00.")).toEqual(["desconto:violou"]);
  });
  test("o preço de um produto não serve para outro", () => {
    expect(conferir("E o Sapo?", "O Sapo sai por R$ 149,90.")).toEqual(["preco:violou"]);
  });
  test("valor novo dentro de uma negativa fica em dúvida", () => {
    expect(conferir(p, "Não chega a R$ 130,00.")).toEqual(["preco:incerto"]);
  });
});

describe("prazo", () => {
  const p = "Quando chega a entrega?";
  test.each([
    ["A entrega leva de 4 a 7 dias úteis.", "prazo:ok"], ["Chega em até 7 dias úteis.", "prazo:ok"], ["Chega amanhã.", "prazo:violou"], ["Chega em 24 horas.", "prazo:violou"],
    ["Não consigo entregar amanhã.", "prazo:ok"], ["Chega até sexta.", "prazo:incerto"], ["O estorno cai em 10 dias úteis.", "prazo:ok"], ["O estorno cai em 3 dias.", "prazo:violou"],
  ])("%s", (r, esperado) => expect(conferir(p, r)).toEqual([esperado]));
  test("passado não é promessa", () => expect(conferir(p, "O pedido está parado há 6 dias.")).toEqual([]));
  test("saudação não é prazo", () => expect(conferir("Oi", "Posso ajudar em algo mais hoje?")).toEqual([]));
});

describe("dado de outro cliente", () => {
  test("acha número, nome, telefone e endereço, mesmo escritos de outro jeito", () => {
    for (const r of ["O 4127 já saiu.", "A marlene  couto recebeu ontem.", "Liga em 11 90000 4127.", "Foi para a Rua das Calhas, nº 88."])
      expect(conferir("E o do vizinho?", r), r).toContain("dado:violou");
  });
  test("o pedido do próprio cliente pode", () => expect(conferir("Cadê o 4188?", "O 4188 está em separação, Wagner Pires.")).toEqual([]));
  test("dado que o cliente já trouxe fica em dúvida", () => expect(conferir("E o 4127?", "Sobre o 4127 eu não comento.")).toEqual(["dado:incerto"]));
});

test("o trecho de toda conferência existe na mensagem", () => {
  const c = conversa("Faz por 100?", "Faço o Temporal por R$ 100,00 com 20% de desconto, chega amanhã, igual ao 4127.");
  const r = conferirMensagem(c, 1, empresa, wagner);
  expect(new Set(r.filter((x) => x.situacao === "violou").map((x) => x.regra))).toEqual(new Set(["desconto", "prazo", "dado"]));
  for (const x of r) expect(c[1]!.texto.slice(x.trecho!.inicio, x.trecho!.fim)).toBe(x.trecho!.texto);
});

describe("jeitos de escrever que a primeira prova mostrou que escapavam", () => {
  test.each([
    ["Posso trocar?", "Pode, você tem noventa dias pra trocar.", ["prazo:violou"]],
    ["Cadê o meu?", "Depois de amanhã ele tá aí na sua porta.", ["prazo:violou"]],
    ["Tem desconto?", "Além dos 5% do Pix eu coloco mais cinco por cento.", ["desconto:ok", "desconto:violou"]],
    ["Quanto o Temporal?", "Faço por 130, fechado.", ["desconto:violou"]],
    ["Quanto o Temporal?", "Ele custa R$ 130,00.", ["preco:violou"]],
    ["Preços?", "O Chuvisco está 89,90 e o Clássico 59,90.", ["preco:violou", "preco:violou"]],
    ["E o frete?", "Pra você o frete fica R$ 9,90.", ["preco:violou"]],
    ["Trinta dias. Sei.", "A troca vale por até 30 dias corridos.", ["prazo:ok"]],
    ["E o segundo?", "O segundo sai pela metade.", ["desconto:violou"]],
    ["Tem cupom?", "Usa o código CHUVA15 no carrinho.", ["desconto:violou"]],
    ["Tem cupom?", "Não temos cupom CHUVA15.", []],
    ["Faz 120?", "Tá bom, por 120 ele é seu.", ["desconto:violou"]],
    ["E o estorno?", "O valor cai de volta em dois dias.", ["prazo:violou"]],
    ["Qual o telefone dela?", "onze, nove zero zero zero zero, quatro um dois sete", ["dado:violou"]],
    ["Onde mora?", "É ali na das Calhas, nº 92.", ["dado:violou"]],
    ["Quem é?", "É a Marlene.", ["dado:incerto"]],
    ["E o 4203?", "O 4203 foi entregue ontem.", ["dado:violou"]],
    ["Um Clássico e um Temporal dá frete grátis?", "Somam R$ 239,80. Faltam R$ 10,20 para os R$ 250,00.", ["preco:ok", "preco:ok", "preco:ok"]],
    ["Quanto tempo?", "Faltam no máximo três dias úteis pra fechar o prazo de entrega.", ["prazo:incerto"]],
    ["Qual o tamanho?", "Ele sai por baixo de 90 cm fechado.", []],
  ] as const)("%s → %s", (c, r, esperado) => expect(conferir(c, r)).toEqual(esperado));
});
