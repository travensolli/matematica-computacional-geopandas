import { useLayoutEffect } from 'react';
import { useMap } from 'react-leaflet';
import { PANES } from './estilos';

/**
 * Cria as camadas do mapa (panes) na ordem de desenho fixa de estilos.ts. Sem elas, a ordem entre
 * áreas, sobreposições e limite dependia de qual consulta chegava primeiro. Vem antes das camadas
 * no JSX: o efeito de layout roda antes dos efeitos que as acrescentam ao mapa.
 */
export function PanesDoMapa() {
  const mapa = useMap();
  useLayoutEffect(() => {
    for (const [nome, z] of Object.entries(PANES)) {
      const pane = mapa.getPane(nome) ?? mapa.createPane(nome);
      pane.style.zIndex = String(z);
    }
  }, [mapa]);
  return null;
}
