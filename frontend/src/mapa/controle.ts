import type L from 'leaflet';
import { useState } from 'react';
import type { GeometriaArea } from '../api/esquemas';
import type { Posicao } from './anel';
import { centrar, enquadrar } from './enquadramento';

/*
 * Os comandos que o painel dá ao mapa, num lugar só: enquadrar, ir para um ponto, mostrar um ponto,
 * ler o centro e pôr o foco no mapa. São chamados nos manipuladores de evento (o clique em
 * "Mostrar no mapa", a escolha de uma área); só o enquadramento da primeira vista, quando as áreas
 * chegam, sai de um efeito. O painel conhece só esta interface e não importa o Leaflet: por isso
 * é testável no jsdom.
 */

/** [[sul, oeste], [norte, leste]], como o Leaflet aceita. */
export type Limites = [[number, number], [number, number]];

/** O retângulo que envolve as geometrias, sem passar pelo Leaflet. */
export function limitesDasGeometrias(geometrias: readonly GeometriaArea[]): Limites | null {
  let sul = Infinity;
  let oeste = Infinity;
  let norte = -Infinity;
  let leste = -Infinity;
  const visitar = (coordenadas: unknown): void => {
    if (!Array.isArray(coordenadas)) return;
    const [lng, lat] = coordenadas as unknown[];
    if (typeof lng === 'number' && typeof lat === 'number') {
      sul = Math.min(sul, lat);
      norte = Math.max(norte, lat);
      oeste = Math.min(oeste, lng);
      leste = Math.max(leste, lng);
      return;
    }
    for (const parte of coordenadas) visitar(parte);
  };
  for (const geometria of geometrias) visitar(geometria.coordinates);
  return Number.isFinite(sul)
    ? [
        [sul, oeste],
        [norte, leste],
      ]
    : null;
}

/** Com movimento reduzido, o mapa salta para o lugar pedido, sem animar o caminho. */
export function movimentoReduzido(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export interface ControleMapa {
  /** Enquadra os limites, descontando a legenda aberta. */
  enquadrar: (limites: Limites | null, opcoes?: { margem?: number; maxZoom?: number }) => void;
  /** Centra o ponto, aproximando até `zoomMinimo` se o mapa estiver mais longe. */
  irPara: (ponto: Posicao, zoomMinimo?: number) => void;
  /** Desloca o mapa só o bastante para o ponto ficar à vista. */
  mostrar: (ponto: Posicao) => void;
  /** O centro do mapa, onde fica a mira. Nulo antes de o mapa abrir. */
  centro: () => Posicao | null;
  /** Põe o foco no mapa, onde as setas deslocam e Enter marca o vértice no centro. */
  focar: () => void;
}

export function criarControleMapa(obter: () => L.Map | null): ControleMapa {
  const animacao = () => (movimentoReduzido() ? { animate: false } : {});
  return {
    enquadrar(limites, { margem, maxZoom } = {}) {
      const mapa = obter();
      if (mapa && limites) enquadrar(mapa, limites, { margem, maxZoom, ...animacao() });
    },
    irPara(ponto, zoomMinimo) {
      const mapa = obter();
      if (!mapa) return;
      const zoom = zoomMinimo === undefined ? mapa.getZoom() : Math.max(mapa.getZoom(), zoomMinimo);
      centrar(mapa, [ponto.lat, ponto.lng], zoom, animacao());
    },
    mostrar(ponto) {
      obter()?.panInside([ponto.lat, ponto.lng], { padding: [48, 48], ...animacao() });
    },
    centro() {
      const centro = obter()?.getCenter();
      return centro ? { lat: centro.lat, lng: centro.lng } : null;
    },
    focar() {
      obter()?.getContainer().focus();
    },
  };
}

/**
 * O controle e a função que o liga à instância do mapa, quando ela nasce. Os dois são criados uma
 * vez e nunca mudam: a instância fica numa caixa fora do React, lida só quando um comando é dado.
 */
export function useControleMapa() {
  const [par] = useState(() => {
    const caixa: { mapa: L.Map | null } = { mapa: null };
    return {
      controle: criarControleMapa(() => caixa.mapa),
      ligar: (instancia: L.Map | null) => {
        caixa.mapa = instancia;
      },
    };
  });
  return par;
}
