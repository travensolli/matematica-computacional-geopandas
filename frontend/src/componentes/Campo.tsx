import type { ComponentPropsWithRef } from 'react';
import { classesCampo } from './estilos-campo';

export interface CampoProps extends ComponentPropsWithRef<'input'> {
  /** Borda de erro; o `aria-invalid` acompanha. */
  erro?: boolean;
}

/** Campo de texto sem rótulo próprio: quem o usa liga o rótulo pelo id. */
export function Campo({ erro = false, className, ...resto }: CampoProps) {
  return (
    <input
      aria-invalid={erro || undefined}
      className={classesCampo({ erro, className })}
      {...resto}
    />
  );
}

export interface SelecaoProps extends ComponentPropsWithRef<'select'> {
  erro?: boolean;
}

/** Lista de opções nativa, com a mesma aparência do campo de texto. */
export function Selecao({ erro = false, className, ...resto }: SelecaoProps) {
  return (
    <select
      aria-invalid={erro || undefined}
      className={classesCampo({ erro, className })}
      {...resto}
    />
  );
}
