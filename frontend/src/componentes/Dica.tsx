import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { juntarClasses } from '../utilitarios/classes';

export interface DicaProps {
  /** O texto da dica. É também a descrição acessível do gatilho, aberta ou fechada. */
  texto: string;
  /** Título curto acima do texto, como "Como se lê". */
  titulo?: string;
  /** O que recebe a dica: uma fórmula, uma notação, um termo. */
  children: ReactNode;
  /** Gatilho em bloco (`div`) ou em linha (`span`, o padrão). */
  bloco?: boolean;
  className?: string;
}

/** Espera do ponteiro antes de abrir e antes de fechar: passar por cima não pisca a dica. */
const ESPERA_ABRIR_MS = 250;
const ESPERA_FECHAR_MS = 150;
/** Folga entre a dica e o gatilho, e entre a dica e a borda da janela. */
const FOLGA = 8;

/**
 * Dica que abre com o ponteiro, com o foco do teclado e com o toque (que dá foco ao gatilho), e
 * segue a WCAG 1.4.13: dá para passar o ponteiro para cima dela sem que feche, o Esc a fecha sem
 * mover o foco, e ela só fecha quando o ponteiro e o foco saem. Fica num portal em `body`, com
 * posição fixa: uma fórmula num bloco com rolagem horizontal não a corta, e ela acompanha a
 * rolagem. O texto também é a
 * descrição acessível do gatilho.
 */
export function Dica({ texto, titulo, children, bloco = false, className }: DicaProps) {
  const idDescricao = useId();
  const gatilho = useRef<HTMLElement | null>(null);
  const dica = useRef<HTMLDivElement>(null);
  const espera = useRef<number | undefined>(undefined);
  const [aberta, setAberta] = useState(false);

  const abrir = useCallback(() => {
    window.clearTimeout(espera.current);
    setAberta(true);
  }, []);
  const fechar = useCallback(() => {
    window.clearTimeout(espera.current);
    setAberta(false);
  }, []);
  const abrirDepois = () => {
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(abrir, ESPERA_ABRIR_MS);
  };
  const fecharDepois = () => {
    window.clearTimeout(espera.current);
    // Com o foco no gatilho, a dica fica: quem lê pelo teclado ainda está nela.
    if (gatilho.current === document.activeElement) return;
    espera.current = window.setTimeout(fechar, ESPERA_FECHAR_MS);
  };

  useEffect(() => () => window.clearTimeout(espera.current), []);

  /* Posição: acima do gatilho se couber, senão abaixo; centrada e sem passar da borda. A dica
     nasce invisível, é medida e só então aparece no lugar, antes de o navegador pintar. */
  const posicionar = useCallback(() => {
    const elemento = dica.current;
    if (!gatilho.current || !elemento) return;
    const alvo = gatilho.current.getBoundingClientRect();
    const { width, height } = elemento.getBoundingClientRect();
    const acima = alvo.top - height - FOLGA >= FOLGA;
    const centro = alvo.left + alvo.width / 2;
    const maximo = window.innerWidth - width - FOLGA;
    elemento.style.left = `${Math.max(FOLGA, Math.min(centro - width / 2, maximo))}px`;
    elemento.style.top = `${acima ? alvo.top - height - FOLGA : alvo.bottom + FOLGA}px`;
    elemento.dataset.lado = acima ? 'acima' : 'abaixo';
    elemento.style.visibility = 'visible';
  }, []);

  useLayoutEffect(() => {
    if (aberta) posicionar();
  }, [aberta, texto, posicionar]);

  /* Aberta, fecha com o Esc e com um toque fora, e acompanha o gatilho na rolagem e no
     redimensionamento: o foco do teclado rola a página até a fórmula, e a dica não pode fechar
     por isso. */
  useEffect(() => {
    if (!aberta) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') fechar();
    };
    const aoTocarFora = (evento: PointerEvent) => {
      const alvo = evento.target as Node;
      if (!gatilho.current?.contains(alvo) && !dica.current?.contains(alvo)) fechar();
    };
    document.addEventListener('keydown', aoTeclar);
    document.addEventListener('pointerdown', aoTocarFora);
    window.addEventListener('scroll', posicionar, { capture: true, passive: true });
    window.addEventListener('resize', posicionar);
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      document.removeEventListener('pointerdown', aoTocarFora);
      window.removeEventListener('scroll', posicionar, { capture: true });
      window.removeEventListener('resize', posicionar);
    };
  }, [aberta, fechar, posicionar]);

  const Elemento = bloco ? 'div' : 'span';
  return (
    <>
      <Elemento
        ref={(elemento: HTMLElement | null) => {
          gatilho.current = elemento;
        }}
        // Focável para o teclado e para o toque; a fórmula dentro dele continua sendo lida como
        // matemática, o que um <button> impediria.
        tabIndex={0}
        aria-describedby={idDescricao}
        className={juntarClasses('dica-gatilho', className)}
        onPointerEnter={(evento) => {
          if (evento.pointerType === 'mouse') abrirDepois();
        }}
        onPointerLeave={(evento) => {
          if (evento.pointerType === 'mouse') fecharDepois();
        }}
        onFocus={abrir}
        onBlur={fechar}
      >
        {children}
        <span id={idDescricao} hidden>
          {texto}
        </span>
      </Elemento>
      {aberta
        ? createPortal(
            <div
              ref={dica}
              role="tooltip"
              className="dica"
              style={{ left: 0, top: 0, visibility: 'hidden' }}
              onPointerEnter={() => window.clearTimeout(espera.current)}
              onPointerLeave={fecharDepois}
            >
              {titulo ? <span className="dica-titulo">{titulo}</span> : null}
              {texto}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
