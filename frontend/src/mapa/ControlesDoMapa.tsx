import type L from 'leaflet';
import { Maximize, Shapes } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ScaleControl, useMap, useMapEvents, ZoomControl } from 'react-leaflet';
import type { GeometriaArea } from '../api/esquemas';
import { ControleReact } from './ControleReact';
import { Coordenadas } from './Coordenadas';
import { MenuTipoDeMapa } from './MenuTipoDeMapa';
import { enquadrar } from './enquadramento';
import { OndeEstou } from './OndeEstou';

export interface ControlesDoMapaProps {
  /** Limites das áreas, para "Enquadrar as áreas". */
  limitesDasAreas?: L.LatLngBoundsExpression | null;
  /** Limites do município, para "Enquadrar o município". */
  limitesDoMunicipio?: L.LatLngBoundsExpression | null;
  /** O contorno do município, para "Onde estou" avisar quem está fora de Jacareí. */
  contornoDoMunicipio?: GeometriaArea | null;
}

function Enquadrar({ limitesDasAreas, limitesDoMunicipio }: ControlesDoMapaProps) {
  const mapa = useMap();
  return (
    <ControleReact posicao="topleft" classe="leaflet-bar controle-enquadrar">
      {limitesDasAreas ? (
        <button
          type="button"
          aria-label="Enquadrar as áreas"
          title="Enquadrar as áreas"
          onClick={() => enquadrar(mapa, limitesDasAreas)}
        >
          <Shapes aria-hidden="true" className="size-4.5" />
        </button>
      ) : null}
      {limitesDoMunicipio ? (
        <button
          type="button"
          aria-label="Enquadrar o município"
          title="Enquadrar o município"
          onClick={() => enquadrar(mapa, limitesDoMunicipio)}
        >
          <Maximize aria-hidden="true" className="size-4.5" />
        </button>
      ) : null}
    </ControleReact>
  );
}

/** Seta de norte discreta: o mapa nunca gira, mas a seta é convenção e vai para a carta. */
export function Norte({ posicao = 'topleft' }: { posicao?: L.ControlPosition }) {
  return (
    <ControleReact posicao={posicao} classe="controle-norte">
      <svg role="img" aria-label="Norte para cima" viewBox="0 0 24 32" width="22" height="30">
        <path d="M12 2 19 22 12 18 5 22Z" className="norte-seta" />
        <text x="12" y="31" textAnchor="middle" className="norte-letra">
          N
        </text>
      </svg>
    </ControleReact>
  );
}

/** Abaixo desta largura de mapa, as fontes descem para o canto da escala. */
const LARGURA_FONTES_NO_CANTO = 560;

/**
 * As fontes ficam embaixo à direita. No mapa estreito, quebradas em duas ou três linhas, cobririam
 * a escala no canto oposto: descem então para baixo dela, no canto esquerdo (global.css as põe por
 * último na coluna). Só o elemento muda de lugar. O setPosition do Leaflet recolocaria o controle e
 * somaria de novo os créditos das camadas, que ficariam presos depois de trocar o mapa base.
 */
function PosicaoDasFontes() {
  const mapa = useMap();
  useEffect(() => {
    const conteiner = mapa.getContainer();
    function ajustar() {
      const fontes = mapa.attributionControl?.getContainer();
      const canto = conteiner.querySelector(
        mapa.getSize().x < LARGURA_FONTES_NO_CANTO
          ? '.leaflet-bottom.leaflet-left'
          : '.leaflet-bottom.leaflet-right',
      );
      if (fontes && canto && fontes.parentElement !== canto) canto.appendChild(fontes);
    }
    ajustar();
    mapa.on('resize', ajustar);
    return () => {
      mapa.off('resize', ajustar);
    };
  }, [mapa]);
  return null;
}

/**
 * O tipo de mapa, à vista e fora da legenda: embaixo à direita, acima das fontes. No mapa estreito
 * as fontes descem para o canto esquerdo e ocupam a largura toda do pé (PosicaoDasFontes): o
 * seletor sobe então para o canto de cima à direita, abaixo do botão da legenda, e abre para baixo.
 */
function TipoDeMapa() {
  const mapa = useMap();
  const [estreito, setEstreito] = useState(() => mapa.getSize().x < LARGURA_FONTES_NO_CANTO);
  useMapEvents({
    resize: () => setEstreito(mapa.getSize().x < LARGURA_FONTES_NO_CANTO),
  });
  return (
    <ControleReact posicao={estreito ? 'topright' : 'bottomright'} classe="controle-tipo-de-mapa">
      <MenuTipoDeMapa />
    </ControleReact>
  );
}

/**
 * Os elementos do mapa, cada canto com uma função, igual nas duas telas (3.4.1): em cima à
 * esquerda, a navegação (zoom, enquadrar, onde estou) e o norte; em cima à direita, a legenda;
 * embaixo à esquerda, a escala e as coordenadas; embaixo à direita, o tipo de mapa e as fontes.
 * Os títulos do zoom viram o nome acessível dos botões; o botão de fechar do popup nasce "Close
 * popup" e é renomeado.
 */
export function ControlesDoMapa(props: ControlesDoMapaProps) {
  useMapEvents({
    popupopen: ({ popup }) => {
      popup
        .getElement()
        ?.querySelector('.leaflet-popup-close-button')
        ?.setAttribute('aria-label', 'Fechar');
    },
  });
  return (
    <>
      <ZoomControl position="topleft" zoomInTitle="Aproximar" zoomOutTitle="Afastar" />
      <Enquadrar {...props} />
      <OndeEstou municipio={props.contornoDoMunicipio} />
      <Norte />
      {/* Só a escala gráfica: a numérica dependeria do tamanho do pixel e ficaria falsa numa
          figura redimensionada. A coordenada, montada depois, fica acima dela no canto. */}
      <ScaleControl position="bottomleft" imperial={false} maxWidth={120} />
      <Coordenadas />
      <TipoDeMapa />
      <PosicaoDasFontes />
    </>
  );
}
