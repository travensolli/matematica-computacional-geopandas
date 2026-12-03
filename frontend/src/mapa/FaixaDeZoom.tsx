import type L from 'leaflet';
import { useEffect } from 'react';
import { useMap, useMapEvents } from 'react-leaflet';
import { faixaDoZoom } from './generalizacao';

function aplicar(mapa: L.Map, zoom: number) {
  mapa.getContainer().dataset.faixa = faixaDoZoom(zoom);
}

/** Grava a faixa de zoom (generalizacao.ts) no contêiner a cada zoom. */
export function FaixaDeZoom() {
  const mapa = useMap();
  useEffect(() => aplicar(mapa, mapa.getZoom()), [mapa]);
  useMapEvents({
    // No começo da animação, para o marcador já crescer ou encolher junto com o zoom.
    zoomanim: (evento) => aplicar(mapa, evento.zoom),
    zoomend: () => aplicar(mapa, mapa.getZoom()),
  });
  return null;
}
