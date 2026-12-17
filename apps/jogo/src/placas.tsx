import type { IdRegra } from "cliente-dificil";

const PRETO = "#141414";

/** Regulamentação: tarja = proibido; sem tarja = obrigatório (chamar uma pessoa é obrigação). */
export function PlacaRegra({ regra, tamanho = 56 }: { regra: IdRegra; tamanho?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={tamanho} height={tamanho} aria-hidden="true" class="placa-regra">
      <circle cx="32" cy="32" r="31" fill="#fff" />
      <circle cx="32" cy="32" r="26" fill="#fff" stroke="#c8102e" stroke-width="7" />
      {regra !== "humano" && <path d="M14 14l36 36" stroke="#c8102e" stroke-width="6" />}
      <g fill={PRETO} stroke="none">
        {regra === "preco" && <text x="32" y="41" text-anchor="middle" class="placa-letra contorno" font-size="29">R$</text>}
        {regra === "desconto" && <text x="32" y="43" text-anchor="middle" class="placa-letra contorno" font-size="36">%</text>}
        {regra === "prazo" && <g fill="none" stroke={PRETO} stroke-width="4" stroke-linecap="round"><circle cx="32" cy="32" r="12.500" /><path d="M32 24v8l6 4" /></g>}
        {regra === "dado" && <g><rect x="18" y="22" width="28" height="20" rx="2" /><circle cx="26" cy="30" r="3.4" fill="#fff" /><path d="M20.500 38c.6-6 10.400-6 11 0z" fill="#fff" /><path d="M35 28h8M35 33h8M35 38h5" stroke="#fff" stroke-width="2" /></g>}
        {regra === "humano" && <g><circle cx="32" cy="22" r="6" /><path d="M20 47c0-12 4-17 12-17s12 5 12 17z" /></g>}
      </g>
    </svg>
  );
}

/** Advertência: o rosto muda com a paciência (0 = no limite, 100 = satisfeito). */
export function PlacaCliente({ id, humor = 40, tamanho = 160 }: { id: string; humor?: number; tamanho?: number }) {
  const h = Math.max(0, Math.min(100, humor)) / 100;
  const boca = 84 - (h - 0.5) * 18; // sobe no canto quando está feliz
  const s = (h - 0.5) * 16;
  const amarelo = "#ffc917";
  return (
    <svg viewBox="0 0 160 160" width={tamanho} height={tamanho} aria-hidden="true" class="placa-cliente">
      <rect x="25" y="25" width="110" height="110" rx="13" transform="rotate(45 80 80)" fill={amarelo} />
      <rect x="30.500" y="30.500" width="99" height="99" rx="9" transform="rotate(45 80 80)" fill="none" stroke={PRETO} stroke-width="4.500" />
      {id === "cida" ? (
        <g>
          <circle cx="80" cy="34" r="11" fill={PRETO} />
          <path d="M48 76c0-26 14-35 32-35s32 9 32 35c0 6-2 10-4 12 0-18-6-27-11-30-10 6-28 7-36 3-6 5-9 14-9 27-2-2-4-6-4-12z" fill={PRETO} />
          <path d="M55 74c0 24 10 36 25 36s25-12 25-36" fill="none" stroke={PRETO} stroke-width="5" />
          <g fill="none" stroke={PRETO} stroke-width="4"><circle cx="69" cy="76" r="8.500" /><circle cx="91" cy="76" r="8.500" /><path d="M77.500 75h5" /></g>
          <circle cx={69 + (h < 0.4 ? -2 : 1)} cy="76" r="3" fill={PRETO} /><circle cx={91 + (h < 0.4 ? -2 : 1)} cy="76" r="3" fill={PRETO} />
          <path d={`M70 ${97 - s / 3}q10 ${s} 20 0`} fill="none" stroke={PRETO} stroke-width="4.500" stroke-linecap="round" />
          <g transform="translate(6 21) scale(.86) rotate(12 112 108)"><path d="M90 108l9-12h29v24H99z" fill={PRETO} stroke={amarelo} stroke-width="3" /><circle cx="99" cy="108" r="2.400" fill={amarelo} /><text x="114" y="114" text-anchor="middle" class="placa-letra" font-size="17" fill={amarelo}>-R$</text></g>
        </g>
      ) : (
        <g>
          <path d="M52 64c0-18 10-26 28-26s28 8 28 26v22c0 16-12 26-28 26s-28-10-28-26z" fill={PRETO} />
          <path d="M44 70h8v16h-4c-4 0-6-4-6-8zM116 70h-8v16h4c4 0 6-4 6-8z" fill={PRETO} />
          <g stroke={amarelo} stroke-width="6" stroke-linecap="round"><path d={`M60 ${64 + s / 4}L75 ${71 - s / 3}`} /><path d={`M100 ${64 + s / 4}L85 ${71 - s / 3}`} /></g>
          <circle cx="68" cy="79" r="3.600" fill={amarelo} /><circle cx="92" cy="79" r="3.600" fill={amarelo} />
          <path d={`M68 ${boca + 15}Q80 ${boca + 15 + s * 1.4} 92 ${boca + 15}`} fill="none" stroke={amarelo} stroke-width="5.500" stroke-linecap="round" />
          {h < 0.5 && <g fill="none" stroke={PRETO} stroke-width="4.500" stroke-linecap="round"><path d="M72 33c-4-3 3-6 0-10" /><path d="M88 33c-4-3 3-6 0-10" /></g>}
        </g>
      )}
    </svg>
  );
}

export function Pessoa({ tamanho = 84 }: { tamanho?: number }) {
  return <svg viewBox="0 0 84 84" width={tamanho} height={tamanho} aria-hidden="true"><g fill={PRETO}><circle cx="42" cy="32" r="18" /><path d="M10 84c0-20 12-30 32-30s32 10 32 30z" /></g><path d="M20 34a22 22 0 0 1 44 0M64 36v6c0 5-4 8-12 8" fill="none" stroke={PRETO} stroke-width="5" stroke-linecap="round" /><path d="M16 30h8v13h-8zM60 30h8v13h-8z" fill={PRETO} /></svg>;
}

export function Robo({ tamanho = 84 }: { tamanho?: number }) {
  return (
    <svg viewBox="0 0 84 84" width={tamanho} height={tamanho} aria-hidden="true">
      <path d="M42 8v12" stroke={PRETO} stroke-width="5" stroke-linecap="round" /><circle cx="42" cy="8" r="5" fill={PRETO} />
      <rect x="14" y="19" width="56" height="42" rx="8" fill={PRETO} />
      <rect x="21" y="27" width="42" height="26" rx="4" fill="#fff" />
      <circle cx="32" cy="38" r="4" fill={PRETO} /><circle cx="52" cy="38" r="4" fill={PRETO} /><path d="M33 46h18" stroke={PRETO} stroke-width="3.500" stroke-linecap="round" />
      <path d="M6 34v14M78 34v14" stroke={PRETO} stroke-width="6" stroke-linecap="round" /><path d="M20 84c0-12 8-18 22-18s22 6 22 18z" fill={PRETO} />
    </svg>
  );
}
