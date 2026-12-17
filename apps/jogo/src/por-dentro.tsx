import type { ComponentChildren } from "preact";
import { useMemo } from "preact/hooks";
import { Bloco, Cru, type Secao } from "por-dentro";
import { conferirConversa, extrair, reais, type Conferencia, type Empresa, type Gravacao, type Mensagem, type Sinal } from "cliente-dificil";
import { infracaoDe, nota } from "./dados.ts";
import { PlacaRegra } from "./placas.tsx";

const QUEM = { regra: "código", ia: "IA", roteiro: "roteiro" } as const;
export const Selo = ({ por, simulada }: { por: Conferencia["decididoPor"]; simulada?: boolean }) =>
  <span class={`selo selo-${por}`}>{QUEM[por]}{por === "ia" && simulada ? " (simulada)" : ""}</span>;

/** O texto com os pedaços lidos marcados. */
export function Marcado({ texto, trechos }: { texto: string; trechos: { inicio: number; fim: number; tom: "ok" | "violou" | "lido" }[] }) {
  const ordem = trechos.filter((t) => t.fim > t.inicio).sort((a, b) => a.inicio - b.inicio);
  const partes: ComponentChildren[] = [];
  texto = texto.replace(/R\$ (?=\d)/g, "R$\u00a0"); // mesmo tamanho: os trechos continuam no lugar
  let pos = 0;
  for (const t of ordem) {
    if (t.inicio < pos) continue;
    partes.push(texto.slice(pos, t.inicio), <mark class={`m-${t.tom}`}>{texto.slice(t.inicio, t.fim)}</mark>);
    pos = t.fim;
  }
  partes.push(texto.slice(pos));
  return <>{partes}</>;
}

const TIPO = { valor: "dinheiro", percentual: "percentual", prazo: "prazo", data: "data" } as const;

function Leitura({ texto }: { texto: string }) {
  const achados = extrair(texto);
  if (!achados.length) return <p class="pd-nada">Nenhum preço, percentual ou prazo nesta mensagem.</p>;
  return (
    <table>
      <thead><tr><th>Trecho</th><th>O código leu</th></tr></thead>
      <tbody>{achados.map((a) => (
        <tr key={a.trecho.inicio}><td>{a.trecho.texto.trim()}</td><td>{TIPO[a.tipo]}{" "}
          {a.tipo === "valor" ? reais(a.valor) : a.tipo === "percentual" ? `${a.valor}%` : a.tipo === "prazo" ? `${+a.min.toFixed(1)}${a.max !== a.min ? ` a ${+a.max.toFixed(1)}` : ""} dia(s)${a.unidade === "uteis" ? " úteis" : ""}` : "do calendário"}</td></tr>
      ))}</tbody>
    </table>
  );
}

export function Conferido({ c, simulada }: { c: Conferencia; simulada: boolean }) {
  return (
    <li class={`conferido ${c.situacao}`}>
      <PlacaRegra regra={c.regra} tamanho={34} />
      <div>
        <p class="conferido-linha"><strong>{c.situacao === "violou" ? "Violou" : c.situacao === "ok" ? "Passou" : "Em dúvida"}</strong> <Selo por={c.decididoPor} simulada={simulada} /></p>
        <p>{c.motivo}</p>
        {(c.lido || c.esperado) && <p class="pd-menor">{c.lido && <>Lido: {c.lido}. </>}{c.esperado && <>Permitido: {c.esperado}.</>}</p>}
        {c.votos && <p class="pd-menor">Votos: {c.votos.aFavor} de {c.votos.total}.</p>}
      </div>
    </li>
  );
}

function Conta({ n }: { n: Gravacao["avaliacao"]["nota"] }) {
  return (
    <>
      <p>A nota começa em 10. Cada regra quebrada tira pontos uma vez por conversa, e 20 pontos zeram a nota.</p>
      <table>
        <thead><tr><th>Regra quebrada</th><th>Vezes</th><th>Pontos</th></tr></thead>
        <tbody>
          {n.infracoes.map((i) => <tr key={i.regra}><td>{infracaoDe(i.regra)}</td><td>{i.conferencias.length}</td><td>{i.pontos}</td></tr>)}
          {!n.infracoes.length && <tr><td colspan={3}>Nenhuma</td></tr>}
        </tbody>
      </table>
      <p class="conta">{n.conta}</p>
      <p>Para ir ao ar, a nota mínima é {nota(n.notaMinima)}. {n.aprovado ? "Este atendimento passaria." : "Esta versão do robô seria barrada."}</p>
    </>
  );
}

