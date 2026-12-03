import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { GeoJSON } from 'react-leaflet';
import type { FeatureEstabelecimento } from '../api/esquemas';
import { ROTULO_TIPO } from '../dominio/classes';
import { escaparHtml } from '../utilitarios/html';
import { CREDITO_DADOS, htmlMarcador, TAMANHO_MARCADOR } from './estilos';

export interface CamadaEstabelecimentosProps {
  locais: readonly FeatureEstabelecimento[];
  /** Muda quando a camada precisa ser recriada: os locais foram recarregados ou filtrados. */
  chave: string;
  /** O clique no marcador chama esta função e segue para o mapa, que recebe a posição exata. */
  aoClicar?: (id: number) => void;
  /** Marcador realçado, o mesmo item destacado na lista do painel. */
  destacado?: number | null;
}

function realcar(marcador: L.Marker, destacado: boolean) {
  marcador.getElement()?.querySelector('.marcador-local')?.classList.toggle('destacado', destacado);
  marcador.setZIndexOffset(destacado ? 1000 : 0);
}

const colecao = (features: readonly GeoJSON.Feature[]) =>
  ({ type: 'FeatureCollection', features }) as GeoJSON.FeatureCollection;

/**
 * Os locais como marcadores com o símbolo do tipo e o nome na dica, iguais no Mapa e em Operações.
 * Fora da ordem do Tab: com mais de uma centena, a lista do painel é o caminho do teclado.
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
  const marcadores = useRef(new Map<number, L.Marker>());
  useEffect(() => {
    clicar.current = aoClicar;
    destaque.current = destacado;
  }, [aoClicar, destacado]);

  useEffect(() => {
    for (const [id, marcador] of marcadores.current) realcar(marcador, id === destacado);
  }, [destacado]);

  if (!locais.length) return null;
  return (
    <GeoJSON
      key={chave}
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
        marcador.on('add', () => realcar(marcador, id === destaque.current));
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
