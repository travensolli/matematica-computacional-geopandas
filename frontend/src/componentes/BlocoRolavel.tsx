import { type ElementType, type ReactNode, useEffect, useRef, useState } from 'react';
import { juntarClasses } from '../utilitarios/classes';

export interface BlocoRolavelProps {
  children: ReactNode;
  /** Nome da região, lido quando ela recebe foco para rolar pelo teclado. */
  rotulo: string;
  como?: ElementType;
  className?: string;
}

/**
 * Bloco com rolagem horizontal. Quando o conteúdo de fato transborda, ele vira uma região
 * focável, para quem usa o teclado conseguir rolar (WCAG 2.1.1); quando cabe, não acrescenta
 * nenhuma parada de Tab.
 */
export function BlocoRolavel({
  children,
  rotulo,
  como: Elemento = 'div',
  className,
}: BlocoRolavelProps) {
  const ref = useRef<HTMLElement>(null);
  const [rola, setRola] = useState(false);

  useEffect(() => {
    const elemento = ref.current;
    if (!elemento) return;
    const medir = () => setRola(elemento.scrollWidth > elemento.clientWidth + 1);
    medir();
    if (typeof ResizeObserver === 'undefined') return;
    const observador = new ResizeObserver(medir);
    observador.observe(elemento);
    return () => observador.disconnect();
  }, []);

  return (
    <Elemento
      ref={ref}
      tabIndex={rola ? 0 : undefined}
      role={rola ? 'region' : undefined}
      aria-label={rola ? rotulo : undefined}
      className={juntarClasses('rolagem-fina overflow-x-auto', className)}
    >
      {children}
    </Elemento>
  );
}
