import L, { type Map as MapaLeaflet } from 'leaflet';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { GeoJSON, MapContainer, Marker, useMapEvents } from 'react-leaflet';
import type {
  ColecaoSobreposicoes,
  FeatureArea,
  FeatureEstabelecimento,
  Municipio,
} from '../api/esquemas';
import { DefinicoesHachurasDoMapa } from '../componentes/Hachuras';
import { descreverClasses, ROTULO_TIPO } from '../dominio/classes';
import { formatarNumero } from '../utilitarios/formatar';
import { escaparHtml } from '../utilitarios/html';
import { AjusteDeTamanho } from './AjusteDeTamanho';
import { areaVisivel, type CamadasVisiveis } from './camadas';
import { ControlesDoMapa } from './ControlesDoMapa';
import {
  CENTRO_JACAREI,
  CREDITO_DADOS,
  CREDITO_MUNICIPIO,
  ESTILO_MUNICIPIO,
  ESTILO_SOBREPOSICAO,
  estiloArea,
  estilosDestaque,
  htmlMarcador,
  ordemDeDesenho,
  TAMANHO_MARCADOR,
  ZOOM_INICIAL,
  ZOOM_MINIMO,
} from './estilos';
import { FaixaDeZoom } from './FaixaDeZoom';
import { FundoDoMapa } from './FundoDoMapa';
import { limitesDasAreas, limitesDoMunicipio } from './geometria';
import { Graticula } from './Graticula';
import { PanesDoMapa } from './PanesDoMapa';
import { RotulosDasAreas } from './RotulosDasAreas';

export type { CamadasVisiveis } from './camadas';

export interface MapaZoneamentoProps {
  areas?: FeatureArea[];
  /** Muda quando as áreas são recarregadas, para o Leaflet redesenhar a camada. */
  versaoAreas?: number;
  estabelecimentos?: FeatureEstabelecimento[];
  versaoEstabelecimentos?: number;
  sobreposicoes?: ColecaoSobreposicoes;
  /** Versão da própria consulta das sobreposições, que pode chegar antes ou depois das áreas. */
  versaoSobreposicoes?: number;
  municipio?: Municipio;
  camadas: CamadasVisiveis;
  destacadas?: readonly number[];
  /** A área escolhida na lista: o nome dela vence na colisão de rótulos. */
  selecionada?: number | null;
  pontoConsulta?: { lat: number; lng: number } | null;
  aoClicar?: (lat: number, lng: number) => void;
  /** O clique no marcador chama esta função e segue para o mapa, que recebe a posição exata. */
  aoClicarEstabelecimento?: (id: number) => void;
  /** Marcador realçado, o mesmo item destacado na lista do painel. */
  estabelecimentoDestacado?: number | null;
  aoCriar?: (mapa: MapaLeaflet) => void;
  /** Cursor em cruz quando o clique no mapa marca algo. */
  cursorDeMira?: boolean;
  rotulo: string;
  /** A legenda, montada pela página, que guarda o estado das camadas. */
  legenda?: ReactNode;
  children?: ReactNode;
}

