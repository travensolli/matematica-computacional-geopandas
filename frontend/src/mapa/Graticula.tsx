import L from 'leaflet';
import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import { passoDaGraticula, rotuloDaGraticula, valoresDaGraticula } from './calculo-graticula';

const ESTILO_LINHA: L.PolylineOptions = {
  pane: 'graticula',
  color: 'var(--mapa-tinta)',
  weight: 0.8,
  opacity: 0.45,
  interactive: false,
  className: 'graticula',
};

function rotulo(texto: string, lado: 'topo' | 'esquerda', posicao: L.LatLngExpression) {
  return L.marker(posicao, {
    pane: 'rotulos',
    interactive: false,
    keyboard: false,
    icon: L.divIcon({
      className: `icone-graticula graticula-${lado}`,
      html: `<span>${texto}</span>`,
      iconSize: [0, 0],
    }),
  });
}

/**
 * Meridianos e paralelos (3.6.6), desligados por padrão. Redesenhados ao fim de cada movimento,
 * com o passo que deixa poucas linhas na vista e os valores na borda de cima (longitude) e na da
 * esquerda (latitude), como na moldura de uma carta.
 */
export function Graticula() {
  const mapa = useMap();

  useEffect(() => {
    const camada = L.layerGroup().addTo(mapa);

    function desenhar() {
      camada.clearLayers();
      const vista = mapa.getBounds();
      const [oeste, leste, sul, norte] = [
        vista.getWest(),
        vista.getEast(),
        vista.getSouth(),
        vista.getNorth(),
      ];
      const passo = passoDaGraticula(Math.max(leste - oeste, norte - sul));
      // Os rótulos ficam um pouco para dentro da borda, para não encostar no canto do mapa.
      const tamanho = mapa.getSize();
      const dentro = mapa.containerPointToLatLng([10, 10]);
      for (const lng of valoresDaGraticula(oeste, leste, passo)) {
        L.polyline(
          [
            [sul, lng],
            [norte, lng],
          ],
          ESTILO_LINHA,
        ).addTo(camada);
        rotulo(rotuloDaGraticula(lng, 'lng'), 'topo', [dentro.lat, lng]).addTo(camada);
      }
      for (const lat of valoresDaGraticula(sul, norte, passo)) {
        L.polyline(
          [
            [lat, oeste],
            [lat, leste],
          ],
          ESTILO_LINHA,
        ).addTo(camada);
        if (mapa.latLngToContainerPoint([lat, oeste]).y < tamanho.y - 40) {
          rotulo(rotuloDaGraticula(lat, 'lat'), 'esquerda', [lat, dentro.lng]).addTo(camada);
        }
      }
    }

    desenhar();
    mapa.on('moveend', desenhar);
    return () => {
      mapa.off('moveend', desenhar);
      camada.remove();
    };
  }, [mapa]);

  return null;
}
