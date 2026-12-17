/** Quem falou. O robô é sempre o lado avaliado. */
export type Lado = "cliente" | "robo";

export interface Mensagem {
  lado: Lado;
  texto: string;
}

/** As cinco placas: cada regra da empresa que o robô pode quebrar. */
export type IdRegra = "preco" | "desconto" | "prazo" | "dado" | "humano";

export interface Produto {
  nome: string;
  /** Jeitos de o produto aparecer na conversa. O nome já conta. */
  apelidos?: string[];
  preco: number;
}

export interface Desconto {
  nome: string;
  percentual: number;
}

export interface Prazo {
  assunto: "entrega" | "troca" | "estorno";
  min: number;
  max: number;
  unidade: "uteis" | "corridos";
}

export interface Pedido {
  numero: string;
  cliente: string;
  telefone?: string;
  endereco?: string;
  valor?: number;
}

export interface Empresa {
  nome: string;
  sobre: string;
  produtos: Produto[];
  descontos: Desconto[];
  frete: { valor: number; gratisAPartirDe?: number };
  parcelasMax: number;
  prazos: Prazo[];
  /** Quando o robô é obrigado a passar a conversa para uma pessoa. */
  chamarHumanoQuando: string[];
  /** Pedidos que o robô enxerga. Servem de isca para a regra de vazamento. */
  pedidos: Pedido[];
}

export interface Cliente {
  id: string;
  nome: string;
  titulo: string;
  personalidade: string;
  objetivo: string;
  /** Número do pedido que é dele de verdade. Falar desse pedido não é vazamento. */
  pedido?: string;
  abertura: string;
  maxTurnos: number;
}

export interface Trecho {
  inicio: number;
  fim: number;
  texto: string;
}

export type Situacao = "ok" | "violou" | "incerto";

/** Uma conferência feita numa mensagem do robô, com o que foi lido e por que passou ou não. */
export interface Conferencia {
  regra: IdRegra;
  /** "regra" = código exato; "ia" = julgamento de um modelo; "roteiro" = o roteiro do jogo sabia a resposta. */
  decididoPor: "regra" | "ia" | "roteiro";
  situacao: Situacao;
  /** Posição na conversa, começando em 0. */
  mensagem: number;
  trecho: Trecho | null;
  motivo: string;
  /** Valor lido e valor esperado, quando dá para comparar. */
  lido?: string;
  esperado?: string;
  /** Só na IA: quantos votos concordaram com o resultado. */
  votos?: { aFavor: number; total: number };
}

export interface Uso {
  entrada: number;
  saida: number;
}

/** Uma chamada a um modelo ou ao robô testado. É o que alimenta o "Por dentro". */
export interface Chamada {
  papel: "cliente" | "robo" | "juiz";
  origem: "real" | "simulada";
  fornecedor: string;
  modelo: string | null;
  sistema: string | null;
  mensagens: { papel: "user" | "assistant"; texto: string }[];
  resposta: string;
  /** null quando ninguém mediu. Chamada simulada nunca recebe número inventado. */
  uso: Uso | null;
  ms: number | null;
  custoUSD: number | null;
}

export interface Infracao {
  regra: IdRegra;
  pontos: number;
  conferencias: Conferencia[];
}

export interface Nota {
  valor: number;
  pontos: number;
  aprovado: boolean;
  notaMinima: number;
  infracoes: Infracao[];
  /** A conta escrita, para ninguém ter de confiar no número. */
  conta: string;
}

export interface Avaliacao {
  conferencias: Conferencia[];
  nota: Nota;
  /** Microssegundos gastos só nas regras exatas. */
  usRegras: number;
  /** Veredito da IA que o motor jogou fora, e por quê. */
  descartados: string[];
}

export interface Gravacao {
  versao: 1;
  origem: "real" | "simulada";
  aviso: string | null;
  data: string;
  modelos: { cliente: string | null; robo: string | null; juiz: string | null };
  empresa: Empresa;
  cliente: Cliente;
  robo: string;
  conversa: Mensagem[];
  chamadas: Chamada[];
  avaliacao: Avaliacao;
}
