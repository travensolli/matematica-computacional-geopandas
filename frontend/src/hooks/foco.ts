import { useCallback, useEffect, useRef } from 'react';

/** Quanto um pedido de foco espera o alvo aparecer (a lista recarregando, o resultado chegando). */
const ESPERA_MS = 5000;

/**
 * Foco pedido num manipulador de evento e dado quando o alvo existir. Depois de salvar, o botão da
 * área só aparece quando a lista recarrega; depois de consultar, o título do resultado só aparece
 * quando a resposta chega. O pedido espera o alvo a cada renderização, até um limite, e um pedido
 * novo substitui o anterior.
 */
export function useFocoPendente() {
  const pendente = useRef<{ seletor: string; ate: number } | null>(null);
  useEffect(() => {
    const pedido = pendente.current;
    if (!pedido) return;
    if (Date.now() > pedido.ate) {
      pendente.current = null;
      return;
    }
    const alvo = document.querySelector<HTMLElement>(pedido.seletor);
    if (!alvo) return;
    pendente.current = null;
    alvo.focus();
  });
  return useCallback((seletor: string) => {
    pendente.current = { seletor, ate: Date.now() + ESPERA_MS };
  }, []);
}

/** Foco no elemento quando ele aparece: o título do formulário que acabou de abrir. */
export function useFocoAoMontar<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return ref;
}
