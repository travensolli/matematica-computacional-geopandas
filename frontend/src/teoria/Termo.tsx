import type { ReactNode } from 'react';
import { useLocation } from 'react-router';
import { Dica } from '../componentes/Dica';
import { GLOSSARIO, type IdTermo } from './glossario';

export interface TermoProps {
  id: IdTermo;
  /** O texto no meio da frase; sem ele, o próprio termo do glossário. */
  children?: ReactNode;
}

/**
 * Termo da teoria dos conjuntos no meio do texto, sublinhado em pontilhado. A dica traz a
 * definição curta do glossário e a notação; o termo é um link para o conceito na Teoria: na própria
 * Teoria, um salto na página; nas outras telas, uma nova aba, para não perder o mapa.
 */
export function Termo({ id, children }: TermoProps) {
  const entrada = GLOSSARIO[id];
  const naTeoria = useLocation().pathname === '/';
  const notacao = 'notacao' in entrada ? ` (${entrada.notacao})` : '';
  return (
    <Dica
      titulo={`${entrada.termo}${notacao}`}
      texto={entrada.definicao}
      href={naTeoria ? `#${entrada.conceito}` : `/#${entrada.conceito}`}
      novaAba={!naTeoria}
      className="termo"
    >
      {children ?? entrada.termo.toLowerCase()}
      {naTeoria ? null : (
        <>
          {' '}
          <span className="sr-only">(abre a Teoria em nova aba)</span>
        </>
      )}
    </Dica>
  );
}
