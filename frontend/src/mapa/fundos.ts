import { useCallback, useSyncExternalStore } from 'react';
import type { Tema } from '../hooks/tema';

/*
 * Mapas base. Nenhum pede chave de API; o endereço de cada um pode ser trocado por variável de
 * ambiente (a política do OpenStreetMap pede que ele não fique fixo no código).
 * - Carta: OpenStreetMap padrão, em cores, com rios, mata, vias e nomes. Padrão: vai ao zoom 19
 *   e o servidor é estável. Atenuada no tema claro e escurecida por inversão no escuro.
 * - Topográfica: OpenTopoMap, com curvas de nível e relevo sombreado. Só tem blocos até o zoom 17
 *   e o servidor é pequeno, sem garantia: se não responder, o mapa volta para a Carta e avisa.
 *   Nunca é invertida, porque a inversão troca as encostas iluminadas pelas sombreadas.
 * - Satélite: Esri World Imagery. Escurecido um pouco: a imagem urbana é meio-tom, e nenhuma cor
 *   de contorno chegaria a 3:1 sobre ela.
 * - Fundo neutro: Esri World Light Gray, cinza sem detalhe, para dar toda a ênfase ao tema. Em
 *   suporte maduro desde 2021, sem atualização; a Esri anuncia a aposentadoria em dezembro de 2029.
 */

export type IdFundo = 'carta' | 'topografica' | 'satelite' | 'neutro';
export type Tom = 'claro' | 'escuro';

export interface FundoMapa {
  id: IdFundo;
  nome: string;
  url: string;
  /** HTML da atribuição, sempre à vista no canto do mapa. */
  atribuicao: string;
  /** Maior zoom em que o servidor tem blocos; acima disso o Leaflet amplia o último nível. */
  zoomNativoMaximo: number;
  /** Como o fundo fica em cada tema da interface. As cores do mapa seguem o fundo, não o tema. */
  tom: Record<Tema, Tom>;
}

/** Variável de ambiente; ausente ou vazia, vale o padrão (vazia chega como "", e `??` não serve). */
function doAmbiente(valor: string | undefined, padrao: string): string {
  return valor?.trim() || padrao;
}

const OSM =
  '&copy; colaboradores do <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const ESRI = 'Powered by <a href="https://www.esri.com">Esri</a>';

export const FUNDOS: readonly FundoMapa[] = [
  {
    id: 'carta',
    nome: 'Carta',
    url: doAmbiente(
      import.meta.env.VITE_FUNDO_CARTA_URL,
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    ),
    atribuicao: `Carta ${OSM}`,
    zoomNativoMaximo: 19,
    tom: { claro: 'claro', escuro: 'escuro' },
  },
  {
    id: 'topografica',
    nome: 'Topográfica',
    url: doAmbiente(
      import.meta.env.VITE_FUNDO_TOPOGRAFICA_URL,
      'https://tile.opentopomap.org/{z}/{x}/{y}.png',
    ),
    atribuicao: `Dados ${OSM}, relevo <a href="https://viewfinderpanoramas.org">SRTM</a> | Estilo &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/deed.pt_BR">CC BY-SA</a>)`,
    zoomNativoMaximo: 17,
    tom: { claro: 'claro', escuro: 'claro' },
  },
  {
    id: 'satelite',
    nome: 'Satélite',
    url: doAmbiente(
      import.meta.env.VITE_FUNDO_SATELITE_URL,
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    ),
    atribuicao: `Fontes: Esri, Vantor, Earthstar Geographics e comunidade de usuários do GIS | ${ESRI}`,
    zoomNativoMaximo: 19,
    tom: { claro: 'escuro', escuro: 'escuro' },
  },
  {
    id: 'neutro',
    nome: 'Fundo neutro',
    url: doAmbiente(
      import.meta.env.VITE_FUNDO_NEUTRO_URL,
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    ),
    atribuicao: `Fontes: Esri, HERE, Garmin, ${OSM} e comunidade de usuários do GIS | ${ESRI}`,
    zoomNativoMaximo: 16,
    tom: { claro: 'claro', escuro: 'escuro' },
  },
];

export const FUNDO_PADRAO = FUNDOS[0]!;
export const ZOOM_MAXIMO = 19;

export function fundoPorId(id: string | null | undefined): FundoMapa {
  return FUNDOS.find((fundo) => fundo.id === id) ?? FUNDO_PADRAO;
}

/* A escolha vale para as duas telas com mapa e fica guardada entre as visitas. */
const CHAVE = 'fundo-do-mapa';
const ouvintes = new Set<() => void>();
let naSessao: IdFundo | null = null;

function ler(): IdFundo {
  try {
    return fundoPorId(localStorage.getItem(CHAVE) ?? naSessao).id;
  } catch {
    return fundoPorId(naSessao).id;
  }
}

function assinar(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

/** Troca o fundo das duas telas. `guardar: false` é para a troca automática, que não é escolha. */
export function escolherFundo(id: IdFundo, { guardar = true } = {}) {
  naSessao = id;
  try {
    if (guardar) localStorage.setItem(CHAVE, id);
    else localStorage.removeItem(CHAVE);
  } catch {
    /* sem localStorage: vale só nesta sessão */
  }
  for (const ouvinte of ouvintes) ouvinte();
}

export function useFundoDoMapa(): [FundoMapa, (id: IdFundo) => void] {
  const id = useSyncExternalStore(assinar, ler, () => FUNDO_PADRAO.id);
  const escolher = useCallback((novo: IdFundo) => escolherFundo(novo), []);
  return [fundoPorId(id), escolher];
}
