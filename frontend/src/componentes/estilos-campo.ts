import { juntarClasses } from '../utilitarios/classes';

/** A aparência comum dos campos de texto e das listas de opções: altura de toque, borda e fundo. */
export function classesCampo({ erro = false, className }: { erro?: boolean; className?: string }) {
  return juntarClasses(
    'min-h-toque w-full rounded-controle border bg-superficie px-2.5',
    erro ? 'border-erro' : 'border-linha-forte',
    className,
  );
}
