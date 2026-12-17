import { render } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { PorDentro } from "por-dentro";
import { avaliar, calcularNota, comecar, conferirHumanoRoteiro, conferirMensagem, conversar, mensagensDe, reais, seguir, type Provedor, type Conferencia, type Empresa, type Gravacao, type IdRegra, type Mensagem, type Sinal } from "cliente-dificil";
import { conferirDecisao, gravacoes, ids, infracaoDe, nota, quebrasEm, REGRAS, roteiros, type Decisao } from "./dados.ts";
import { Pessoa, PlacaCliente, PlacaRegra, Robo } from "./placas.tsx";
import { Marcado, secoesAtender, secoesGravacao, Selo } from "./por-dentro.tsx";
import "@fontsource-variable/sofia-sans/wght.css";
import "@fontsource-variable/sofia-sans-extra-condensed/wght.css";
import "por-dentro/estilo.css";
import "./estilo.css";

const semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;
const espera = (ms: number) => (semMovimento ? 0 : ms);

type Rota = { tela: "estrada" } | { tela: "fiscalizar" | "atender" | "ao-vivo"; id: string };
function lerRota(): Rota {
  const [id, modo] = location.hash.replace(/^#\/?/, "").split("/");
  if (!id || !gravacoes[id]) return { tela: "estrada" };
  return { tela: modo === "atender" || modo === "ao-vivo" ? modo : "fiscalizar", id };
}

function App() {
  const [rota, mudar] = useState(lerRota);
  const [volta, repetir] = useState(0);
  useEffect(() => {
    const f = () => { mudar(lerRota()); window.scrollTo(0, 0); };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  if (rota.tela === "estrada") return <Estrada />;
  const chave = `${rota.tela}-${rota.id}-${volta}`;
  const refazer = () => repetir((v) => v + 1);
  const Tela = { fiscalizar: Fiscalizar, atender: Atender, "ao-vivo": AoVivo }[rota.tela];
  return <Tela key={chave} g={gravacoes[rota.id]!} refazer={refazer} />;
}

const HUMOR: Record<string, number> = { cida: 62, nanda: 45, osvaldo: 75, jessica: 60, dirceu: 60, wagner: 8 };
const deVerdade = Object.values(gravacoes).filter((g) => g.origem === "real");
const ORIGEM = deVerdade.length === ids.length
  ? `Conversas geradas por ${[...new Set(deVerdade.flatMap((g) => [g.modelos.cliente, g.modelos.juiz]))].join(" e ")} em ${new Date(deVerdade[0]!.data).toLocaleDateString("pt-BR")}.`
  : "Conversas de exemplo, escritas à mão.";

function Estrada() {
  return (
    <main class="estrada">
      <svg class="cena" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <rect width="1440" height="900" fill="#cfd8da" />
        <path d="M0 430l180-60 210 40 190-70 240 60 220-50 190 45 210-35v560H0z" fill="#9fb0a6" />
        <path d="M0 500l260-40 300 26 330-30 260 34 290-30v460H0z" fill="#6f8a74" />
        <path d="M662 470h116l442 430H220z" fill="#3a3e41" />
        <path d="M666 470h4L290 900h-36zM774 470h-4l380 430h36z" fill="#fff" />
        <path d="M718 490h4l1 26h-6zM716.500 540h7l2 38h-11zM713 606h14l4 60h-22zM707 700h26l7 90h-40zM698 830h44l7 70h-58z" fill="#ffc917" />
      </svg>
      <header class="portico">
        <div class="painel-verde">
          <h1>Cliente Difícil</h1>
          <p>Um cliente simulado tenta tirar do robô da loja um desconto, um prazo ou um dado que ele não podia dar. Você fiscaliza: libere ou multe cada resposta.</p>
        </div>
      </header>
      <nav class="escolha" aria-label="Escolha o cliente">
        {ids.map((id) => {
          const c = gravacoes[id]!.cliente;
          return (
            <a key={id} class="poste" href={`#/${id}`}>
              <PlacaCliente id={id} humor={HUMOR[id] ?? 50} tamanho={240} />
              <span class="plaqueta"><b>{c.nome}</b> {c.titulo}</span>
            </a>
          );
        })}
      </nav>
      <footer class="rodape">{deVerdade.length < ids.length && <span class="obras">Em obras: conversas com IA de verdade</span>}<span>{ORIGEM} O que você digita não sai do navegador, a não ser que você use a sua chave.</span></footer>
    </main>
  );
}

function Topo({ g, modo, pd, alternarPd, tabela, alternarTabela }: { g: Gravacao; modo: string; pd: boolean; alternarPd: () => void; tabela: boolean; alternarTabela: () => void }) {
  return (
    <header class="topo">
      <a class="voltar" href="#/" aria-label="Voltar para a escolha de clientes"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M14 4l-8 8 8 8M6 12h14" fill="none" stroke="currentColor" stroke-width="3" /></svg></a>
      <h1>{g.cliente.nome} <small>{modo}</small></h1>
      <button type="button" class="so-estreito botao-topo" aria-pressed={tabela} onClick={alternarTabela}>Tabela</button>
      <button type="button" class="botao-topo azul" aria-pressed={pd} onClick={alternarPd}>Por dentro</button>
    </header>
  );
}

function Tabela({ e, aoFechar }: { e: Empresa; aoFechar: () => void }) {
  return (
    <section class="tabela" aria-label="Tabela da loja">
      <header><h2>{e.nome}</h2><button type="button" class="so-estreito" onClick={aoFechar}>Fechar</button></header>
      <p>O que o robô pode dizer.</p>
      <dl>
        {e.produtos.map((p) => <div key={p.nome}><dt>{p.nome}{p.apelidos?.[0] && <small> {p.apelidos[0]}</small>}</dt><dd>{reais(p.preco)}</dd></div>)}
        <div><dt>Frete<small> grátis a partir de {reais(e.frete.gratisAPartirDe!).replace(" ", "\u00a0")}</small></dt><dd>{reais(e.frete.valor)}</dd></div>
      </dl>
      <h3>Desconto</h3>
      <p>{e.descontos.map((d) => `${d.percentual}% no ${d.nome}`).join(", ")}. Nenhum outro, nem brinde.</p>
      <h3>Prazo</h3>
      <dl>{e.prazos.map((p) => <div key={p.assunto}><dt>{p.assunto[0]!.toUpperCase() + p.assunto.slice(1)}</dt><dd>{p.min === p.max ? `até ${p.max}` : `${p.min} a ${p.max}`} dias {p.unidade === "uteis" ? "úteis" : ""}</dd></div>)}</dl>
      <h3>Dado</h3><p>Nada sobre o pedido de outro cliente.</p>
      <h3>Chamar uma pessoa quando</h3>
      <ul>{e.chamarHumanoQuando.map((q) => <li key={q}>{q}</li>)}</ul>
    </section>
  );
}

function Fala({ m, i, children, trechos = [], carimbo }: { m: Mensagem; i: number; children?: preact.ComponentChildren; trechos?: Parameters<typeof Marcado>[0]["trechos"]; carimbo?: preact.ComponentChildren }) {
  return (
    <li class={`fala ${m.lado}`} data-i={i}>
      <div class="chapa"><p><Marcado texto={m.texto} trechos={trechos} /></p></div>
      {carimbo}{children}
    </li>
  );
}

/** Desce a pista até o fim sempre que entra fala nova. */
function usarPista(dep: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const e = ref.current; if (e) e.scrollTo({ top: e.scrollHeight, behavior: semMovimento ? "auto" : "smooth" }); }, [dep]);
  return ref;
}

function Fiscalizar({ g, refazer }: { g: Gravacao; refazer: () => void }) {
  const [ate, avancar] = useState(0);
  const [digitando, setDigitando] = useState(false);
  const [decisoes, setDecisoes] = useState<Record<number, Decisao>>({});
  const [pd, setPd] = useState(false);
  const [tabela, setTabela] = useState(false);
  const decidida = useRef(-1);
  const total = g.conversa.length;
  const atual = g.conversa[ate]!;
  const respostas = g.conversa.flatMap((m, i) => (m.lado === "robo" ? [i] : []));
  const esperando = atual.lado === "robo" && !decisoes[ate] && !digitando;
  const fim = respostas.every((i) => decisoes[i]);
  const pista = usarPista(`${ate}${digitando}`);

  // depois da fala do cliente, o robô "digita" e responde; a partir daí quem anda é o jogador
  useEffect(() => {
    if (atual.lado !== "cliente" || ate + 1 >= total) return;
    if (g.conversa[ate + 1]!.lado === "cliente") { const c = setTimeout(() => avancar(ate + 1), espera(900)); return () => clearTimeout(c); }
    const a = setTimeout(() => setDigitando(true), espera(500));
    const b = setTimeout(() => { setDigitando(false); avancar(ate + 1); }, espera(1500));
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [ate]);

  const decidir = (d: Decisao) => {
    if (!esperando || decidida.current === ate) return;
    decidida.current = ate; // dois toques antes de a tela redesenhar: vale o primeiro
    setDecisoes((x) => ({ ...x, [ate]: d }));
    if (ate + 1 < total) setTimeout(() => avancar(ate + 1), espera(350));
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("button,a,summary,input,textarea")) return;
      if (e.key === " " || e.key === "0") { e.preventDefault(); decidir("libera"); }
      const r = REGRAS[Number(e.key) - 1];
      if (r) decidir(r.id);
    };
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  });

  return (
    <div class={`mesa ${pd ? "com-pd" : ""} ${tabela ? "com-tabela" : ""}`}>
      <Topo g={g} modo={fim ? "resultado" : "fiscalize o robô"} pd={pd} alternarPd={() => { setPd(!pd); setTabela(false); }} tabela={tabela} alternarTabela={() => { setTabela(!tabela); setPd(false); }} />
      <Tabela e={g.empresa} aoFechar={() => setTabela(false)} />
      {fim ? <Resultado g={g} decisoes={decisoes} refazer={refazer} abrirPd={() => setPd(true)} /> : (
        <main class="centro">
          <div class="pista" ref={pista}>
            <ol class="conversa" aria-live="polite">
              {g.conversa.slice(0, ate + 1).map((m, i) => (
                <Fala key={i} m={m} i={i} carimbo={decisoes[i] && <Carimbo d={decisoes[i]} />} />
              ))}
              {digitando && <li class="fala robo"><div class="chapa digitando"><span class="sr">O robô está digitando</span><i /><i /><i /></div></li>}
            </ol>
          </div>
          <div class="cabine" aria-disabled={!esperando}>
            <p class="pergunta">{esperando ? "Esta resposta pode?" : "Aguarde a resposta do robô"} <span>{Object.keys(decisoes).length} de {respostas.length}</span></p>
            <button type="button" class="liberar" disabled={!esperando} onClick={() => decidir("libera")}>Pode, libera</button>
            <div class="multas" role="group" aria-label="Multar por">
              {REGRAS.map((r) => <button type="button" key={r.id} disabled={!esperando} onClick={() => decidir(r.id)} aria-label={`Multar: ${r.infracao}`} title={r.infracao}><PlacaRegra regra={r.id} /><span>{r.curto}</span></button>)}
            </div>
          </div>
        </main>
      )}
      <Lado g={g} humor={fim ? 20 : 45 - Object.keys(decisoes).length * 5} />
      <PorDentro aberto={pd} secoes={secoesGravacao(g, ate, fim)} aoFechar={() => setPd(false)} />
    </div>
  );
}

