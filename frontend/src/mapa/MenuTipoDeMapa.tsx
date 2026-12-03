import {
  ChevronUp,
  type LucideIcon,
  Map as IconeCarta,
  Mountain,
  Satellite,
  Square,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { FUNDOS, type IdFundo, useFundoDoMapa } from './fundos';

const ICONES: Record<IdFundo, LucideIcon> = {
  carta: IconeCarta,
  topografica: Mountain,
  satelite: Satellite,
  neutro: Square,
};

/**
 * O seletor do tipo de mapa (o mapa base), separado da legenda e sempre à vista, como o seletor
 * de camadas que o mapa tinha antes da fase 3. Fechado, é um botão que diz o tipo atual; aberto,
 * um grupo de rádios logo acima dele. Escolher com o ponteiro fecha o seletor; com o teclado, as
 * setas trocam a opção e o seletor fica aberto até o Esc, o Tab para fora ou o próprio botão.
 */
export function MenuTipoDeMapa() {
  const [fundo, escolher] = useFundoDoMapa();
  const [aberto, setAberto] = useState(false);
  const idOpcoes = useId();
  const idTitulo = useId();
  const nome = useId();
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const peloPonteiro = useRef(false);
  const Icone = ICONES[fundo.id];

  function fechar({ focar = true } = {}) {
    setAberto(false);
    if (focar) botao.current?.focus();
  }

  // Clicar fora fecha, sem roubar o foco de onde o clique o pôs.
  useEffect(() => {
    if (!aberto) return;
    function foraDoSeletor(evento: PointerEvent) {
      if (!raiz.current?.contains(evento.target as Node)) setAberto(false);
    }
    document.addEventListener('pointerdown', foraDoSeletor);
    return () => document.removeEventListener('pointerdown', foraDoSeletor);
  }, [aberto]);

  return (
    <div
      ref={raiz}
      className="tipo-de-mapa"
      data-aberto={aberto}
      onKeyDown={(evento) => {
        if (evento.key === 'Escape' && aberto) {
          // O Esc é do seletor: não chega ao mapa nem ao desenho em curso.
          evento.stopPropagation();
          fechar();
        }
      }}
      onBlur={(evento) => {
        if (aberto && !raiz.current?.contains(evento.relatedTarget as Node | null)) {
          fechar({ focar: false });
        }
      }}
    >
      {/* Um grupo com título comum, e não um fieldset: a legenda do fieldset fica na borda do
          quadro. */}
      <div
        role="group"
        aria-labelledby={idTitulo}
        id={idOpcoes}
        hidden={!aberto}
        className="tipo-de-mapa-opcoes"
        onPointerDown={() => {
          peloPonteiro.current = true;
        }}
        onKeyDown={() => {
          peloPonteiro.current = false;
        }}
      >
        <p id={idTitulo} className="legenda-titulo">
          Tipo de mapa
        </p>
        <ul>
          {FUNDOS.map((opcao) => {
            const IconeOpcao = ICONES[opcao.id];
            return (
              <li key={opcao.id}>
                <label className="tipo-de-mapa-opcao">
                  <input
                    type="radio"
                    name={nome}
                    value={opcao.id}
                    checked={fundo.id === opcao.id}
                    // A opção que já estava marcada não muda: o clique nela só fecha.
                    onClick={() => {
                      if (peloPonteiro.current && fundo.id === opcao.id) fechar();
                    }}
                    onChange={() => {
                      escolher(opcao.id);
                      if (peloPonteiro.current) fechar();
                    }}
                  />
                  <IconeOpcao aria-hidden="true" className="size-4 shrink-0" />
                  {opcao.nome}
                </label>
              </li>
            );
          })}
        </ul>
      </div>
      <button
        ref={botao}
        type="button"
        className="tipo-de-mapa-botao"
        aria-expanded={aberto}
        aria-controls={idOpcoes}
        aria-label={`Tipo de mapa: ${fundo.nome}`}
        title="Trocar o tipo de mapa"
        onClick={() => setAberto((atual) => !atual)}
      >
        <Icone aria-hidden="true" className="size-4.5 shrink-0" />
        <span className="tipo-de-mapa-prefixo">Tipo de mapa:</span>
        <span>{fundo.nome}</span>
        <ChevronUp
          aria-hidden="true"
          className={juntarClasses(
            'size-4 shrink-0 transition-transform duration-(--duracao-curta)',
            aberto && 'rotate-180',
          )}
        />
      </button>
    </div>
  );
}
