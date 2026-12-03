import L, { type PathOptions } from 'leaflet';
import type { Classe, TipoEstabelecimento } from '../api/esquemas';
import { aparencia, type Aparencia } from '../dominio/classes';
import { preenchimento } from '../componentes/padroes-hachura';

/* Estilos das camadas. As cores são variáveis CSS: o SVG do Leaflet as resolve no tema atual. */

export const CENTRO_JACAREI: [number, number] = [-23.3, -45.966];
export const ZOOM_INICIAL = 13;

/* Mapas base, ambos sem chave de API, escolhidos no seletor do canto do mapa (FundoDoMapa.tsx).
   - Mapa: Esri World Light Gray Canvas, um mapa de ruas cinza-claro feito para servir de fundo
     a camadas por cima, então as hachuras das classes se destacam sem filtro. Só tem blocos até o
     zoom 16; acima disso o Leaflet amplia o último nível. (O CARTO Positron, parecido, passou a
     exigir chave de API e devolve blocos com marca d'água sem ela.)
   - Imagem de satélite: Esri World Imagery, mosaico de imagens de satélite e aéreas; na área
     urbana de Jacareí costuma ter resolução submétrica. Não é uma ortofoto oficial. */
const LIMITE_MUNICIPAL = 'limite municipal: IBGE';

export interface FundoMapa {
  nome: string;
  url: string;
  atribuicao: string;
  subdominios?: string;
  /** Maior zoom em que o servidor tem blocos; acima disso o Leaflet amplia o último nível. */
  zoomNativoMaximo: number;
  /** Classe CSS da camada de blocos, para estilizar cada fundo à parte se preciso. */
  classe: string;
}

export const FUNDO_MAPA: FundoMapa = {
  nome: 'Mapa',
  url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
  atribuicao: `Mapa &copy; Esri, HERE, Garmin, &copy; colaboradores do OpenStreetMap e comunidade de usuários do GIS | ${LIMITE_MUNICIPAL}`,
  zoomNativoMaximo: 16,
  classe: 'fundo-mapa',
};

export const FUNDO_SATELITE: FundoMapa = {
  nome: 'Imagem de satélite',
  url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  atribuicao: `Imagens &copy; Esri, Maxar, Earthstar Geographics e comunidade de usuários do GIS | ${LIMITE_MUNICIPAL}`,
  zoomNativoMaximo: 19,
  classe: 'fundo-satelite',
};

export const FUNDOS: readonly FundoMapa[] = [FUNDO_MAPA, FUNDO_SATELITE];
export const ZOOM_MAXIMO = 19;

const CONTORNO: Record<Aparencia, string> = {
  escolar: 'var(--escolar)',
  industrial: 'var(--industrial)',
  residencial: 'var(--residencial-traco)',
  misto: 'var(--tinta)',
  nenhuma: 'var(--sem-classe)',
};

export function estiloArea(classes: readonly Classe[], destacada = false): PathOptions {
  const chave = aparencia(classes);
  return {
    color: CONTORNO[chave],
    weight: destacada ? 4 : 2,
    opacity: 1,
    fillColor: preenchimento(chave),
    fillOpacity: 1,
    dashArray: chave === 'nenhuma' ? '6 4' : undefined,
  };
}

/** O universo U: o limite do município em traço e ponto, como nas divisas dos mapas. */
export const ESTILO_MUNICIPIO: PathOptions = {
  color: 'var(--universo)',
  weight: 2,
  opacity: 0.85,
  dashArray: '12 5 2 5',
  fill: false,
  interactive: false,
};

/** A ∩ B: contorno pontilhado sobre o trecho onde as hachuras já se cruzam. */
export const ESTILO_SOBREPOSICAO: PathOptions = {
  color: 'var(--tinta)',
  weight: 1.5,
  opacity: 0.9,
  dashArray: '2 4',
  fill: false,
};

const ICONES: Record<TipoEstabelecimento, string> = {
  escola:
    '<path d="M2 7.2 8 4l6 3.2-6 3.2z"/><path d="M4.6 8.6v2.8c0 .9 1.5 1.9 3.4 1.9s3.4-1 3.4-1.9V8.6"/>',
  industria: '<path d="M2.2 13.6V7.4l3.6 2V7.4l3.6 2V3.6h2.6v10z"/>',
  residencia: '<path d="M2.6 7.6 8 3.2l5.4 4.4"/><path d="M4.2 6.6v6.8h7.6V6.6"/>',
};

export const COR_TIPO: Record<TipoEstabelecimento, string> = {
  escola: 'var(--escolar)',
  industria: 'var(--industrial)',
  residencia: 'var(--residencial)',
};

/** Valor de um token de cor do tema; o canvas do Leaflet não entende `var(--…)`. */
function corDoToken(token: string, padrao: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(token).trim() || padrao;
}

/**
 * Camada de um estabelecimento no mapa. As residências são milhares: viram um ponto pequeno no
 * canvas em vez de um marcador HTML cada, e o clique segue para o mapa (bubblingMouseEvents).
 */
export function marcadorEstabelecimento(
  tipo: TipoEstabelecimento,
  posicao: L.LatLng,
  canvas: L.Renderer,
): L.Layer {
  if (tipo === 'residencia') {
    return L.circleMarker(posicao, {
      renderer: canvas,
      radius: 2.5,
      stroke: false,
      fillColor: corDoToken('--residencial', '#e8b730'),
      fillOpacity: 0.85,
    });
  }
  return L.marker(posicao, {
    keyboard: false,
    icon: L.divIcon({ className: '', html: htmlMarcador(tipo), iconSize: [22, 22] }),
  });
}

/** HTML do marcador de um estabelecimento: círculo na cor do tipo com o ícone do tipo. */
export function htmlMarcador(tipo: TipoEstabelecimento): string {
  const traco = tipo === 'residencia' ? '#14212b' : '#ffffff';
  return `<span class="marcador-estabelecimento" style="--cor:${COR_TIPO[tipo]}"><svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="${traco}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${ICONES[tipo]}</svg></span>`;
}