const ICONE_CONSULTA = L.divIcon({
  className: 'icone-consulta',
  html: '<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><circle cx="16" cy="16" r="9" fill="none" stroke="var(--mapa-halo)" stroke-width="5"/><circle cx="16" cy="16" r="9" fill="none" stroke="var(--mapa-tinta)" stroke-width="2.5"/><path d="M16 1v8M16 23v8M1 16h8M23 16h8" stroke="var(--mapa-tinta)" stroke-width="2.5"/></svg>',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

function OuvinteDeClique({ aoClicar }: { aoClicar?: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(evento) {
      aoClicar?.(evento.latlng.lat, evento.latlng.lng);
    },
  });
  return null;
}

/* Constante, e não `[]` no padrão do parâmetro: uma lista nova a cada renderização recriaria a
   camada de destaque a cada tecla digitada no painel. */
const SEM_DESTAQUE: readonly number[] = [];

function realcar(marcador: L.Marker, destacado: boolean) {
  marcador.getElement()?.querySelector('.marcador-local')?.classList.toggle('destacado', destacado);
  marcador.setZIndexOffset(destacado ? 1000 : 0);
}

function rotuloArea(feature: FeatureArea): string {
  const p = feature.properties;
  return `<strong>${escaparHtml(p.nome)}</strong><br>${escaparHtml(descreverClasses(p.classes))}`;
}

const colecao = (features: readonly GeoJSON.Feature[]) =>
  ({ type: 'FeatureCollection', features }) as GeoJSON.FeatureCollection;

/** O mapa de Jacareí com as camadas do zoneamento: U, áreas, sobreposições e locais. */
export function MapaZoneamento({
  areas = [],
  versaoAreas = 0,
  estabelecimentos = [],
  versaoEstabelecimentos = 0,
  sobreposicoes,
  versaoSobreposicoes = 0,
  municipio,
  camadas,
  destacadas = SEM_DESTAQUE,
  selecionada = null,
  pontoConsulta,
  aoClicar,
  aoClicarEstabelecimento,
  estabelecimentoDestacado = null,
  aoCriar,
  cursorDeMira = false,
  rotulo,
  legenda,
  children,
}: MapaZoneamentoProps) {
  const mapa = useRef<MapaLeaflet | null>(null);
  const [instancia, setInstancia] = useState<MapaLeaflet | null>(null);
  /* Os marcadores são criados pelo Leaflet, fora do React: as funções e o destaque atuais ficam
     em refs, lidos no momento do clique ou da criação. */
  const clicarEstabelecimento = useRef(aoClicarEstabelecimento);
  const destacado = useRef(estabelecimentoDestacado);
  const marcadores = useRef(new Map<number, L.Marker>());
  useEffect(() => {
    clicarEstabelecimento.current = aoClicarEstabelecimento;
    destacado.current = estabelecimentoDestacado;
  }, [aoClicarEstabelecimento, estabelecimentoDestacado]);

  const registrar = useCallback(
    (novo: MapaLeaflet | null) => {
      if (!novo || mapa.current === novo) return;
      mapa.current = novo;
      novo.getContainer().setAttribute('aria-label', rotulo);
      setInstancia(novo);
      aoCriar?.(novo);
    },
    [aoCriar, rotulo],
  );

  /* A classe é a do próprio Leaflet: a regra dele vem depois da do cursor de arrastar e a vence.
     Uma classe utilitária do Tailwind, numa camada de menor prioridade, perderia. O efeito depende
     da instância porque o mapa só existe depois da primeira renderização. */
  useEffect(() => {
    instancia?.getContainer().classList.toggle('leaflet-crosshair', cursorDeMira);
  }, [instancia, cursorDeMira]);

  useEffect(() => {
    for (const [id, marcador] of marcadores.current) {
      realcar(marcador, id === estabelecimentoDestacado);
    }
  }, [estabelecimentoDestacado]);

  /* Só as classes ligadas na legenda, da maior para a menor: as menores ficam por cima e recebem
     o clique e a dica. */
  const visiveis = useMemo(
    () => ordemDeDesenho(areas.filter((a) => areaVisivel(camadas, a.properties.classes))),
    [areas, camadas],
  );
  const chaveVisiveis = visiveis.map((a) => a.properties.id).join(',');
  const emDestaque = useMemo(
    () => visiveis.filter((a) => destacadas.includes(a.properties.id)),
    [visiveis, destacadas],
  );
  const locais = useMemo(
    () => estabelecimentos.filter((e) => camadas.tipos[e.properties.tipo]),
    [estabelecimentos, camadas.tipos],
  );
  const chaveLocais = Object.entries(camadas.tipos)
    .filter(([, ligado]) => ligado)
    .map(([tipo]) => tipo)
    .join(',');
  const enquadramentos = useMemo(
    () => ({
      limitesDasAreas: limitesDasAreas(areas),
      limitesDoMunicipio: limitesDoMunicipio(municipio),
    }),
    [areas, municipio],
  );

  return (
    <MapContainer
      ref={registrar}
      center={CENTRO_JACAREI}
      zoom={ZOOM_INICIAL}
      minZoom={ZOOM_MINIMO}
      className="h-full w-full"
      zoomControl={false}
    >
      <DefinicoesHachurasDoMapa />
      <PanesDoMapa />
      <FundoDoMapa />
      {camadas.graticula ? <Graticula /> : null}
      {camadas.municipio && municipio ? (
        <GeoJSON
          data={municipio}
          style={ESTILO_MUNICIPIO}
          pane="municipio"
          attribution={CREDITO_MUNICIPIO}
        />
      ) : null}
      {visiveis.length ? (
        <GeoJSON
          key={`areas-${versaoAreas}-${chaveVisiveis}`}
          data={colecao(visiveis)}
          pane="areas"
          attribution={CREDITO_DADOS}
          style={(feature) => {
            const p = (feature as FeatureArea | undefined)?.properties;
            return estiloArea(p?.classes ?? [], p?.id);
          }}
          onEachFeature={(feature, camada) => {
            camada.bindTooltip(rotuloArea(feature as FeatureArea), {
              sticky: true,
              className: 'rotulo-mapa',
            });
          }}
        />
      ) : null}
      {emDestaque.map((area) =>
        estilosDestaque(area.properties.classes).map((estilo, indice) => (
          <GeoJSON
            key={`destaque-${area.properties.id}-${indice}-${versaoAreas}`}
            data={area}
            pane="destaque"
            style={estilo}
          />
        )),
      )}
      {camadas.sobreposicoes && sobreposicoes ? (
        <GeoJSON
          key={`sobreposicoes-${versaoSobreposicoes}`}
          data={sobreposicoes as GeoJSON.FeatureCollection}
          style={ESTILO_SOBREPOSICAO}
          pane="sobreposicoes"
          onEachFeature={(feature, camada) => {
            const p = (feature as ColecaoSobreposicoes['features'][number]).properties;
            camada.bindTooltip(
              `<span class="notacao">${escaparHtml(p.nome_1)} ∩ ${escaparHtml(p.nome_2)}</span><br>${formatarNumero(p.area_m2 / 10_000)} ha`,
              { sticky: true, className: 'rotulo-mapa' },
            );
          }}
        />
      ) : null}
      {camadas.rotulos ? <RotulosDasAreas areas={visiveis} selecionada={selecionada} /> : null}
      {locais.length ? (
        <GeoJSON
          key={`locais-${versaoEstabelecimentos}-${chaveLocais}`}
          data={colecao(locais)}
          attribution={CREDITO_DADOS}
          pointToLayer={(feature, posicao) => {
            const { id, tipo } = (feature as FeatureEstabelecimento).properties;
            const marcador = L.marker(posicao, {
              keyboard: false,
              /* O clique segue para o mapa, com a posição do marcador: consulta o ponto, marca o
                 vértice do desenho ou posiciona o local novo. */
              bubblingMouseEvents: true,
              icon: L.divIcon({
                className: 'icone-local',
                html: htmlMarcador(tipo),
                iconSize: [TAMANHO_MARCADOR, TAMANHO_MARCADOR],
              }),
            });
            marcador.on('add', () => realcar(marcador, id === destacado.current));
            marcadores.current.set(id, marcador);
            return marcador;
          }}
          onEachFeature={(feature, camada) => {
            const p = (feature as FeatureEstabelecimento).properties;
            camada.on('click', () => clicarEstabelecimento.current?.(p.id));
            camada.bindTooltip(
              `<strong>${escaparHtml(p.nome)}</strong><br>${ROTULO_TIPO[p.tipo]}`,
              {
                className: 'rotulo-mapa',
                direction: 'top',
                offset: [0, -10],
              },
            );
          }}
        />
      ) : null}
      {pontoConsulta ? (
        <Marker
          position={[pontoConsulta.lat, pontoConsulta.lng]}
          icon={ICONE_CONSULTA}
          keyboard={false}
          interactive={false}
        />
      ) : null}
      <OuvinteDeClique aoClicar={aoClicar} />
      <FaixaDeZoom />
      <AjusteDeTamanho />
      <ControlesDoMapa {...enquadramentos} />
      {legenda}
      {children}
    </MapContainer>
  );
}
