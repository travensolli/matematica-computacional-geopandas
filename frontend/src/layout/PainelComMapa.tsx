import { ChevronUp, Maximize2, Minimize2 } from 'lucide-react';
import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Anuncio } from '../componentes/Anuncio';
import { BotaoIcone } from '../componentes/Botao';
import { juntarClasses } from '../utilitarios/classes';
import {
  type ControlePainel,
  type Parada,
  paradaMaisProxima,
  paradaVizinha,
} from './painel-com-mapa';

const NOME_PARADA: Record<Parada, string> = {
  espiar: 'Painel recolhido.',
  meio: 'Painel na metade da tela.',
  cheia: 'Painel em tela cheia.',
};

/** Deslocamento, em pixels, a partir do qual apertar a barra vira arraste e deixa de ser clique. */
const LIMIAR_ARRASTE = 6;

const ATALHO =
  'sr-only z-(--z-atalho-do-mapa) rounded-controle bg-superficie px-3 py-2 font-semibold shadow-flutuante focus:not-sr-only focus:absolute focus:left-2';

type Foco = 'barra' | 'mapa' | 'painel';

function ehCampoDeTexto(alvo: EventTarget): boolean {
  if (alvo instanceof HTMLTextAreaElement) return true;
  if (!(alvo instanceof HTMLInputElement)) return false;
  return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file'].includes(
    alvo.type,
  );
}

export interface PainelComMapaProps {
  controle: ControlePainel;
  /** Nome do painel: rótulo da região e da barra da folha. */
  rotulo: string;
  /** Uma linha sobre o resultado, mostrada na barra com a folha recolhida. */
  resumo?: ReactNode;
  /** Texto para o leitor de tela, lido a cada mudança. Fica fora do painel e do mapa: os dois
      podem sumir da tela, e uma região viva escondida não é lida. */
  anuncio?: string;
  mapa: ReactNode;
  children: ReactNode;
}

/**
 * O painel e o mapa das telas Mapa e Operações, nas três formas de `painel-com-mapa.ts`. No DOM
 * vem primeiro o painel, com o título, as instruções e as alternativas de teclado ao mapa; os
 * atalhos "Ir para o mapa" e "Voltar ao painel" levam de uma região à outra.
 */
