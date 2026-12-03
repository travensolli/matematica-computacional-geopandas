import { type ComponentPropsWithRef, useId } from 'react';
import { Campo } from './Campo';

export interface CampoTextoProps extends Omit<ComponentPropsWithRef<'input'>, 'id'> {
  rotulo: string;
  erro?: string | null;
  dica?: string;
}

/** Campo com rótulo visível, dica e erro ligados ao input por aria-describedby. */
export function CampoTexto({ rotulo, erro, dica, className, ...resto }: CampoTextoProps) {
  const id = useId();
  const idDica = dica ? `${id}-dica` : undefined;
  const idErro = erro ? `${id}-erro` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-semibold">
        {rotulo}
      </label>
      {dica ? (
        <p id={idDica} className="text-xs text-tinta-suave">
          {dica}
        </p>
      ) : null}
      <Campo
        id={id}
        erro={Boolean(erro)}
        aria-describedby={[idDica, idErro].filter(Boolean).join(' ') || undefined}
        className="mt-1"
        {...resto}
      />
      {erro ? (
        <p id={idErro} className="mt-1 text-sm font-semibold text-erro">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
