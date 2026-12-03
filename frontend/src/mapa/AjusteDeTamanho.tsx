import { useEffect } from 'react';
import { useMap } from 'react-leaflet';

/**
 * O Leaflet só mede o mapa quando a janela muda de tamanho. Quando é o contêiner que muda (o
 * painel sobe ou desce, a grade troca de forma), o mapa continuaria com a medida antiga: faltariam
 * blocos na parte nova, e os enquadramentos sairiam do lugar. Aqui o mapa remede o contêiner a
 * cada mudança, uma vez por quadro, mantendo o mesmo centro.
 */
export function AjusteDeTamanho() {
  const mapa = useMap();

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    let quadro = 0;
    const observador = new ResizeObserver(() => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => mapa.invalidateSize({ debounceMoveend: true }));
    });
    observador.observe(mapa.getContainer());
    return () => {
      observador.disconnect();
      cancelAnimationFrame(quadro);
    };
  }, [mapa]);

  return null;
}
