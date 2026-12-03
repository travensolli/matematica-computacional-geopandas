import { type ChaveHachura, idHachura, type PrefixoHachura } from './padroes-hachura';

/* Definições SVG das hachuras. As cores vêm dos tokens, então mudam junto com o tema (interface)
   ou com o fundo (mapa). */

interface Paleta {
  escolar: string;
  industrial: string;
  residencial: string;
  residencialTraco: string;
  semClasse: string;
  tinta: string;
  /** Fundo claro semiopaco dentro da área, para a carta recuar sob o tema. */
  veu?: string;
}

const INTERFACE: Paleta = {
  escolar: 'var(--escolar)',
  industrial: 'var(--industrial)',
  residencial: 'var(--residencial)',
  residencialTraco: 'var(--residencial-traco)',
  semClasse: 'var(--sem-classe)',
  tinta: 'var(--tinta)',
};

/** As cores do mapa, escolhidas pelo tom do fundo (data-fundo-tom, em tokens.css). */
const PALETA_MAPA: Paleta = {
  escolar: 'var(--mapa-escolar)',
  industrial: 'var(--mapa-industrial)',
  residencial: 'var(--mapa-residencial)',
  residencialTraco: 'var(--mapa-residencial-traco)',
  semClasse: 'var(--mapa-sem-classe)',
  tinta: 'var(--mapa-tinta)',
  veu: 'var(--mapa-veu)',
};

interface TracosProps {
  id: string;
  cor: string;
  angulo: number;
  fundo?: string;
  opacidadeFundo?: number;
  espessura?: number;
  veu?: string;
}

function Tracos({
  id,
  cor,
  angulo,
  fundo,
  opacidadeFundo = 0.16,
  espessura = 1.6,
  veu,
}: TracosProps) {
  return (
    <pattern
      id={id}
      width="7"
      height="7"
      patternUnits="userSpaceOnUse"
      patternTransform={`rotate(${angulo})`}
    >
      {veu ? <rect width="7" height="7" style={{ fill: veu }} /> : null}
      <rect width="7" height="7" style={{ fill: fundo ?? cor, fillOpacity: opacidadeFundo }} />
      <line x1="0" y1="0" x2="0" y2="7" style={{ stroke: cor, strokeWidth: espessura }} />
    </pattern>
  );
}

export interface DefinicoesHachurasProps {
  prefixo?: PrefixoHachura;
  paleta?: Paleta;
}

/**
 * Definições SVG das hachuras: as da interface, montadas uma vez no topo da aplicação, e as do
 * mapa, dentro do contêiner dele. No mapa o fundo de cada hachura ganha o véu, e a cor da classe
 * fica mais fraca: quem separa as classes é o traço.
 */
export function DefinicoesHachuras({
  prefixo = 'hachura',
  paleta = INTERFACE,
}: DefinicoesHachurasProps) {
  const id = (chave: ChaveHachura) => idHachura(chave, prefixo);
  const { veu } = paleta;
  const tinta = veu ? 0.1 : undefined;
  return (
    <svg aria-hidden="true" focusable="false" width="0" height="0" className="absolute">
      <defs>
        <Tracos
          id={id('escolar')}
          cor={paleta.escolar}
          angulo={45}
          veu={veu}
          opacidadeFundo={tinta}
        />
        <Tracos
          id={id('industrial')}
          cor={paleta.industrial}
          angulo={-45}
          veu={veu}
          opacidadeFundo={tinta}
        />
        <Tracos
          id={id('residencial')}
          cor={paleta.residencialTraco}
          fundo={paleta.residencial}
          angulo={0}
          opacidadeFundo={veu ? 0.22 : 0.3}
          veu={veu}
        />
        <pattern id={id('misto')} width="9" height="9" patternUnits="userSpaceOnUse">
          {veu ? <rect width="9" height="9" style={{ fill: veu }} /> : null}
          <rect width="9" height="9" style={{ fill: paleta.escolar, fillOpacity: 0.08 }} />
          <path d="M0 9 L9 0" style={{ stroke: paleta.escolar, strokeWidth: 1.3 }} />
          <path d="M0 0 L9 9" style={{ stroke: paleta.industrial, strokeWidth: 1.3 }} />
        </pattern>
        <pattern id={id('nenhuma')} width="6" height="6" patternUnits="userSpaceOnUse">
          {veu ? <rect width="6" height="6" style={{ fill: veu }} /> : null}
          <rect width="6" height="6" style={{ fill: paleta.semClasse, fillOpacity: 0.1 }} />
          <circle cx="3" cy="3" r="0.8" style={{ fill: paleta.semClasse }} />
        </pattern>
        <Tracos
          id={id('a')}
          cor={paleta.tinta}
          angulo={45}
          opacidadeFundo={0}
          espessura={1.2}
          veu={veu}
        />
        <Tracos
          id={id('b')}
          cor={paleta.tinta}
          angulo={-45}
          opacidadeFundo={0}
          espessura={1.2}
          veu={veu}
        />
      </defs>
    </svg>
  );
}

/**
 * As hachuras do mapa, montadas dentro do contêiner do mapa: as variáveis de um <pattern> são
 * resolvidas onde ele está, e só ali valem as cores do fundo ativo.
 */
export function DefinicoesHachurasDoMapa() {
  return <DefinicoesHachuras prefixo="mapa-hachura" paleta={PALETA_MAPA} />;
}