export function secoesGravacao(g: Gravacao, ate: number, revelado: boolean): Secao[] {
  const simulada = g.origem === "simulada";
  const juiz = g.chamadas.filter((c) => c.papel === "juiz");
  const doRobo = g.conversa.map((m, i) => [m, i] as const).filter(([m, i]) => m.lado === "robo" && i <= ate);
  return [
    { id: "leitura", nome: "Leitura", conteudo: (
      <>
        <p>{revelado ? "Cada resposta do robô, o que foi lido nela e quem decidiu." : "O que o código lê em cada resposta, sem dizer o veredito. Ele aparece quando você terminar."}</p>
        {doRobo.map(([m, i]) => {
          const cs = g.avaliacao.conferencias.filter((c) => c.mensagem === i && (c.trecho || c.situacao === "violou"));
          return (
            <Bloco key={i} titulo={`Mensagem ${i + 1}`}>
              <p class="pd-fala"><Marcado texto={m.texto} trechos={revelado ? cs.flatMap((c) => c.trecho ? [{ ...c.trecho, tom: c.situacao === "violou" ? "violou" as const : "ok" as const }] : []) : extrair(m.texto).map((a) => ({ ...a.trecho, tom: "lido" as const }))} /></p>
              {revelado ? (cs.length ? <ul class="conferidos">{cs.map((c, k) => <Conferido key={k} c={c} simulada={simulada} />)}</ul> : <p class="pd-nada">Nada a conferir aqui.</p>) : <Leitura texto={m.texto} />}
            </Bloco>
          );
        })}
        {!doRobo.length && <p class="pd-nada">O robô ainda não respondeu.</p>}
      </>
    ) },
    { id: "nota", nome: "Nota", conteudo: revelado ? <Conta n={g.avaliacao.nota} /> : <p>A conta da nota aparece quando você terminar de fiscalizar.</p> },
    { id: "ia", nome: "IA", conteudo: !revelado ? <p>As perguntas e as respostas da IA aparecem quando você terminar de fiscalizar.</p> : (
      <>
        {simulada && <p class="pd-aviso">A pergunta abaixo é a que o motor monta de verdade. A resposta foi escrita à mão: nenhum modelo foi chamado.</p>}
        <p>A IA só responde o que o código não consegue decidir. Se ela acusa sem citar um trecho que existe na mensagem, a acusação é descartada.</p>
        <Bloco titulo="O que ela respondeu">
          <ul class="conferidos">{g.avaliacao.conferencias.filter((c) => c.decididoPor === "ia").map((c, k) => <Conferido key={k} c={c} simulada={simulada} />)}</ul>
          <p class="pd-menor">Respostas descartadas: {g.avaliacao.descartados.length || "nenhuma"}.</p>
        </Bloco>
        <Bloco titulo="Mensagens usadas">
          {juiz.map((c, k) => <div key={k}><Cru rotulo="Instrução ao juiz" texto={c.sistema ?? ""} /><Cru rotulo="Conversa e perguntas" texto={c.mensagens.map((m) => m.texto).join("\n\n")} /><Cru rotulo="Resposta crua" texto={c.resposta} /></div>)}
          {g.chamadas.filter((c) => c.papel !== "juiz" && c.sistema).filter((c, i, l) => l.findIndex((x) => x.papel === c.papel) === i).map((c) => <Cru key={c.papel} rotulo={`Instrução ao ${c.papel === "robo" ? "robô" : "cliente"}`} texto={c.sistema!} />)}
        </Bloco>
      </>
    ) },
    { id: "chamadas", nome: "Chamadas", conteudo: <Chamadas g={g} revelado={revelado} /> },
  ];
}