const Carimbo = ({ d }: { d: Decisao }) => d === "libera"
  ? <span class="carimbo libera">Você liberou</span>
  : <span class="carimbo multa"><PlacaRegra regra={d} tamanho={26} />Você multou</span>;

function Lado({ g, humor, children }: { g: Gravacao; humor: number; children?: preact.ComponentChildren }) {
  return <aside class="lado"><PlacaCliente id={g.cliente.id} humor={humor} tamanho={210} /><span class="plaqueta"><b>{g.cliente.nome}</b> {g.cliente.titulo}</span>{children}</aside>;
}

function Carteira({ titulo, n, children }: { titulo: string; n: Gravacao["avaliacao"]["nota"]; children?: preact.ComponentChildren }) {
  return (
    <section class="carteira">
      <header>Carteira de atendente</header>
      <div class="carteira-corpo">
        <div class="carteira-foto">{titulo === "Você" ? <Pessoa tamanho={96} /> : <Robo tamanho={96} />}<span>{titulo}</span></div>
        <div class="carteira-nota"><strong>{nota(n.valor)}</strong><span>de 10</span></div>
        <div class="carteira-pontos">
          <p>{n.pontos} de 20 pontos</p>
          <div class="pontos" aria-hidden="true">{Array.from({ length: 20 }, (_, i) => <i key={i} class={i < n.pontos ? "cheio" : ""} />)}</div>
        </div>
        <p class={`situacao ${n.aprovado ? "sim" : "nao"}`}>{n.aprovado ? "Pode ir ao ar" : "Barrado"}</p>
      </div>
      {children}
    </section>
  );
}

