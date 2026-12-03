import L, { type Map as MapaLeaflet, type PathOptions } from 'leaflet';
import { useEffect, useMemo, useRef } from 'react';
import { GeoJSON, MapContainer, useMap } from 'react-leaflet';
import type {
  FeatureArea,
  FeatureEstabelecimento,
  Municipio,
  ResultadoOperacao,
} from '../api/esquemas';
import { DefinicoesHachurasDoMapa } from '../componentes/Hachuras';
import { preenchimentoMapa } from '../componentes/padroes-hachura';
import { ROTULO_TIPO, TIPOS } from '../dominio/classes';
import { AjusteDeTamanho } from '../mapa/AjusteDeTamanho';
import { AmostraLinha, AmostraPreenchimento, SimboloLocal } from '../mapa/AmostrasDoMapa';
import { ControlesDoMapa } from '../mapa/ControlesDoMapa';
import { enquadrar } from '../mapa/enquadramento';
import {
  CENTRO_JACAREI,
  CREDITO_DADOS,
  CREDITO_MUNICIPIO,
  ESTILO_MUNICIPIO,
  htmlMarcador,
  ordemDeDesenho,
  TAMANHO_MARCADOR,
  ZOOM_INICIAL,
  ZOOM_MINIMO,
} from '../mapa/estilos';
import { FaixaDeZoom } from '../mapa/FaixaDeZoom';
import { FundoDoMapa } from '../mapa/FundoDoMapa';
import { limitesDasAreas, limitesDoMunicipio, pontoDoRotulo } from '../mapa/geometria';
import { GrupoDaLegenda, LegendaDoMapa, LinhaDaLegenda } from '../mapa/LegendaDoMapa';
import { PanesDoMapa } from '../mapa/PanesDoMapa';
import { escaparHtml } from '../utilitarios/html';

type Papel = 'A' | 'B';

const ESTILO: Record<Papel, PathOptions> = {
  A: {
    color: 'var(--mapa-tinta)',
    weight: 2,
    fillColor: preenchimentoMapa('a'),
    fillOpacity: 1,
    className: 'conjunto-a',
  },
  B: {
    color: 'var(--mapa-tinta)',
    weight: 2,
    fillColor: preenchimentoMapa('b'),
    fillOpacity: 1,
    dashArray: '8 5',
    className: 'conjunto-b',
  },
};
const ESTILO_RESULTADO: PathOptions = {
  color: 'var(--mapa-resultado)',
  weight: 3,
  fillColor: 'var(--mapa-resultado)',
  fillOpacity: 0.38,
  interactive: false,
  className: 'resultado',
};

export interface MapaOperacaoProps {
  areaA?: FeatureArea;
  areaB?: FeatureArea;
  resultado?: ResultadoOperacao;
  estabelecimentos?: FeatureEstabelecimento[];
  municipio?: Municipio;
}

/**
 * A e B como letras, no ponto de rótulo de cada área (o mais afastado das bordas da parte
 * visível, calculado no backend), e não no centroide, que pode cair fora de um polígono côncavo
 * ou dentro da outra área.
 */
function LetrasDosConjuntos({ areas }: { areas: Array<[Papel, FeatureArea]> }) {
  const mapa = useMap();
  useEffect(() => {
    const camada = L.layerGroup(
      areas.map(([papel, area]) =>
        L.marker(pontoDoRotulo(area), {
          pane: 'letras',
          interactive: false,
          keyboard: false,
          icon: L.divIcon({
            className: 'icone-rotulo',
            html: `<span class="rotulo-conjunto notacao">${papel}</span>`,
            iconSize: [12, 12],
          }),
        }),
      ),
    ).addTo(mapa);
    return () => {
      camada.remove();
    };
  }, [mapa, areas]);
  return null;
}

function LegendaOperacao() {
  return (
    <LegendaDoMapa>
      <GrupoDaLegenda titulo="Conjuntos">
        <LinhaDaLegenda
          amostra={
            <AmostraPreenchimento
              cor={preenchimentoMapa('a')}
              opacidade={1}
              contorno="var(--mapa-tinta)"
            />
          }
          rotulo="A"
          detalhe="traço contínuo, hachura para a direita"
        />
        <LinhaDaLegenda
          amostra={
            <AmostraPreenchimento
              cor={preenchimentoMapa('b')}
              opacidade={1}
              contorno="var(--mapa-tinta)"
            />
          }
          rotulo="B"
          detalhe="traço interrompido, hachura para a esquerda"
        />
        <LinhaDaLegenda
          amostra={<AmostraPreenchimento cor="var(--mapa-resultado)" opacidade={0.38} />}
          rotulo="Resultado da operação"
        />
      </GrupoDaLegenda>
      <GrupoDaLegenda titulo="Locais do resultado">
        {TIPOS.map((tipo) => (
          <LinhaDaLegenda
            key={tipo}
            amostra={<SimboloLocal tipo={tipo} />}
            rotulo={ROTULO_TIPO[tipo]}
          />
        ))}
      </GrupoDaLegenda>
      <GrupoDaLegenda titulo="Limites">
        <LinhaDaLegenda
          amostra={<AmostraLinha tracejado="12 5 2 5" cor="var(--mapa-universo)" />}
          rotulo="Limite do município (U)"
        />
      </GrupoDaLegenda>
    </LegendaDoMapa>
  );
}

