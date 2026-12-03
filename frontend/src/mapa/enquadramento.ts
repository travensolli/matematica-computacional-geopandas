import type L from 'leaflet';

/*
 * Enquadrar descontando a legenda aberta: a feição enquadrada não fica atrás do quadro. Todo
 * enquadramento e toda centralização pedidos pela interface passam por aqui.
 */

export interface Retangulo {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Margens {
  paddingTopLeft: L.PointTuple;
  paddingBottomRight: L.PointTuple;
}

/** Abaixo disso de largura livre, a legenda não é descontada: o enquadramento perderia o sentido. */
const LARGURA_LIVRE_MINIMA = 0.5;

/**
 * Margens do enquadramento. Com a legenda aberta no canto direito, a margem direita cresce até a
 * borda esquerda dela, se ainda sobrar ao menos metade do mapa.
 */
export function margensDoMapa(mapa: Retangulo, legenda: Retangulo | null, base: number): Margens {
  const largura = mapa.right - mapa.left;
  const coberta = legenda ? Math.max(0, mapa.right - legenda.left) : 0;
  const direita = coberta > 0 && largura - coberta >= largura * LARGURA_LIVRE_MINIMA ? coberta : 0;
  return { paddingTopLeft: [base, base], paddingBottomRight: [base + direita, base] };
}

function legendaAberta(mapa: L.Map): Retangulo | null {
  return (
    mapa.getContainer().querySelector('.legenda[data-aberta="true"]')?.getBoundingClientRect() ??
    null
  );
}

export function margens(mapa: L.Map, base = 24): Margens {
  return margensDoMapa(mapa.getContainer().getBoundingClientRect(), legendaAberta(mapa), base);
}

/** fitBounds com as margens da legenda. `animate: false` salta, sem animar (movimento reduzido). */
export function enquadrar(
  mapa: L.Map,
  limites: L.LatLngBoundsExpression,
  { margem = 24, maxZoom, animate }: { margem?: number; maxZoom?: number; animate?: boolean } = {},
) {
  mapa.fitBounds(limites, { ...margens(mapa, margem), maxZoom, animate });
}

/** setView com o ponto no centro da parte livre do mapa, fora da legenda. */
export function centrar(
  mapa: L.Map,
  ponto: L.LatLngExpression,
  zoom = mapa.getZoom(),
  opcoes: L.ZoomPanOptions = {},
) {
  const { paddingTopLeft, paddingBottomRight } = margens(mapa, 0);
  const deslocamento = (paddingBottomRight[0] - paddingTopLeft[0]) / 2;
  if (!deslocamento) {
    mapa.setView(ponto, zoom, opcoes);
    return;
  }
  const centro = mapa.unproject(mapa.project(ponto, zoom).add([deslocamento, 0]), zoom);
  mapa.setView(centro, zoom, opcoes);
}
