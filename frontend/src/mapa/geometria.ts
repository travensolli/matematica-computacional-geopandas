import L, { type LatLngBoundsExpression, type LatLngTuple } from 'leaflet';
import type { FeatureArea, Municipio } from '../api/esquemas';

/** Retângulo que envolve as áreas, para enquadrar o mapa nelas. */
export function limitesDasAreas(areas: FeatureArea[]): LatLngBoundsExpression | null {
  if (areas.length === 0) return null;
  const limites = L.geoJSON(areas.map((a) => a.geometry) as never).getBounds();
  return limites.isValid() ? limites : null;
}

/** Retângulo do município, para o botão "Enquadrar o município". */
export function limitesDoMunicipio(municipio: Municipio | undefined): L.LatLngBounds | null {
  if (!municipio) return null;
  const limites = L.geoJSON(municipio as GeoJSON.GeoJsonObject).getBounds();
  return limites.isValid() ? limites : null;
}

/**
 * Onde escrever o nome da área: o ponto de rótulo do backend (geo/rotulos.py), o mais afastado das
 * bordas da parte visível dela, em [lng, lat] como no GeoJSON.
 */
export function pontoDoRotulo(area: FeatureArea): LatLngTuple {
  const [lng, lat] = area.properties.ponto_do_rotulo;
  return [lat, lng];
}