export function PainelComMapa({
  controle,
  rotulo,
  resumo,
  anuncio = '',
  mapa,
  children,
}: PainelComMapaProps) {
  const { forma, parada, irPara } = controle;
  const idCorpo = useId();
  const idMapa = useId();
  const idPainel = useId();
  const raiz = useRef<HTMLDivElement>(null);
  const painel = useRef<HTMLElement>(null);
  const corpo = useRef<HTMLDivElement>(null);
  const barra = useRef<HTMLDivElement>(null);
  const botaoBarra = useRef<HTMLButtonElement>(null);
  const regiaoMapa = useRef<HTMLDivElement>(null);
  const focoPendente = useRef<Foco | null>(null);
  const pararArraste = useRef<(() => void) | null>(null);
  const cliqueDoArraste = useRef(false);
  const [arrastando, setArrastando] = useState(false);
  const [anuncioParada, setAnuncioParada] = useState('');

  const folha = forma === 'folha';
  const recolhido = folha && parada === 'espiar' && !arrastando;

  useEffect(() => () => pararArraste.current?.(), []);

  const focar = useCallback((alvo: Foco) => {
    if (alvo === 'barra') botaoBarra.current?.focus();
    else if (alvo === 'painel') painel.current?.focus();
    else {
      const mapaLeaflet = regiaoMapa.current?.querySelector<HTMLElement>('.leaflet-container');
      (mapaLeaflet ?? regiaoMapa.current)?.focus();
    }
  }, []);

  /* O foco pedido junto com uma troca de parada espera a região aparecer. */
  useLayoutEffect(() => {
    const alvo = focoPendente.current;
    focoPendente.current = null;
    if (alvo) focar(alvo);
  }, [parada, focar]);

  /** Troca de parada pela barra. Se o corpo vai sumir com o foco dentro, o foco vai para a barra. */
  function mudarParada(nova: Parada) {
    if (nova === parada) return;
    if (nova === 'espiar' && corpo.current?.contains(document.activeElement)) {
      focoPendente.current = 'barra';
    }
    setAnuncioParada(NOME_PARADA[nova]);
    irPara(nova);
  }

  /** O clique que encerra um arraste não conta como clique nos botões da barra. */
  function cliqueValido() {
    return !cliqueDoArraste.current;
  }

  function aoTeclarNaBarra(evento: KeyboardEvent) {
    const passo = evento.key === 'ArrowUp' ? 1 : evento.key === 'ArrowDown' ? -1 : 0;
    if (!passo) return;
    evento.preventDefault();
    mudarParada(paradaVizinha(parada, passo));
  }

  /* Com mouse não há captura implícita do ponteiro, como há no toque: o primeiro passo do arraste
     já sai da barra. Enquanto o botão está apertado, o movimento é ouvido na janela inteira. */
  function aoApertar(evento: PointerEvent<HTMLDivElement>) {
    if (!folha || evento.button !== 0 || !painel.current || pararArraste.current) return;
    const id = evento.pointerId;
    const y0 = evento.clientY;
    const altura0 = painel.current.getBoundingClientRect().height;
    let ativo = false;

    const mover = (movimento: globalThis.PointerEvent) => {
      if (movimento.pointerId !== id || !raiz.current || !barra.current) return;
      const deslocamento = movimento.clientY - y0;
      if (!ativo) {
        if (Math.abs(deslocamento) < LIMIAR_ARRASTE) return;
        ativo = true;
        // Daqui em diante o ponteiro é da barra: o clique que encerra o arraste não vai aos botões.
        barra.current.setPointerCapture(id);
        setArrastando(true);
      }
      const total = raiz.current.getBoundingClientRect().height;
      const minima = barra.current.getBoundingClientRect().height;
      const altura = Math.min(Math.max(altura0 - deslocamento, minima), total);
      raiz.current.style.setProperty('--altura-folha', `${altura}px`);
    };

    const terminar = (fim: globalThis.PointerEvent) => {
      if (fim.pointerId !== id) return;
      parar();
      if (!ativo || !raiz.current || !painel.current || !barra.current) return;
      const altura = painel.current.getBoundingClientRect().height;
      const total = raiz.current.getBoundingClientRect().height;
      const minima = barra.current.getBoundingClientRect().height;
      raiz.current.style.removeProperty('--altura-folha');
      setArrastando(false);
      cliqueDoArraste.current = true;
      setTimeout(() => (cliqueDoArraste.current = false), 0);
      if (fim.type === 'pointerup') {
        mudarParada(paradaMaisProxima(altura, { espiar: minima, meio: total / 2, cheia: total }));
      }
    };

    function parar() {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', terminar);
      window.removeEventListener('pointercancel', terminar);
      pararArraste.current = null;
    }

    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', terminar);
    window.addEventListener('pointercancel', terminar);
    pararArraste.current = parar;
  }

  /* No toque, o teclado virtual cobre a metade de baixo da tela: um campo de texto em foco leva
     a folha à tela cheia, para ele não ficar escondido. */
  function aoFocarNoCorpo(evento: FocusEvent<HTMLDivElement>) {
    if (!folha || parada === 'cheia' || !ehCampoDeTexto(evento.target)) return;
    if (matchMedia('(pointer: coarse)').matches) irPara('cheia');
  }

  function irParaMapa(evento: MouseEvent) {
    evento.preventDefault();
    if (folha && parada === 'cheia') {
      focoPendente.current = 'mapa';
      irPara('meio');
    } else focar('mapa');
  }

  function voltarAoPainel(evento: MouseEvent) {
    evento.preventDefault();
    if (folha && parada === 'espiar') {
      focoPendente.current = 'painel';
      irPara('meio');
    } else focar('painel');
  }

  return (
    <div
      ref={raiz}
      className="painel-com-mapa"
      data-forma={forma}
      data-parada={folha ? parada : undefined}
      data-arrastando={arrastando || undefined}
    >
      <Anuncio texto={anuncio} />
      <Anuncio texto={anuncioParada} />
      <aside
        ref={painel}
        id={idPainel}
        aria-label={rotulo}
        tabIndex={-1}
        className="pcm-painel outline-none"
      >
        {folha ? (
          <div ref={barra} className="pcm-barra" onPointerDown={aoApertar}>
            <span
              aria-hidden="true"
              className="mx-auto mt-1.5 block h-1 w-9 rounded-full bg-linha-forte forced-colors:bg-[CanvasText]"
            />
            <div className="flex items-center gap-1 px-2 pb-1">
              <button
                ref={botaoBarra}
                type="button"
                aria-expanded={parada !== 'espiar'}
                aria-controls={idCorpo}
                onClick={() => {
                  if (cliqueValido()) mudarParada(parada === 'espiar' ? 'meio' : 'espiar');
                }}
                onKeyDown={aoTeclarNaBarra}
                className="flex min-h-toque min-w-0 flex-1 items-center gap-2 rounded-controle px-2 py-1 text-left text-tinta hover:bg-superficie-suave active:bg-superficie-suave"
              >
                <ChevronUp
                  aria-hidden="true"
                  className={juntarClasses(
                    'size-5 shrink-0 transition-transform duration-(--duracao-curta) ease-suave',
                    parada !== 'espiar' && 'rotate-180',
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{rotulo}</span>{' '}
                  {parada === 'espiar' && resumo ? (
                    <span className="mt-0.5 flex items-center gap-2 font-bold">{resumo}</span>
                  ) : null}
                </span>
              </button>
              <BotaoIcone
                icone={parada === 'cheia' ? Minimize2 : Maximize2}
                rotulo="Painel em tela cheia"
                aria-pressed={parada === 'cheia'}
                onClick={() => {
                  if (cliqueValido()) mudarParada(parada === 'cheia' ? 'meio' : 'cheia');
                }}
              />
            </div>
          </div>
        ) : null}
        <div
          ref={corpo}
          id={idCorpo}
          hidden={recolhido}
          onFocus={aoFocarNoCorpo}
          className="pcm-corpo rolagem-fina"
        >
          <a href={`#${idMapa}`} onClick={irParaMapa} className={`${ATALHO} focus:top-2`}>
            Ir para o mapa
          </a>
          {children}
        </div>
      </aside>
      <div ref={regiaoMapa} id={idMapa} tabIndex={-1} className="pcm-mapa outline-none">
        {mapa}
        <a href={`#${idPainel}`} onClick={voltarAoPainel} className={`${ATALHO} focus:bottom-8`}>
          Voltar ao painel
        </a>
      </div>
    </div>
  );
}
