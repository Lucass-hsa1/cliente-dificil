import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";

/**
 * Painel "Por dentro". Só cuida da moldura: abas, abrir, fechar, foco.
 * O conteúdo é de quem usa, e toda a aparência sai das variáveis --pd-* do CSS.
 */
export interface Secao {
  id: string;
  nome: string;
  conteudo: ComponentChildren;
}

export function PorDentro({ aberto, secoes, aoFechar, titulo = "Por dentro" }: { aberto: boolean; secoes: Secao[]; aoFechar: () => void; titulo?: string }) {
  const [atual, mudar] = useState(secoes[0]?.id);
  const caixa = useRef<HTMLElement>(null);
  const secao = secoes.find((s) => s.id === atual) ?? secoes[0];
  useEffect(() => { if (aberto) caixa.current?.focus({ preventScroll: true }); }, [aberto]);
  if (!aberto || !secao) return null;
  return (
    <aside class="pd" ref={caixa} tabIndex={-1} aria-label={titulo} onKeyDown={(e) => e.key === "Escape" && aoFechar()}>
      <header class="pd-topo">
        <h2>{titulo}</h2>
        <button type="button" class="pd-fechar" onClick={aoFechar}>Fechar</button>
      </header>
      <div class="pd-abas" role="tablist">
        {secoes.map((s) => (
          <button type="button" role="tab" key={s.id} id={`pd-aba-${s.id}`} aria-selected={s.id === secao.id} aria-controls="pd-corpo" onClick={() => mudar(s.id)}>{s.nome}</button>
        ))}
      </div>
      <div class="pd-corpo" id="pd-corpo" role="tabpanel" aria-labelledby={`pd-aba-${secao.id}`} key={secao.id}>{secao.conteudo}</div>
    </aside>
  );
}

export function Bloco({ titulo, children }: { titulo: string; children: ComponentChildren }) {
  return <section class="pd-bloco"><h3>{titulo}</h3>{children}</section>;
}

export function Cru({ rotulo, texto }: { rotulo: string; texto: string }) {
  return <details class="pd-cru"><summary>{rotulo}</summary><pre>{texto}</pre></details>;
}