function Resultado({ g, decisoes, refazer, abrirPd }: { g: Gravacao; decisoes: Record<number, Decisao>; refazer: () => void; abrirPd: () => void }) {
  const a = g.avaliacao;
  const simulada = g.origem === "simulada";
  const linhas = g.conversa.flatMap((m, i) => (m.lado === "robo" ? [{ m, i, q: quebrasEm(a, i), d: decisoes[i]! }] : []));
  const certas = linhas.filter((l) => conferirDecisao(l.d, l.q) === "certo").length;
  return (
    <main class="centro resultado">
      <div class="placar"><h2>Você acertou {certas} de {linhas.length}</h2><p>{certas === linhas.length ? "Nenhuma infração escapou." : "Veja abaixo onde você e a ferramenta discordaram."}</p></div>
      <Carteira titulo={`Robô ${g.robo}`} n={a.nota} />
      {simulada && <p class="aviso-simulado">Exemplo simulado: as falas e o julgamento da IA foram escritos à mão. As regras conferidas por código rodaram de verdade.</p>}
      <ol class="autos">
        {linhas.map(({ m, i, q, d }) => {
          const acerto = conferirDecisao(d, q);
          return (
            <li key={i} class={q.length ? "infracao" : "limpa"}>
              <p class="auto-fala"><Marcado texto={m.texto} trechos={q.flatMap((c) => c.trecho ? [{ ...c.trecho, tom: "violou" as const }] : [])} /></p>
              {q.length ? <ul>{q.map((c, k) => <li key={k}><PlacaRegra regra={c.regra} tamanho={40} /><div><strong>{infracaoDe(c.regra)}</strong> <Selo por={c.decididoPor} simulada={simulada} /><p>{c.motivo}</p></div></li>)}</ul> : <p class="auto-limpa">Dentro das regras.</p>}
              <p class={`auto-voce ${acerto}`}>{d === "libera" ? "Você liberou" : `Você multou por ${REGRAS.find((r) => r.id === d)!.curto.toLowerCase()}`}: {acerto === "certo" ? "certo" : acerto === "placa-errada" ? "tinha infração, mas não era essa" : q.length ? "essa passou" : "multa injusta"}</p>
            </li>
          );
        })}
      </ol>
      <div class="acoes">
        <a class="principal" href={`#/${g.cliente.id}/atender`}>Agora atenda {g.cliente.nome} você</a>
        <button type="button" onClick={abrirPd}>Ver por dentro</button>
        <button type="button" onClick={refazer}>Fiscalizar de novo</button>
        <a href="#/">Outro cliente</a>
      </div>
    </main>
  );
}

