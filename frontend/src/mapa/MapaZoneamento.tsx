import L, { type Map as MapaLeaflet } from 'leaflet';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { GeoJSON, MapContainer, Marker, useMapEvents } from 'react-leaflet';
import type {
  ColecaoSobreposicoes,
  FeatureArea,
  FeatureEstabelecimento,
  Municipio,
} from '../api/esquemas';
import { AjusteDeTamanho } from './AjusteDeTamanho';
import { ControlesDoMapa } from './ControlesDoMapa';
import { descreverClasses, ROTULO_TIPO } from '../dominio/classes';
import { formatarNumero } from '../utilitarios/formatar';
import { escaparHtml } from '../utilitarios/html';
import {
  CENTRO_JACAREI,
  ESTILO_MUNICIPIO,
  ESTILO_SOBREPOSICAO,
  estiloArea,
  htmlMarcador,
  ZOOM_INICIAL,
} from './estilos';
import { FundoDoMapa } from './FundoDoMapa';

export interface CamadasVisiveis {
  municipio: boolean;
  areas: boolean;
  sobreposicoes: boolean;
  estabelecimentos: boolean;
}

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
  children?: ReactNode;
}

const ICONE_CONSULTA = L.divIcon({
  className: '',
  html: '<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><circle cx="16" cy="16" r="9" fill="none" stroke="var(--superficie)" stroke-width="5"/><circle cx="16" cy="16" r="9" fill="none" stroke="var(--tinta)" stroke-width="2.5"/><path d="M16 1v8M16 23v8M1 16h8M23 16h8" stroke="var(--tinta)" stroke-width="2.5"/></svg>',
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
   função de estilo, e o react-leaflet reaplicaria o estilo de todas as áreas. */
const SEM_DESTAQUE: readonly number[] = [];

function realcar(marcador: L.Marker, destacado: boolean) {
  marcador
    .getElement()
    ?.querySelector('.marcador-estabelecimento')
    ?.classList.toggle('destacado', destacado);
  marcador.setZIndexOffset(destacado ? 1000 : 0);
}

function rotuloArea(feature: FeatureArea): string {
  const p = feature.properties;
  return `<strong>${escaparHtml(p.nome)}</strong><br>${escaparHtml(descreverClasses(p.classes))}`;
}

/** O mapa de Jacareí com as camadas do zoneamento: U, áreas, sobreposições e estabelecimentos. */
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
  pontoConsulta,
  aoClicar,
  aoClicarEstabelecimento,
  estabelecimentoDestacado = null,
  aoCriar,
  cursorDeMira = false,
  rotulo,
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

  const estilo = useCallback(
    (feature?: GeoJSON.Feature) => {
      const p = (feature as FeatureArea | undefined)?.properties;
      return estiloArea(p?.classes ?? [], p ? destacadas.includes(p.id) : false);
    },
    [destacadas],
  );

  return (
    <MapContainer
      ref={registrar}
      center={CENTRO_JACAREI}
      zoom={ZOOM_INICIAL}
      className="h-full w-full"
      zoomControl={false}
    >
      <FundoDoMapa />
      {camadas.municipio && municipio ? (
        <GeoJSON data={municipio} style={ESTILO_MUNICIPIO} />
      ) : null}
      {camadas.areas ? (
        <GeoJSON
          key={`areas-${versaoAreas}`}
          data={{ type: 'FeatureCollection', features: areas } as GeoJSON.FeatureCollection}
          style={estilo}
          onEachFeature={(feature, camada) => {
            camada.bindTooltip(rotuloArea(feature as FeatureArea), {
              sticky: true,
              className: 'rotulo-mapa',
            });
          }}
        />
      ) : null}
      {camadas.sobreposicoes && sobreposicoes ? (
        <GeoJSON
          key={`sobreposicoes-${versaoSobreposicoes}`}
          data={sobreposicoes as GeoJSON.FeatureCollection}
          style={ESTILO_SOBREPOSICAO}
          onEachFeature={(feature, camada) => {
            const p = (feature as ColecaoSobreposicoes['features'][number]).properties;
            camada.bindTooltip(
              `<span class="notacao">${escaparHtml(p.nome_1)} ∩ ${escaparHtml(p.nome_2)}</span><br>${formatarNumero(p.area_m2 / 10_000)} ha`,
              { sticky: true, className: 'rotulo-mapa' },
            );
          }}
        />
      ) : null}
      {camadas.estabelecimentos ? (
        <GeoJSON
          key={`estabelecimentos-${versaoEstabelecimentos}`}
          data={
            { type: 'FeatureCollection', features: estabelecimentos } as GeoJSON.FeatureCollection
          }
          pointToLayer={(feature, posicao) => {
            const { id, tipo } = (feature as FeatureEstabelecimento).properties;
            const marcador = L.marker(posicao, {
              keyboard: false,
              /* O clique segue para o mapa, com a posição do marcador: consulta o ponto, marca o
                 vértice do desenho ou posiciona o estabelecimento novo. */
              bubblingMouseEvents: true,
              icon: L.divIcon({ className: '', html: htmlMarcador(tipo), iconSize: [22, 22] }),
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
      <AjusteDeTamanho />
      <ControlesDoMapa />
      {children}
    </MapContainer>
  );
}
