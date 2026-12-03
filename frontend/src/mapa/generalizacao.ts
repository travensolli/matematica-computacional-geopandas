export type Faixa = 'regiao' | 'cidade' | 'bairro' | 'rua';

/**
 * Generalização por escala (3.3.5): a faixa de zoom vai para o contêiner (data-faixa), e o CSS
 * escolhe o tamanho dos marcadores e se os nomes das áreas aparecem. Os marcadores não são
 * recriados a cada zoom.
 */
export function faixaDoZoom(zoom: number): Faixa {
  if (zoom <= 12) return 'regiao';
  // Até o 14 a vista ainda pega a cidade inteira: os 118 locais com ícone cobririam as áreas.
  if (zoom <= 14) return 'cidade';
  if (zoom <= 16) return 'bairro';
  return 'rua';
}
