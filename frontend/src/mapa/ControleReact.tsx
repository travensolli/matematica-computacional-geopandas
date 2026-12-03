import L from 'leaflet';
import { type ReactNode, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useMap } from 'react-leaflet';

export interface ControleReactProps {
  posicao: L.ControlPosition;
  classe?: string;
  children: ReactNode;
}

/**
 * Conteúdo React num canto do mapa, como um controle do Leaflet: divide o canto com o zoom e a
 * atribuição, respeita as bordas seguras e fica dentro do contêiner, onde valem as cores do
 * fundo ativo. O clique e a rodinha não passam para o mapa. A ordem dos cantos no DOM, que é a
 * ordem do Tab, é a do Leaflet: em cima à esquerda, em cima à direita, embaixo à esquerda e
 * embaixo à direita.
 */
export function ControleReact({ posicao, classe, children }: ControleReactProps) {
  const mapa = useMap();
  /* O elemento nasce antes do controle: o portal já tem onde escrever no primeiro desenho. */
  const elemento = useMemo(() => {
    const div = L.DomUtil.create('div', juntar('leaflet-control', classe));
    L.DomEvent.disableClickPropagation(div);
    L.DomEvent.disableScrollPropagation(div);
    return div;
  }, [classe]);

  useEffect(() => {
    const controle = new L.Control({ position: posicao });
    controle.onAdd = () => elemento;
    controle.addTo(mapa);
    return () => {
      controle.remove();
    };
  }, [mapa, posicao, elemento]);

  return createPortal(children, elemento);
}

function juntar(...classes: Array<string | undefined>) {
  return classes.filter(Boolean).join(' ');
}
