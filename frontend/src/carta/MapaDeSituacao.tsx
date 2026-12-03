import type L from 'leaflet';
import { useEffect } from 'react';
import { GeoJSON, MapContainer, Rectangle, useMap } from 'react-leaflet';
import type { Municipio } from '../api/esquemas';
import { CENTRO_JACAREI } from '../mapa/estilos';
import { limitesDoMunicipio } from '../mapa/geometria';

const ESTILO_MUNICIPIO: L.PathOptions = {
  color: 'var(--mapa-tinta)',
  weight: 1,
  fillColor: 'var(--mapa-tinta)',
  fillOpacity: 0.08,
  interactive: false,
};
const ESTILO_VISTA: L.PathOptions = {
  color: 'var(--mapa-tinta)',
  weight: 1.5,
  fillColor: 'var(--mapa-tinta)',
  fillOpacity: 0.22,
  interactive: false,
};

function Enquadrar({ municipio }: { municipio?: Municipio }) {
  const mapa = useMap();
  useEffect(() => {
    const limites = limitesDoMunicipio(municipio);
    if (limites) mapa.fitBounds(limites, { padding: [6, 6], animate: false });
  }, [mapa, municipio]);
  return null;
}

/**
 * O mapa de situação: o município inteiro, sem mapa base, com o retângulo da vista da carta. Mostra
 * onde fica o recorte; é parado e não recebe foco.
 */
export function MapaDeSituacao({
  municipio,
  vista,
}: {
  municipio?: Municipio;
  vista: L.LatLngBounds | null;
}) {
  return (
    <MapContainer
      center={CENTRO_JACAREI}
      zoom={9}
      zoomSnap={0}
      zoomControl={false}
      attributionControl={false}
      dragging={false}
      scrollWheelZoom={false}
      doubleClickZoom={false}
      touchZoom={false}
      boxZoom={false}
      keyboard={false}
      className="mapa-de-situacao h-full w-full"
      ref={(instancia) => {
        instancia?.getContainer().setAttribute('aria-hidden', 'true');
      }}
    >
      {municipio ? <GeoJSON data={municipio} style={ESTILO_MUNICIPIO} /> : null}
      {vista ? <Rectangle bounds={vista} pathOptions={ESTILO_VISTA} /> : null}
      <Enquadrar municipio={municipio} />
    </MapContainer>
  );
}