/** O mapa da operação: A e B com as hachuras do diagrama de Venn e o resultado pintado. */
export function MapaOperacao({
  areaA,
  areaB,
  resultado,
  estabelecimentos = [],
  municipio,
}: MapaOperacaoProps) {
  const mapa = useRef<MapaLeaflet | null>(null);
  const idA = areaA?.properties.id;
  const idB = areaB?.properties.id;

  /* A e B numa coleção só, da maior para a menor: a menor fica por cima e recebe o clique, seja
     ela A ou B. */
  const conjuntos = useMemo(() => {
    const papeis = new Map<FeatureArea, Papel>();
    if (areaA) papeis.set(areaA, 'A');
    if (areaB && areaB !== areaA) papeis.set(areaB, 'B');
    return ordemDeDesenho([...papeis.keys()]).map(
      (area) => [papeis.get(area)!, area] as [Papel, FeatureArea],
    );
  }, [areaA, areaB]);

  useEffect(() => {
    const limites = limitesDasAreas(conjuntos.map(([, area]) => area));
    if (limites && mapa.current) enquadrar(mapa.current, limites, { margem: 40 });
    // Só quando as áreas escolhidas mudam, não a cada recarga.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idA, idB]);

  const dentro = new Set(resultado?.estabelecimentos ?? []);
  const selecionados = estabelecimentos.filter((e) => dentro.has(e.properties.id));
  const papelDe = new Map(conjuntos.map(([papel, area]) => [area.properties.id, papel]));

  return (
    <MapContainer
      ref={(instancia) => {
        if (instancia && !mapa.current) {
          mapa.current = instancia;
          instancia
            .getContainer()
            .setAttribute('aria-label', 'Mapa com as áreas A e B e o resultado da operação');
          const limites = limitesDasAreas(conjuntos.map(([, area]) => area));
          if (limites) enquadrar(instancia, limites, { margem: 40 });
        }
      }}
      center={CENTRO_JACAREI}
      zoom={ZOOM_INICIAL}
      minZoom={ZOOM_MINIMO}
      className="h-full w-full"
      zoomControl={false}
    >
      <DefinicoesHachurasDoMapa />
      <PanesDoMapa />
      <FundoDoMapa />
      {municipio ? (
        <GeoJSON
          data={municipio}
          style={ESTILO_MUNICIPIO}
          pane="municipio"
          attribution={CREDITO_MUNICIPIO}
        />
      ) : null}
      {conjuntos.length ? (
        <GeoJSON
          key={`conjuntos-${idA}-${idB}`}
          data={
            {
              type: 'FeatureCollection',
              features: conjuntos.map(([, area]) => area),
            } as GeoJSON.FeatureCollection
          }
          pane="areas"
          attribution={CREDITO_DADOS}
          style={(feature) => ESTILO[papelDe.get((feature as FeatureArea).properties.id) ?? 'A']}
          onEachFeature={(feature, camada) => {
            const area = feature as FeatureArea;
            const papel = papelDe.get(area.properties.id) ?? 'A';
            camada.bindPopup(`<strong>${papel}:</strong> ${escaparHtml(area.properties.nome)}`);
          }}
        />
      ) : null}
      <LetrasDosConjuntos areas={conjuntos} />
      {resultado?.geometria ? (
        <GeoJSON
          key={`r-${resultado.operacao}-${idA}-${idB}-${resultado.area_km2}`}
          data={resultado.geometria}
          style={ESTILO_RESULTADO}
          pane="destaque"
        />
      ) : null}
      <GeoJSON
        key={`e-${[...dentro].join(',')}`}
        data={{ type: 'FeatureCollection', features: selecionados } as GeoJSON.FeatureCollection}
        pointToLayer={(feature, posicao) =>
          L.marker(posicao, {
            keyboard: false,
            icon: L.divIcon({
              className: 'icone-local',
              html: htmlMarcador((feature as FeatureEstabelecimento).properties.tipo),
              iconSize: [TAMANHO_MARCADOR, TAMANHO_MARCADOR],
            }),
          })
        }
        onEachFeature={(feature, camada) => {
          const p = (feature as FeatureEstabelecimento).properties;
          camada.bindTooltip(`<strong>${escaparHtml(p.nome)}</strong><br>${ROTULO_TIPO[p.tipo]}`, {
            className: 'rotulo-mapa',
            direction: 'top',
            offset: [0, -10],
          });
        }}
      />
      <FaixaDeZoom />
      <AjusteDeTamanho />
      <ControlesDoMapa
        limitesDasAreas={limitesDasAreas(conjuntos.map(([, area]) => area))}
        limitesDoMunicipio={limitesDoMunicipio(municipio)}
      />
      <LegendaOperacao />
    </MapContainer>
  );
}
