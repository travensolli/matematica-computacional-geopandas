/**
 * A vista da carta vai na URL como `limites=oeste,sul,leste,norte`, em graus, na ordem das caixas
 * do GeoJSON. Sem ela, a carta enquadra as áreas cadastradas.
 */
export type Caixa = readonly [oeste: number, sul: number, leste: number, norte: number];

export function lerLimites(texto: string | null): Caixa | null {
  if (!texto) return null;
  const partes = texto.split(',');
  if (partes.length !== 4 || partes.some((parte) => parte.trim() === '')) return null;
  const [oeste = NaN, sul = NaN, leste = NaN, norte = NaN] = partes.map(Number);
  const valida =
    [oeste, sul, leste, norte].every(Number.isFinite) &&
    oeste >= -180 &&
    leste <= 180 &&
    sul >= -90 &&
    norte <= 90 &&
    oeste < leste &&
    sul < norte;
  return valida ? [oeste, sul, leste, norte] : null;
}

/** Cinco casas: cerca de um metro, mais do que a vista impressa distingue. */
export function escreverLimites([oeste, sul, leste, norte]: Caixa): string {
  return [oeste, sul, leste, norte].map((valor) => Number(valor.toFixed(5))).join(',');
}

/** O endereço da carta, com a vista e, se pedido, a impressão automática. */
export function enderecoDaCarta(limites?: Caixa, { imprimir = false } = {}): string {
  const parametros = new URLSearchParams();
  if (limites) parametros.set('limites', escreverLimites(limites));
  if (imprimir) parametros.set('imprimir', '1');
  const busca = parametros.toString();
  return busca ? `/carta?${busca}` : '/carta';
}

/** A atribuição do mapa base em texto corrido, para as notas da carta. */
export function textoSemHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&copy;/g, '©')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}
