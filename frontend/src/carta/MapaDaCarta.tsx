import L from 'leaflet';
import { useEffect, useMemo } from 'react';
import {
  AttributionControl,
  GeoJSON,
  MapContainer,
  ScaleControl,
  useMap,
  useMapEvents,
  ZoomControl,
} from 'react-leaflet';
import type { FeatureArea, FeatureEstabelecimento, Municipio } from '../api/esquemas';
import { DefinicoesHachurasDoMapa } from '../componentes/Hachuras';
import { AjusteDeTamanho } from '../mapa/AjusteDeTamanho';
import { Norte } from '../mapa/ControlesDoMapa';
import { enquadrar } from '../mapa/enquadramento';
import {
  CENTRO_JACAREI,
  CREDITO_DADOS,
  CREDITO_MUNICIPIO,
  ESTILO_MUNICIPIO,
  estiloArea,
  htmlMarcador,
  ordemDeDesenho,
  TAMANHO_MARCADOR,
  ZOOM_INICIAL,
} from '../mapa/estilos';
import { FaixaDeZoom } from '../mapa/FaixaDeZoom';
import { FundoDoMapa } from '../mapa/FundoDoMapa';
import { limitesDasAreas } from '../mapa/geometria';
import { Graticula } from '../mapa/Graticula';
import { PanesDoMapa } from '../mapa/PanesDoMapa';
import { RotulosDasAreas } from '../mapa/RotulosDasAreas';
import type { Caixa } from './parametros';

const colecao = (features: readonly GeoJSON.Feature[]) =>
  ({ type: 'FeatureCollection', features }) as GeoJSON.FeatureCollection;

/** Enquadra uma vez, quando há o que enquadrar: a vista pedida na URL ou as áreas. */
function Enquadramento({ limites, areas }: { limites: Caixa | null; areas: FeatureArea[] }) {
  const mapa = useMap();
  const alvo = useMemo(
    () =>
      limites
        ? L.latLngBounds([limites[1], limites[0]], [limites[3], limites[2]])
        : limitesDasAreas(areas),
    [limites, areas],
  );
  const temAlvo = Boolean(alvo);
  useEffect(() => {
    if (alvo) enquadrar(mapa, alvo, { margem: limites ? 0 : 16 });
    // Só na primeira vez que há alvo: depois, a vista é de quem ajusta a carta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapa, temAlvo]);
  return null;
}

/** Avisa a vista atual (para o mapa de situação) e quando os blocos à vista terminaram. */
function Observador({
  aoMover,
  aoCarregar,
}: {
  aoMover: (limites: L.LatLngBounds) => void;
  aoCarregar: () => void;
}) {
  const mapa = useMap();
  useMapEvents({ moveend: () => aoMover(mapa.getBounds()) });
  useEffect(() => {
    aoMover(mapa.getBounds());
    let ativo = true;
    function conferir() {
      if (!ativo) return;
      let carregando = false;
      mapa.eachLayer((camada) => {
        if (camada instanceof L.TileLayer && camada.isLoading()) carregando = true;
      });
      if (carregando) window.setTimeout(conferir, 250);
      else aoCarregar();
    }
    // A primeira leva de blocos só começa depois do enquadramento.
    const espera = window.setTimeout(conferir, 600);
    return () => {
      ativo = false;
      window.clearTimeout(espera);
    };
  }, [mapa, aoMover, aoCarregar]);
  return null;
}

export interface MapaDaCartaProps {
  areas: FeatureArea[];
  locais: FeatureEstabelecimento[];
  municipio?: Municipio;
  limites: Caixa | null;
  aoMover: (limites: L.LatLngBounds) => void;
  aoCarregar: () => void;
}

/**
 * O mapa da carta: as mesmas camadas da tela Mapa, sem interruptores nem consulta, com a
 * gratícula ligada, a escala gráfica e o norte. Arrasta e aproxima na tela, para ajustar a vista
 * antes de imprimir; o zoom some na impressão.
 */
export function MapaDaCarta({
  areas,
  locais,
  municipio,
  limites,
  aoMover,
  aoCarregar,
}: MapaDaCartaProps) {
  const ordenadas = useMemo(() => ordemDeDesenho(areas), [areas]);
  return (
    <MapContainer
      center={CENTRO_JACAREI}
      zoom={ZOOM_INICIAL}
      zoomSnap={0.25}
      zoomControl={false}
      attributionControl={false}
      className="h-full w-full"
      ref={(instancia) => {
        instancia?.getContainer().setAttribute('aria-label', 'Mapa da carta');
      }}
    >
      <DefinicoesHachurasDoMapa />
      <PanesDoMapa />
      <FundoDoMapa temaFixo="claro" />
      <Graticula />
      {municipio ? (
        <GeoJSON
          data={municipio}
          style={ESTILO_MUNICIPIO}
          pane="municipio"
          attribution={CREDITO_MUNICIPIO}
        />
      ) : null}
      {ordenadas.length ? (
        <GeoJSON
          key={`areas-${ordenadas.map((a) => a.properties.id).join(',')}`}
          data={colecao(ordenadas)}
          pane="areas"
          attribution={CREDITO_DADOS}
          interactive={false}
          style={(feature) => {
            const p = (feature as FeatureArea | undefined)?.properties;
            return { ...estiloArea(p?.classes ?? [], p?.id), interactive: false };
          }}
        />
      ) : null}
      <RotulosDasAreas areas={ordenadas} />
      {locais.length ? (
        <GeoJSON
          key={`locais-${locais.length}`}
          data={colecao(locais)}
          attribution={CREDITO_DADOS}
          pointToLayer={(feature, posicao) =>
            L.marker(posicao, {
              interactive: false,
              keyboard: false,
              icon: L.divIcon({
                className: 'icone-local',
                html: htmlMarcador((feature as FeatureEstabelecimento).properties.tipo),
                iconSize: [TAMANHO_MARCADOR, TAMANHO_MARCADOR],
              }),
            })
          }
        />
      ) : null}
      <Enquadramento limites={limites} areas={areas} />
      <Observador aoMover={aoMover} aoCarregar={aoCarregar} />
      <FaixaDeZoom />
      <AjusteDeTamanho />
      <ZoomControl position="topleft" zoomInTitle="Aproximar" zoomOutTitle="Afastar" />
      <Norte posicao="topright" />
      <ScaleControl position="bottomleft" imperial={false} maxWidth={160} />
      {/* As fontes embaixo da escala, no mesmo canto (global.css): na folha, a atribuição ocupa
          quase a largura toda e cobriria a escala no canto oposto. */}
      <AttributionControl position="bottomleft" />
    </MapContainer>
  );
}
