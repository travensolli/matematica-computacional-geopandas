/*
 * Rótulos sem colisão (3.5.2). Cada rótulo é uma caixa na tela, centrada no ponto de rótulo da
 * área. Percorre-se por prioridade e cada caixa só entra se não cruza as que já entraram: ficam
 * o da área selecionada e os das áreas menores; os outros aparecem ao aproximar o mapa.
 */

export interface CaixaDeRotulo {
  id: number;
  /** Centro, em pixels do contêiner do mapa. */
  x: number;
  y: number;
  largura: number;
  altura: number;
  /** Área da feição, em m². A menor vence. */
  area: number;
}

/** Folga entre dois rótulos, em pixels: encostados, eles se leem como um só. */
const FOLGA = 4;

function cruzam(a: CaixaDeRotulo, b: CaixaDeRotulo): boolean {
  return (
    Math.abs(a.x - b.x) * 2 < a.largura + b.largura + FOLGA * 2 &&
    Math.abs(a.y - b.y) * 2 < a.altura + b.altura + FOLGA * 2
  );
}

/** Os ids dos rótulos que ficam à vista. */
export function rotulosVisiveis(
  caixas: readonly CaixaDeRotulo[],
  selecionada: number | null = null,
): Set<number> {
  const ordem = [...caixas].sort((a, b) => {
    if (a.id === selecionada) return -1;
    if (b.id === selecionada) return 1;
    return a.area - b.area || a.id - b.id;
  });
  const aceitas: CaixaDeRotulo[] = [];
  for (const caixa of ordem) {
    if (aceitas.every((outra) => !cruzam(caixa, outra))) aceitas.push(caixa);
  }
  return new Set(aceitas.map((caixa) => caixa.id));
}
