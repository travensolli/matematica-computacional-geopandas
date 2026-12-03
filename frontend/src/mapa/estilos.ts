import type { PathOptions } from 'leaflet';
import type { Classe, FeatureArea, TipoEstabelecimento } from '../api/esquemas';
import { contorno, preenchimentoMapa } from '../componentes/padroes-hachura';
import { aparencia } from '../dominio/classes';
import type { Faixa } from './generalizacao';

/* Estilos das camadas. As cores são variáveis CSS do mapa (--mapa-*, em tokens.css), escolhidas
   pelo tom do fundo ativo e não pelo tema da interface: o SVG do Leaflet as resolve no contêiner
   do mapa, que leva data-fundo-tom. Hierarquia: as áreas, que são o tema, primeiro; depois a
   seleção; depois os locais; por último a base. */

/** Antes de as áreas chegarem. Depois, a vista enquadra as áreas cadastradas. */
export const CENTRO_JACAREI: [number, number] = [-23.3, -45.966];
export const ZOOM_INICIAL = 13;
/** Zoom mínimo: a região de Jacareí, sem cerca, porque o cadastro aceita áreas fora dele. */
export const ZOOM_MINIMO = 9;

/* Camadas do mapa, de baixo para cima (z-index dos panes do Leaflet). O desenho e o rascunho
   ficam no overlayPane (400), acima das áreas; os locais, no markerPane (600). As letras A e B de
   Operações ficam acima dos locais: são a informação principal daquele mapa. */
export const PANES = {
  graticula: 350,
  areas: 360,
  sobreposicoes: 370,
  municipio: 380,
  destaque: 390,
  rotulos: 450,
  letras: 620,
} as const;
export type NomePane = keyof typeof PANES;

/* Créditos dos dados, ligados às camadas de dados e não ao mapa base: aparecem com qualquer
   fundo e somem quando a camada é desligada. */
export const CREDITO_MUNICIPIO = 'Limite municipal: <a href="https://www.ibge.gov.br/">IBGE</a>';
export const CREDITO_DADOS =
  'Locais e áreas: &copy; colaboradores do <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> (ODbL) e cadastro';

export function estiloArea(classes: readonly Classe[], id?: number): PathOptions {
  const chave = aparencia(classes);
  return {
    color: contorno(chave, true),
    weight: 2,
    opacity: 1,
    fillColor: preenchimentoMapa(chave),
    fillOpacity: 1,
    dashArray: chave === 'nenhuma' ? '6 4' : undefined,
    className: id === undefined ? 'area' : `area area-${id}`,
  };
}

/**
 * A área consultada ou selecionada, em contorno duplo: um halo largo na cor do fundo por baixo e
 * o contorno da classe por cima. Separa a área destacada das vizinhas sem trocar a cor dela.
 */
export function estilosDestaque(classes: readonly Classe[]): [PathOptions, PathOptions] {
  const chave = aparencia(classes);
  const comum = { fill: false, interactive: false, opacity: 1 } as const;
  return [
    { ...comum, color: 'var(--mapa-halo)', weight: 8, className: 'destaque-halo' },
    { ...comum, color: contorno(chave, true), weight: 3.5, className: 'destaque' },
  ];
}

/** O universo U: o limite do município em traço e ponto, como nas divisas dos mapas. */
export const ESTILO_MUNICIPIO: PathOptions = {
  color: 'var(--mapa-universo)',
  weight: 2,
  opacity: 0.85,
  dashArray: '12 5 2 5',
  fill: false,
  interactive: false,
  className: 'municipio',
};

/** A ∩ B: contorno pontilhado sobre o trecho onde as hachuras já se cruzam. */
export const ESTILO_SOBREPOSICAO: PathOptions = {
  color: 'var(--mapa-tinta)',
  weight: 1.5,
  opacity: 0.9,
  dashArray: '2 4',
  fill: false,
  className: 'sobreposicao',
};

/**
 * Da maior para a menor, com o id no empate: as menores, desenhadas por último, ficam por cima e
 * recebem o clique. É a mesma ordem que o backend supõe ao calcular o ponto do rótulo na parte
 * visível de cada área (geo/rotulos.py).
 */
export function ordemDeDesenho(areas: readonly FeatureArea[]): FeatureArea[] {
  return [...areas].sort(
    (a, b) => b.properties.area_m2 - a.properties.area_m2 || a.properties.id - b.properties.id,
  );
}

const ICONES: Record<TipoEstabelecimento, string> = {
  escola:
    '<path d="M2 7.2 8 4l6 3.2-6 3.2z"/><path d="M4.6 8.6v2.8c0 .9 1.5 1.9 3.4 1.9s3.4-1 3.4-1.9V8.6"/>',
  industria: '<path d="M2.2 13.6V7.4l3.6 2V7.4l3.6 2V3.6h2.6v10z"/>',
  residencia: '<path d="M2.6 7.6 8 3.2l5.4 4.4"/><path d="M4.2 6.6v6.8h7.6V6.6"/>',
};

export const COR_TIPO: Record<TipoEstabelecimento, string> = {
  escola: 'var(--mapa-escolar)',
  industria: 'var(--mapa-industrial)',
  residencia: 'var(--mapa-residencial)',
};

/** Caixa do marcador: o símbolo muda de tamanho com o zoom, por CSS, dentro dela. */
export const TAMANHO_MARCADOR = 24;

/**
 * Lado do símbolo de um local, em px, por faixa de zoom: o mesmo para os três tipos, como no CSS
 * de .marcador-local (global.css). O losango da residência desenhado no canvas usa estes valores.
 */
export const LADO_MARCADOR: Readonly<Record<Faixa, number>> = {
  regiao: 10,
  cidade: 10,
  bairro: 20,
  rua: 22,
};

/**
 * HTML do marcador de um local: forma própria por tipo (círculo, quadrado ou losango), além da
 * cor, com o ícone do tipo e halo. Em zoom de cidade vira um ponto pequeno, para não cobrir as
 * áreas; o ícone aparece a partir do zoom de bairro (global.css).
 */
/** Os traços do ícone de um tipo (atributo d de cada path), para desenhá-lo no canvas. */
export function caminhosDoIcone(tipo: TipoEstabelecimento): string[] {
  return [...ICONES[tipo].matchAll(/ d="([^"]+)"/g)].map((m) => m[1]!);
}

export function htmlMarcador(tipo: TipoEstabelecimento, { novo = false } = {}): string {
  return `<span class="marcador-local marcador-${tipo}${novo ? ' novo' : ''}" style="--cor:${COR_TIPO[tipo]}"><svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${ICONES[tipo]}</svg></span>`;
}