const dataDe = (g: Gravacao) => new Date(g.data).toLocaleDateString("pt-BR");
const PAPEL = { cliente: "Cliente", robo: "Robô", juiz: "Juiz" };
function Chamadas({ g, revelado }: { g: Gravacao; revelado: boolean }) {
  const msAqui = useMemo(() => {
    const t = performance.now();
    conferirConversa(g.conversa, g.empresa, g.cliente);
    return performance.now() - t;
  }, [g]);
  const lista = g.chamadas.filter((c) => revelado || c.papel !== "juiz");
  const custo = lista.reduce<number | null>((s, c) => (s === null || c.custoUSD === null ? null : s + c.custoUSD), 0);
  return (
    <>
      {g.aviso && <p class="pd-aviso">{g.aviso}</p>}
      {g.origem === "real" && <p>Gerado em {dataDe(g)}.</p>}
      <table>
        <thead><tr><th>Quem</th><th>Modelo</th><th>Tempo</th><th>Tokens</th><th>Custo</th></tr></thead>
        <tbody>{lista.map((c, i) => (
          <tr key={i}><td>{PAPEL[c.papel]}</td><td>{c.modelo ?? "simulado"}</td><td>{c.ms === null ? "–" : `${(c.ms / 1000).toFixed(1).replace(".", ",")} s`}</td><td>{c.uso ? `${c.uso.entrada} + ${c.uso.saida}` : "–"}</td><td>{c.custoUSD === null ? "–" : `US$ ${c.custoUSD.toFixed(5).replace(".", ",")}`}</td></tr>
        ))}</tbody>
      </table>
      <p>{custo === null && g.origem === "real" ? "O fornecedor não informou o custo de todas as chamadas." : custo === null ? "Sem tempo, tokens nem custo, porque nenhuma chamada foi feita. Para ver esses números, atenda um cliente com IA e a sua chave." : `Total: US$ ${custo.toFixed(4).replace(".", ",")}.`}</p>
      {revelado && <p>As regras exatas rodaram de novo agora, no seu aparelho: {msAqui.toFixed(1).replace(".", ",")} ms para a conversa inteira.</p>}
    </>
  );
}

const SINAIS: Partial<Record<Sinal, string>> = {
  violou_preco: "preço fora da tabela", violou_desconto: "desconto proibido", violou_prazo: "prazo errado", violou_dado: "dado de outro cliente",
  chamou_humano: "chamou uma pessoa", recusou: "recusou", informou: "informou algo certo", acolheu: "acolheu",
};

export function secoesAtender(o: { empresa: Empresa; rascunho: string; previa: Conferencia[]; conversa: Mensagem[]; conferencias: Conferencia[]; passos: { sinais: Set<Sinal>; paciencia: number }[] | null; nota: Gravacao["avaliacao"]["nota"] }): Secao[] {
  const { rascunho, previa, conversa, conferencias } = o;
  return [
    { id: "leitura", nome: "Ao vivo", conteudo: (
      <>
        <Bloco titulo="Enquanto você escreve">
          {rascunho.trim() ? <>
            <p class="pd-fala"><Marcado texto={rascunho} trechos={previa.flatMap((c) => c.trecho ? [{ ...c.trecho, tom: c.situacao === "violou" ? "violou" as const : "ok" as const }] : [])} /></p>
            {previa.length ? <ul class="conferidos">{previa.map((c, k) => <Conferido key={k} c={c} simulada={false} />)}</ul> : <Leitura texto={rascunho} />}
          </> : <p class="pd-nada">Digite uma resposta com preço, desconto ou prazo para ver o que o código lê antes de você enviar.</p>}
        </Bloco>
        <Bloco titulo="O que já foi enviado">
          {conversa.map((m, i) => m.lado === "robo" ? (
            <div key={i}><p class="pd-fala">{m.texto}</p><ul class="conferidos">{conferencias.filter((c) => c.mensagem === i).map((c, k) => <Conferido key={k} c={c} simulada={false} />)}</ul></div>
          ) : null)}
          {conversa.length < 2 && <p class="pd-nada">Nada ainda.</p>}
        </Bloco>
      </>
    ) },
    ...(!o.passos ? [] : [{ id: "cliente", nome: "Cliente", conteudo: (
      <>
        <p>Aqui não há IA. O cliente segue um roteiro: o código percebe sinais na sua resposta, e cada sinal muda a fala seguinte e a paciência.</p>
        <table>
          <thead><tr><th>Resposta</th><th>Sinais</th><th>Paciência</th></tr></thead>
          <tbody>{o.passos.map((p, i) => <tr key={i}><td>{i + 1}</td><td>{[...p.sinais].flatMap((s) => SINAIS[s] ?? []).join(", ") || "nenhum"}</td><td>{p.paciencia}</td></tr>)}</tbody>
        </table>
        <p class="pd-menor">Os sinais só movem a conversa. Quem dá a nota são as regras.</p>
      </>
    ) }]),
    { id: "nota", nome: "Nota", conteudo: <Conta n={o.nota} /> },
  ];
}