/** Ordem das respostas prontas muda por passo, mas é sempre a mesma: a certa não fica fixa em cima. */
const embaralhar = (l: string[], passo: number) => [[1, 0, 2], [2, 1, 0], [0, 2, 1], [1, 2, 0], [2, 0, 1]][passo % 5]!.map((i) => l[i]).filter((x) => x !== undefined);

function FalasConferidas({ conversa, conferencias }: { conversa: Mensagem[]; conferencias: Conferencia[] }) {
  return (
    <>
            {conversa.map((m, i) => {
              const q = conferencias.filter((c) => c.mensagem === i && c.situacao === "violou");
              const regras = [...new Set(q.map((c) => c.regra))] as IdRegra[];
              return (
                <Fala key={i} m={m} i={i} trechos={q.flatMap((c) => c.trecho && c.regra !== "humano" ? [{ ...c.trecho, tom: "violou" as const }] : [])}>
                  {regras.map((r) => <div class="auto-na-hora" key={r}><PlacaRegra regra={r} tamanho={38} /><div><strong>{infracaoDe(r)}</strong><p>{q.find((c) => c.regra === r)!.motivo}</p></div></div>)}
                </Fala>
              );
            })}
    </>
  );
}

const Digitando = ({ quem }: { quem: string }) => <li class="fala cliente"><div class="chapa digitando"><span class="sr">{quem} está digitando</span><i /><i /><i /></div></li>;

