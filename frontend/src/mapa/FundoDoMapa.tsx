import { LayersControl, TileLayer } from 'react-leaflet';
import { FUNDO_MAPA, FUNDOS, ZOOM_MAXIMO } from './estilos';

/** Seletor de mapa base no canto do mapa: o mapa claro (padrão) ou a imagem de satélite. */
export function FundoDoMapa() {
  return (
    <LayersControl position="topright">
      {FUNDOS.map((fundo) => (
        <LayersControl.BaseLayer key={fundo.nome} name={fundo.nome} checked={fundo === FUNDO_MAPA}>
          <TileLayer
            url={fundo.url}
            attribution={fundo.atribuicao}
            subdomains={fundo.subdominios ?? 'abc'}
            maxNativeZoom={fundo.zoomNativoMaximo}
            maxZoom={ZOOM_MAXIMO}
            className={fundo.classe}
          />
        </LayersControl.BaseLayer>
      ))}
    </LayersControl>
  );
}
