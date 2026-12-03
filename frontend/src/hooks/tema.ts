import { useCallback, useEffect, useSyncExternalStore } from 'react';

export type Tema = 'claro' | 'escuro';
/** O que a pessoa escolheu: um tema fixo ou o automático, que segue o sistema. */
export type PreferenciaTema = Tema | 'automatico';

/** Mesma chave lida pelo script embutido em index.html. Sem ela guardada, o tema é o automático. */
export const CHAVE_TEMA = 'tema';
const CLASSE_ESCURO = 'tema-escuro';
const CONSULTA_ESCURO = '(prefers-color-scheme: dark)';

const ouvintes = new Set<() => void>();

function avisar() {
  for (const ouvinte of ouvintes) ouvinte();
}

function assinar(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

function lerTema(): Tema {
  return document.documentElement.classList.contains(CLASSE_ESCURO) ? 'escuro' : 'claro';
}

function lerNoServidor(): Tema {
  return 'claro';
}

function guardar(tema: Tema): void {
  try {
    localStorage.setItem(CHAVE_TEMA, tema);
  } catch {
    /* sem localStorage: a escolha vale só nesta sessão */
  }
}

export function lerPreferencia(): PreferenciaTema {
  try {
    const guardado = localStorage.getItem(CHAVE_TEMA);
    return guardado === 'claro' || guardado === 'escuro' ? guardado : 'automatico';
  } catch {
    return 'automatico';
  }
}

function temaDoSistema(): Tema {
  return typeof matchMedia === 'function' && matchMedia(CONSULTA_ESCURO).matches
    ? 'escuro'
    : 'claro';
}

/** Cor da barra do navegador, a do cabeçalho em cada tema. Os mesmos valores estão em index.html. */
export const COR_DO_NAVEGADOR: Record<Tema, string> = { claro: '#ffffff', escuro: '#16222e' };

/** Aplica o tema no documento e avisa quem estiver ouvindo. */
export function aplicarTema(tema: Tema, persistir = true): void {
  document.documentElement.classList.toggle(CLASSE_ESCURO, tema === 'escuro');
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', COR_DO_NAVEGADOR[tema]);
  if (persistir) guardar(tema);
  avisar();
}

/**
 * Claro e escuro ficam guardados; o automático apaga a escolha e volta a seguir o sistema, agora
 * e quando o sistema mudar.
 */
export function aplicarPreferencia(preferencia: PreferenciaTema): void {
  if (preferencia !== 'automatico') {
    aplicarTema(preferencia);
    return;
  }
  try {
    localStorage.removeItem(CHAVE_TEMA);
  } catch {
    /* sem localStorage: nada guardado a apagar */
  }
  aplicarTema(temaDoSistema(), false);
}

export interface UsoTema {
  /** O tema em uso agora, já resolvido: no automático, o do sistema. */
  tema: Tema;
  preferencia: PreferenciaTema;
  definirPreferencia: (preferencia: PreferenciaTema) => void;
}

const preferenciaNoServidor = (): PreferenciaTema => 'automatico';

export function useTema(): UsoTema {
  const tema = useSyncExternalStore(assinar, lerTema, lerNoServidor);
  const preferencia = useSyncExternalStore(assinar, lerPreferencia, preferenciaNoServidor);

  useEffect(() => {
    const consulta = window.matchMedia(CONSULTA_ESCURO);
    const aoMudarSistema = (evento: MediaQueryListEvent) => {
      if (lerPreferencia() === 'automatico')
        aplicarTema(evento.matches ? 'escuro' : 'claro', false);
    };
    consulta.addEventListener('change', aoMudarSistema);
    return () => consulta.removeEventListener('change', aoMudarSistema);
  }, []);

  const definirPreferencia = useCallback((nova: PreferenciaTema) => aplicarPreferencia(nova), []);

  return { tema, preferencia, definirPreferencia };
}
