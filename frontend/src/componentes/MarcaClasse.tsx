import type { Aparencia } from '../dominio/classes';
import { juntarClasses } from '../utilitarios/classes';
import { contorno, preenchimento, preenchimentoMapa } from './padroes-hachura';

export interface AmostraProps {
  aparencia: Aparencia;
  tamanho?: number;
  className?: string;
  /** Na legenda do mapa: as hachuras e as cores do mapa, iguais ao desenho. */
  noMapa?: boolean;
}

/** Amostra da hachura de uma classe, como num quadro de legenda de mapa. Decorativa. */
export function Amostra({ aparencia, tamanho = 18, className, noMapa = false }: AmostraProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={tamanho}
      height={tamanho}
      viewBox="0 0 18 18"
      className={juntarClasses('shrink-0', className)}
    >
      <rect
        x="1"
        y="1"
        width="16"
        height="16"
        rx="2"
        fill={noMapa ? preenchimentoMapa(aparencia) : preenchimento(aparencia)}
        stroke={contorno(aparencia, noMapa)}
        strokeWidth="1.5"
        strokeDasharray={aparencia === 'nenhuma' ? '3 2' : undefined}
      />
    </svg>
  );
}
