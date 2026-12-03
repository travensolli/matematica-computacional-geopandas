import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { useMap, useMapEvents } from 'react-leaflet';
import type { FeatureArea } from '../api/esquemas';
import { escaparHtml } from '../utilitarios/html';
import { rotulosVisiveis } from './colisao';
import { pontoDoRotulo } from './geometria';

export interface RotulosDasAreasProps {
  areas: readonly FeatureArea[];
  selecionada?: number | null;
}

/**
 * Os nomes das áreas escritos no mapa, com halo, no ponto mais afastado das bordas da parte
 * visível de cada uma (calculado no backend). Não recebem clique nem foco: os nomes já estão na
 * lista do painel. Na colisão ficam o da área selecionada e os das menores (mapa/colisao.ts); os
 * outros aparecem ao aproximar. Abaixo do zoom de cidade, somem (global.css, data-faixa).
 */
export function RotulosDasAreas({ areas, selecionada = null }: RotulosDasAreasProps) {
  const mapa = useMap();
  const marcadores = useRef(new Map<number, L.Marker>());
  const tamanhos = useRef(new Map<number, { largura: number; altura: number }>());

  function arrumar() {
    const caixas = [...marcadores.current].flatMap(([id, marcador]) => {
      const elemento = marcador.getElement()?.firstElementChild as HTMLElement | null | undefined;
      if (!elemento) return [];
      let tamanho = tamanhos.current.get(id);
      if (!tamanho || tamanho.largura === 0) {
        tamanho = { largura: elemento.offsetWidth, altura: elemento.offsetHeight };
        tamanhos.current.set(id, tamanho);
      }
      const { x, y } = mapa.latLngToContainerPoint(marcador.getLatLng());
      const area = areas.find((a) => a.properties.id === id);
      return [{ id, x, y, ...tamanho, area: area ? area.properties.area_km2 : 0 }];
    });
    const visiveis = rotulosVisiveis(caixas, selecionada);
    for (const [id, marcador] of marcadores.current) {
      marcador.getElement()?.classList.toggle('rotulo-oculto', !visiveis.has(id));
    }
  }
  const arrumarAgora = useRef(arrumar);
  useEffect(() => {
    arrumarAgora.current = arrumar;
  });

  useEffect(() => {
    const camada = L.layerGroup();
    const novos = new Map<number, L.Marker>();
    for (const area of areas) {
      const { id, nome } = area.properties;
      const marcador = L.marker(pontoDoRotulo(area), {
        pane: 'rotulos',
        interactive: false,
        keyboard: false,
        /* Caixa pequena centrada no ponto; o nome, centrado nela por CSS, pode ter qualquer
           largura sem tirar a âncora do lugar. */
        icon: L.divIcon({
          className: 'icone-rotulo',
          html: `<span class="rotulo-area">${escaparHtml(nome)}</span>`,
          iconSize: [12, 12],
        }),
      });
      marcador.addTo(camada);
      novos.set(id, marcador);
    }
    camada.addTo(mapa);
    marcadores.current = novos;
    tamanhos.current.clear();
    arrumarAgora.current();
    // A fonte própria pode chegar depois e mudar a largura dos nomes.
    let ativo = true;
    void document.fonts?.ready.then(() => {
      if (!ativo) return;
      tamanhos.current.clear();
      arrumarAgora.current();
    });
    return () => {
      ativo = false;
      camada.remove();
    };
  }, [mapa, areas]);

  useEffect(() => arrumarAgora.current(), [selecionada]);

  useMapEvents({ zoomend: () => arrumarAgora.current() });

  return null;
}
