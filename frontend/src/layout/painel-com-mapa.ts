import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';

/**
 * As três formas das telas com mapa (Mapa e Operações):
 * - lado: painel à esquerda e mapa à direita, a partir da largura de um tablet ou com o celular
 *   deitado;
 * - folha: mapa em cima e painel embaixo, numa folha que sobe e desce, no celular em pé;
 * - pilha: painel e depois o mapa, com a rolagem da página, quando a tela é estreita e baixa,
 *   como no zoom de 400% de um monitor (1280 × 1024 viram 320 × 256): não há altura para dividir.
 */
export type Forma = 'lado' | 'folha' | 'pilha';

/** As paradas da folha, da menor para a maior. */
export type Parada = 'espiar' | 'meio' | 'cheia';

export const PARADAS: readonly Parada[] = ['espiar', 'meio', 'cheia'];

export const CONSULTA_LADO = '(width >= 48rem), (orientation: landscape) and (width >= 30rem)';
export const CONSULTA_BAIXA = '(height < 28rem)';

export function formaDaTela(cabeAoLado: boolean, baixa: boolean): Forma {
  if (cabeAoLado) return 'lado';
  return baixa ? 'pilha' : 'folha';
}

function lerForma(): Forma {
  return formaDaTela(matchMedia(CONSULTA_LADO).matches, matchMedia(CONSULTA_BAIXA).matches);
}

function assinar(aoMudar: () => void) {
  const listas = [CONSULTA_LADO, CONSULTA_BAIXA].map((consulta) => matchMedia(consulta));
  for (const lista of listas) lista.addEventListener('change', aoMudar);
  return () => {
    for (const lista of listas) lista.removeEventListener('change', aoMudar);
  };
}

/** A forma que cabe na tela agora; muda junto com a janela e com a rotação do aparelho. */
export function useFormaDaTela(): Forma {
  return useSyncExternalStore(assinar, lerForma, () => 'lado');
}

/** A parada seguinte (passo 1) ou anterior (passo -1), parando nas pontas. */
export function paradaVizinha(parada: Parada, passo: 1 | -1): Parada {
  const indice = Math.min(Math.max(PARADAS.indexOf(parada) + passo, 0), PARADAS.length - 1);
  return PARADAS[indice]!;
}

/** Ao fim de um arraste, a parada cuja altura fica mais perto de onde a folha foi solta. */
export function paradaMaisProxima(altura: number, alturas: Record<Parada, number>): Parada {
  return PARADAS.reduce((melhor, parada) =>
    Math.abs(alturas[parada] - altura) < Math.abs(alturas[melhor] - altura) ? parada : melhor,
  );
}

export interface ControlePainel {
  forma: Forma;
  parada: Parada;
  irPara: (parada: Parada) => void;
  /**
   * Para os comandos que mexem no mapa (escolher uma área, mostrar um local, consultar): com o
   * painel em tela cheia, ele volta para a metade, e quem usa vê o efeito do que pediu.
   */
  mostrarMapa: () => void;
}

/** O estado da tela com mapa. Fica na página, que chama `mostrarMapa` nos seus comandos. */
export function usePainelComMapa(): ControlePainel {
  const forma = useFormaDaTela();
  const [parada, irPara] = useState<Parada>('meio');
  const mostrarMapa = useCallback(
    () => irPara((atual) => (atual === 'cheia' ? 'meio' : atual)),
    [],
  );
  return useMemo(() => ({ forma, parada, irPara, mostrarMapa }), [forma, parada, mostrarMapa]);
}
