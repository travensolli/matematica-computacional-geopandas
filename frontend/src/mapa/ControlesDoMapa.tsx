import { useMapEvents, ZoomControl } from 'react-leaflet';

/**
 * Os controles do Leaflet em português. Os títulos do zoom viram o nome acessível dos botões; o
 * botão de fechar do popup nasce como "Close popup" e é renomeado quando o popup abre.
 */
export function ControlesDoMapa() {
  useMapEvents({
    popupopen: ({ popup }) => {
      popup
        .getElement()
        ?.querySelector('.leaflet-popup-close-button')
        ?.setAttribute('aria-label', 'Fechar');
    },
  });
  return <ZoomControl position="topleft" zoomInTitle="Aproximar" zoomOutTitle="Afastar" />;
}
