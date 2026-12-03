import { CircleAlert } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

export interface FaixaProps {
  /** O que aconteceu ou o que é oferecido, numa frase. */
  children: ReactNode;
  /** Os botões da faixa, o primeiro sendo o principal. */
  acoes: ReactNode;
  /** Leva o foco ao primeiro botão quando a faixa aparece. */
  focar?: boolean;
  /** Falha da ação da faixa: aparece aqui, junto do botão que a causou. */
  erro?: string | null;
}

/**
 * Uma faixa sem prazo no topo de uma lista: o que acabou de acontecer e o que dá para fazer a
 * respeito ("Desfazer exclusão", "Continuar"). Não some sozinha, como um aviso: quem lê devagar ou
 * usa leitor de tela tem o tempo que precisar. O grupo leva a frase como nome, que o leitor de
 * tela lê ao entrar nos botões.
 */
export function Faixa({ children, acoes, focar = false, erro }: FaixaProps) {
  const id = useId();
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focar) raiz.current?.querySelector<HTMLElement>('button')?.focus();
  }, [focar]);
  return (
    <div
      ref={raiz}
      role="group"
      aria-labelledby={id}
      className="animar-surgir space-y-2 rounded-painel border border-linha-forte bg-superficie-suave p-3"
    >
      <p id={id} className="text-sm font-semibold">
        {children}
      </p>
      {erro ? (
        <p role="alert" className="flex items-start gap-2 text-sm font-semibold text-erro">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {erro}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">{acoes}</div>
    </div>
  );
}
