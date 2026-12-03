import L from 'leaflet';
import { useEffect, useMemo, useRef } from 'react';
import { GeoJSON, useMap } from 'react-leaflet';
import type { FeatureEstabelecimento } from '../api/esquemas';
import { ROTULO_TIPO } from '../dominio/classes';
import { escaparHtml } from '../utilitarios/html';
import { CREDITO_DADOS, htmlMarcador, TAMANHO_MARCADOR } from './estilos';
import { type OpcoesResidencia, raioDaResidencia, SimboloResidencia } from './SimboloResidencia';

export interface CamadaEstabelecimentosProps {
  locais: readonly FeatureEstabelecimento[];
  /** Muda quando a camada precisa ser recriada: os locais foram recarregados ou filtrados. */
  chave: string;
  /** O clique no marcador chama esta função e segue para o mapa, que recebe a posição exata. */
  aoClicar?: (id: number) => void;
  /** Marcador realçado, o mesmo item destacado na lista do painel. */
  destacado?: number | null;
}

type CamadaDeLocal = L.Marker | SimboloResidencia;

type CoresResidencia = Pick<OpcoesResidencia, 'fillColor' | 'color' | 'corIcone' | 'corTinta'>;

/** As cores do mapa, lidas uma vez por contêiner e relidas quando o fundo ou o tema mudam. */
const CORES = new WeakMap<HTMLElement, CoresResidencia>();

/** O canvas não lê variáveis CSS: as cores saem das variáveis do mapa (--mapa-*, tokens.css). */
function coresDoMapa(elemento: HTMLElement): CoresResidencia {
  let cores = CORES.get(elemento);
  if (!cores) {
    const estilo = getComputedStyle(elemento);
    const ler = (variavel: string, padrao: string) =>
      estilo.getPropertyValue(variavel).trim() || padrao;
    cores = {
      fillColor: ler('--mapa-residencial', '#e8b730'),
      color: ler('--mapa-halo', '#ffffff'),
      corIcone: ler('--mapa-icone-residencia', '#14212b'),
      corTinta: ler('--mapa-tinta', '#14212b'),
    };
    CORES.set(elemento, cores);
  }
  return cores;
}

function estiloResidencia(elemento: HTMLElement, destacado: boolean): OpcoesResidencia {
  return { radius: raioDaResidencia(destacado), ...coresDoMapa(elemento), destacado };
}

function realcar(camada: CamadaDeLocal, destacado: boolean, elemento: HTMLElement) {
  if (camada instanceof SimboloResidencia) {
    const estilo = estiloResidencia(elemento, destacado);
    camada.setRadius(raioDaResidencia(destacado));
    camada.setStyle(estilo);
    if (destacado) camada.bringToFront();
    return;
  }
  camada.getElement()?.querySelector('.marcador-local')?.classList.toggle('destacado', destacado);
  camada.setZIndexOffset(destacado ? 1000 : 0);
}

const colecao = (features: readonly GeoJSON.Feature[]) =>
  ({ type: 'FeatureCollection', features }) as GeoJSON.FeatureCollection;

/**
 * Os locais como marcadores com o símbolo do tipo e o nome na dica, iguais no Mapa e em Operações.
 * As residências, que são milhares (Overture Maps), viram pontos no canvas: um marcador HTML para
 * cada uma travaria o mapa. Fora da ordem do Tab: a lista do painel é o caminho do teclado.
 */
export function CamadaEstabelecimentos({
  locais,
  chave,
  aoClicar,
  destacado = null,
}: CamadaEstabelecimentosProps) {
  /* Os marcadores são criados pelo Leaflet, fora do React: a função e o destaque atuais ficam em
     refs, lidos no momento do clique ou da criação. */
  const clicar = useRef(aoClicar);
  const destaque = useRef(destacado);
  const marcadores = useRef(new Map<number, CamadaDeLocal>());
  const mapa = useMap();
  const canvas = useMemo(() => L.canvas({ padding: 0.5 }), []);
  useEffect(() => {
    clicar.current = aoClicar;
    destaque.current = destacado;
  }, [aoClicar, destacado]);

  useEffect(() => {
    for (const [id, marcador] of marcadores.current) {
      realcar(marcador, id === destacado, mapa.getContainer());
    }
  }, [destacado, mapa]);

  /* Ao trocar o fundo (o tom do mapa) ou o tema, as residências são repintadas com as cores
     novas. */
  useEffect(() => {
    const elemento = mapa.getContainer();
    const repintar = () => {
      CORES.delete(elemento);
      for (const [id, camada] of marcadores.current) {
        if (camada instanceof SimboloResidencia) {
          camada.setStyle(estiloResidencia(elemento, id === destaque.current));
        }
      }
    };
    const observador = new MutationObserver(repintar);
    observador.observe(elemento, { attributes: true, attributeFilter: ['data-fundo-tom'] });
    observador.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observador.disconnect();
  }, [mapa]);

  if (!locais.length) return null;
  return (
    <GeoJSON
      key={chave}
      data={colecao(locais)}
      attribution={CREDITO_DADOS}
      pointToLayer={(feature, posicao) => {
        const { id, tipo } = (feature as FeatureEstabelecimento).properties;
        if (tipo === 'residencia') {
          const ponto = new SimboloResidencia(posicao, {
            renderer: canvas,
            bubblingMouseEvents: true,
            ...estiloResidencia(mapa.getContainer(), id === destaque.current),
          });
          ponto.on('remove', () => {
            if (marcadores.current.get(id) === ponto) marcadores.current.delete(id);
          });
          marcadores.current.set(id, ponto);
          return ponto;
        }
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
        marcador.on('add', () => realcar(marcador, id === destaque.current, mapa.getContainer()));
        marcador.on('remove', () => {
          if (marcadores.current.get(id) === marcador) marcadores.current.delete(id);
        });
        marcadores.current.set(id, marcador);
        return marcador;
      }}
      onEachFeature={(feature, camada) => {
        const p = (feature as FeatureEstabelecimento).properties;
        camada.on('click', () => clicar.current?.(p.id));
        camada.bindTooltip(`<strong>${escaparHtml(p.nome)}</strong><br>${ROTULO_TIPO[p.tipo]}`, {
          className: 'rotulo-mapa',
          direction: 'top',
          offset: [0, -10],
        });
      }}
    />
  );
}