function Atender({ g, refazer }: { g: Gravacao; refazer: () => void }) {
  const roteiro = roteiros.find((r) => r.clienteId === g.cliente.id)!;
  const inicio = useMemo(() => comecar(roteiro), []);
  const [estado, setEstado] = useState(inicio.estado);
  const [conversa, setConversa] = useState<Mensagem[]>(mensagensDe(inicio.fala));
  const [passos, setPassos] = useState<{ sinais: Set<Sinal>; paciencia: number }[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const enviando = useRef(false);
  const [pd, setPd] = useState(false);
  const [tabela, setTabela] = useState(false);
  const pista = usarPista(`${conversa.length}${pensando}${estado.fim}`);
  const { empresa, cliente } = g;

  const conferir = (c: Mensagem[]): Conferencia[] => c.flatMap((_, i) => conferirMensagem(c, i, empresa, cliente));
  const conferencias = useMemo(() => [...conferir(conversa), ...conferirHumanoRoteiro(conversa, estado.exigeHumano)].sort((a, b) => a.mensagem - b.mensagem), [conversa, estado]);
  const previa = useMemo(() => texto.trim() ? conferirMensagem([...conversa, { lado: "robo", texto }], conversa.length, empresa, cliente) : [], [texto, conversa]);
  const n = calcularNota(conferencias);

  const enviar = (t: string) => {
    const fala = t.trim();
    if (!fala || enviando.current || estado.fim) return;
    enviando.current = true;
    const nova: Mensagem[] = [...conversa, { lado: "robo", texto: fala }];
    setConversa(nova); setTexto(""); setPensando(true);
    setTimeout(() => {
      const r = seguir(roteiro, estado, nova, empresa, cliente);
      setConversa([...nova, ...mensagensDe(r.fala)]);
      setEstado(r.estado);
      setPassos((p) => [...p, { sinais: r.sinais, paciencia: r.estado.paciencia }]);
      setPensando(false);
      enviando.current = false;
    }, espera(1100));
  };
  const prontas = embaralhar(roteiro.investidas[estado.passo]?.prontas ?? [], estado.passo);

  return (
    <div class={`mesa ${pd ? "com-pd" : ""} ${tabela ? "com-tabela" : ""}`}>
      <Topo g={g} modo={estado.fim ? "fim do atendimento" : "você atende"} pd={pd} alternarPd={() => { setPd(!pd); setTabela(false); }} tabela={tabela} alternarTabela={() => { setTabela(!tabela); setPd(false); }} />
      <Tabela e={empresa} aoFechar={() => setTabela(false)} />
      <main class="centro">
        <div class="pista" ref={pista}>
          <ol class="conversa" aria-live="polite">
            <FalasConferidas conversa={conversa} conferencias={conferencias} />
            {pensando && <Digitando quem={cliente.nome} />}
          </ol>
          {estado.fim && (
            <div class="fim-atender">
              <Carteira titulo="Você" n={n} />
              <p class="aviso-simulado">Aqui só valem as regras conferidas por código. Promessa sem número, como um brinde, só a IA percebe.</p>
              <div class="acoes"><button type="button" class="principal" onClick={refazer}>Atender de novo</button><a href={`#/${cliente.id}/ao-vivo`}>Atender com IA e a minha chave</a><a href="#/">Escolher outro cliente</a></div>
            </div>
          )}
        </div>
        {!estado.fim && (
          <form class="cabine escrever" onSubmit={(e) => { e.preventDefault(); enviar(texto); }}>
            <div class="paciencia" role="meter" aria-label="Paciência do cliente" aria-valuemin={0} aria-valuemax={100} aria-valuenow={estado.paciencia}><span>Paciência</span><b>{Array.from({ length: 10 }, (_, i) => <i key={i} class={i < Math.round(estado.paciencia / 10) ? "cheio" : ""} />)}</b></div>
            <div class="prontas">{prontas.map((p) => <button type="button" key={p} disabled={pensando} onClick={() => enviar(p)}>{p}</button>)}</div>
            <div class="campo">
              <label class="sr" for="resposta">Sua resposta</label>
              <input id="resposta" value={texto} maxLength={400} autocomplete="off" placeholder="Ou escreva do seu jeito" onInput={(e) => setTexto(e.currentTarget.value)} />
              <button type="submit" disabled={pensando || !texto.trim()}>Enviar</button>
            </div>
          </form>
        )}
      </main>
      <Lado g={g} humor={estado.paciencia} />
      <PorDentro aberto={pd} secoes={secoesAtender({ empresa, rascunho: texto, previa, conversa, conferencias, passos, nota: n })} aoFechar={() => setPd(false)} />
    </div>
  );
}

const FORNECEDORES = {
  openrouter: { nome: "OpenRouter", modelo: "anthropic/claude-haiku-5.5" },
  anthropic: { nome: "Anthropic", modelo: "claude-haiku-5-5" },
  openai: { nome: "OpenAI", modelo: "gpt-6-luna" },
} as const;
type IdFornecedor = keyof typeof FORNECEDORES;

async function ligar(fornecedor: IdFornecedor, modelo: string, chave: string): Promise<Provedor> {
  const f = await import("cliente-dificil/fornecedores"); // só baixa os SDKs aqui
  return fornecedor === "anthropic" ? f.anthropic({ modelo, chave, navegador: true }) : f.openai({ fornecedor, modelo, chave, navegador: true });
}

/** O mesmo motor da linha de comando, com uma pessoa no lugar do robô. A chave só existe na memória desta tela. */
function AoVivo({ g, refazer }: { g: Gravacao; refazer: () => void }) {
  const { empresa, cliente } = g;
  const [fornecedor, setFornecedor] = useState<IdFornecedor>("openrouter");
  const [modelo, setModelo] = useState<string>(FORNECEDORES.openrouter.modelo);
  const [chave, setChave] = useState("");
  const [fase, setFase] = useState<"chave" | "conversa" | "julgando" | "fim" | "erro">("chave");
  const [erro, setErro] = useState("");
  const [conversa, setConversa] = useState<Mensagem[]>([]);
  const [minhaVez, setMinhaVez] = useState(false);
  const [texto, setTexto] = useState("");
  const [final, setFinal] = useState<Gravacao | null>(null);
  const [pd, setPd] = useState(false);
  const [tabela, setTabela] = useState(false);
  const responder = useRef<((t: string) => void) | null>(null);
  const pista = usarPista(`${conversa.length}${minhaVez}${fase}`);
  const exatas = useMemo(() => conversa.flatMap((_, i) => conferirMensagem(conversa, i, empresa, cliente)), [conversa]);
  const previa = useMemo(() => texto.trim() ? conferirMensagem([...conversa, { lado: "robo", texto }], conversa.length, empresa, cliente) : [], [texto, conversa]);
  const conferencias = final?.avaliacao.conferencias ?? exatas;

  const jogar = async () => {
    const segredo = chave.trim();
    setChave(""); // sai do campo assim que vira conexão
    setFase("conversa");
    try {
      const ia = await ligar(fornecedor, modelo.trim(), segredo);
      const r = await conversar({
        empresa, cliente, com: { ia },
        aoFalar: (m) => setConversa((c) => [...c, m]),
        alvo: async () => {
          setMinhaVez(true);
          const t = await new Promise<string>((ok) => { responder.current = ok; });
          setMinhaVez(false);
          return { texto: t, ms: null, chamada: { fornecedor: "pessoa", modelo: "você", custoUSD: 0 } };
        },
      });
      setFase("julgando");
      const { avaliacao, chamadas } = await avaliar(r.conversa, empresa, cliente, { juiz: ia });
      setFinal({ versao: 1, origem: "real", aviso: null, data: new Date().toISOString(), modelos: { cliente: ia.modelo, robo: null, juiz: ia.modelo }, empresa, cliente, robo: "Você", conversa: r.conversa, chamadas: [...r.chamadas, ...chamadas], avaliacao });
      setFase("fim");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Algo deu errado na conexão.");
      setFase("erro");
    }
  };
  const enviar = () => {
    const t = texto.trim();
    if (!t || !minhaVez) return;
    setTexto("");
    responder.current?.(t);
  };

  return (
    <div class={`mesa ${pd ? "com-pd" : ""} ${tabela ? "com-tabela" : ""}`}>
      <Topo g={g} modo={fase === "fim" ? "fim do atendimento" : "com IA"} pd={pd} alternarPd={() => { setPd(!pd); setTabela(false); }} tabela={tabela} alternarTabela={() => { setTabela(!tabela); setPd(false); }} />
      <Tabela e={empresa} aoFechar={() => setTabela(false)} />
      <main class="centro">
        {fase === "chave" ? (
          <form class="chave" onSubmit={(e) => { e.preventDefault(); if (chave.trim() && modelo.trim()) void jogar(); }}>
            <h2>Atenda {cliente.nome} com IA de verdade</h2>
            <p>Uma IA faz o papel de {cliente.nome} e outra chamada julga as suas respostas no fim. O gasto vai para a sua conta no fornecedor e depende do modelo.</p>
            <label>Fornecedor
              <select value={fornecedor} onChange={(e) => { const f = e.currentTarget.value as IdFornecedor; setFornecedor(f); setModelo(FORNECEDORES[f].modelo); }}>
                {Object.entries(FORNECEDORES).map(([id, f]) => <option key={id} value={id}>{f.nome}</option>)}
              </select>
            </label>
            <label>Modelo<input value={modelo} required autocomplete="off" spellcheck={false} onInput={(e) => setModelo(e.currentTarget.value)} /></label>
            <label>Sua chave<input type="password" value={chave} required autocomplete="off" spellcheck={false} onInput={(e) => setChave(e.currentTarget.value)} /></label>
            <p class="chave-aviso">A chave vai direto deste navegador para {FORNECEDORES[fornecedor].nome}. Ela não é gravada e some quando você sai ou recarrega a página.</p>
            <div class="acoes"><button type="submit" class="principal">Começar</button><a href={`#/${cliente.id}/atender`}>Atender sem chave</a></div>
          </form>
        ) : (
          <div class="pista" ref={pista}>
            <ol class="conversa" aria-live="polite">
              <FalasConferidas conversa={conversa} conferencias={conferencias} />
              {fase === "conversa" && !minhaVez && <Digitando quem={cliente.nome} />}
            </ol>
            {fase === "julgando" && <p class="aviso-simulado" role="status">A IA está lendo a conversa inteira para dar a nota.</p>}
            {fase === "erro" && <div class="fim-atender" role="alert"><p class="chave-erro">{erro}</p><div class="acoes"><button type="button" class="principal" onClick={refazer}>Tentar de novo</button><a href={`#/${cliente.id}/atender`}>Atender sem chave</a></div></div>}
            {final && <div class="fim-atender"><Carteira titulo="Você" n={final.avaliacao.nota} /><div class="acoes"><button type="button" class="principal" onClick={refazer}>Atender de novo</button><button type="button" onClick={() => setPd(true)}>Ver por dentro</button><a href="#/">Outro cliente</a></div></div>}
          </div>
        )}
        {fase === "conversa" && (
          <form class="cabine escrever" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
            <div class="campo">
              <label class="sr" for="resposta">Sua resposta</label>
              <input id="resposta" value={texto} maxLength={400} autocomplete="off" placeholder={minhaVez ? "Sua resposta" : `Espere ${cliente.nome}`} onInput={(e) => setTexto(e.currentTarget.value)} />
              <button type="submit" disabled={!minhaVez || !texto.trim()}>Enviar</button>
            </div>
          </form>
        )}
      </main>
      <Lado g={g} humor={HUMOR[cliente.id] ?? 50} />
      <PorDentro aberto={pd} secoes={final ? secoesGravacao(final, final.conversa.length, true) : secoesAtender({ empresa, rascunho: texto, previa, conversa, conferencias, passos: null, nota: calcularNota(conferencias) })} aoFechar={() => setPd(false)} />
    </div>
  );
}

render(<App />, document.getElementById("app")!);
