import type { TipoEstabelecimento } from '../api/esquemas';
import { htmlMarcador } from './estilos';

/* Amostras da legenda do mapa, desenhadas com as mesmas variáveis e o mesmo HTML do mapa: o que
   está no quadro é o que está desenhado. Decorativas: o nome vem ao lado. */

/** O símbolo real de um tipo de local, igual ao marcador no zoom de bairro. */
export function SimboloLocal({ tipo }: { tipo: TipoEstabelecimento }) {
  return (
    <span
      aria-hidden="true"
      className="simbolo-local"
      dangerouslySetInnerHTML={{ __html: htmlMarcador(tipo) }}
    />
  );
}

/** Linha de limite: traço e ponto (município), pontilhado (sobreposição), tracejado (B). */
export function AmostraLinha({
  tracejado,
  cor = 'var(--mapa-tinta)',
  espessura = 2,
}: {
  tracejado?: string;
  cor?: string;
  espessura?: number;
}) {
  return (
    <svg aria-hidden="true" focusable="false" width="26" height="12">
      <line
        x1="1"
        y1="6"
        x2="25"
        y2="6"
        stroke={cor}
        strokeWidth={espessura}
        strokeDasharray={tracejado}
      />
    </svg>
  );
}

/** A área destacada: o mesmo contorno duplo do mapa, halo por baixo e traço por cima. */
export function AmostraDestaque() {
  return (
    <svg aria-hidden="true" focusable="false" width="26" height="18" viewBox="0 0 26 18">
      <rect
        x="3"
        y="3"
        width="20"
        height="12"
        rx="2"
        fill="none"
        stroke="var(--mapa-halo)"
        strokeWidth="5"
      />
      <rect
        x="3"
        y="3"
        width="20"
        height="12"
        rx="2"
        fill="none"
        stroke="var(--mapa-tinta)"
        strokeWidth="2"
      />
    </svg>
  );
}

/** O ponto consultado: a mesma mira do mapa, menor. */
export function AmostraPontoConsulta() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 32 32" width="20" height="20">
      <circle cx="16" cy="16" r="9" fill="none" stroke="var(--mapa-halo)" strokeWidth="5" />
      <circle cx="16" cy="16" r="9" fill="none" stroke="var(--mapa-tinta)" strokeWidth="2.5" />
      <path d="M16 1v8M16 23v8M1 16h8M23 16h8" stroke="var(--mapa-tinta)" strokeWidth="2.5" />
    </svg>
  );
}

/** Preenchimento liso, como o resultado de uma operação. */
export function AmostraPreenchimento({
  cor,
  opacidade,
  contorno,
}: {
  cor: string;
  opacidade: number;
  contorno?: string;
}) {
  return (
    <svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 18 18">
      <rect
        x="1"
        y="1"
        width="16"
        height="16"
        rx="2"
        fill={cor}
        fillOpacity={opacidade}
        stroke={contorno ?? cor}
        strokeWidth="2"
      />
    </svg>
  );
}
