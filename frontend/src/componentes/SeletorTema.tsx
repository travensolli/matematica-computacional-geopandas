import { Moon, Sun, SunMoon } from 'lucide-react';
import { type FocusEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { type PreferenciaTema, useTema } from '../hooks/tema';
import { BotaoIcone } from './Botao';

const OPCOES: ReadonlyArray<{ valor: PreferenciaTema; rotulo: string; detalhe?: string }> = [
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'escuro', rotulo: 'Escuro' },
  { valor: 'automatico', rotulo: 'Automático', detalhe: 'segue o sistema' },
];

const ICONE = { claro: Sun, escuro: Moon, automatico: SunMoon } as const;
const NOME = { claro: 'claro', escuro: 'escuro', automatico: 'automático' } as const;

/**
 * O tema em três estados: claro, escuro e automático, que segue o sistema. O botão do cabeçalho
 * abre a escolha em rádios nativos, que as setas percorrem. Fecha com Esc, com o clique fora ou
 * quando o foco vai para outro elemento; o Esc devolve o foco ao botão.
 */
export function SeletorTema() {
  const { preferencia, definirPreferencia } = useTema();
  const [aberto, setAberto] = useState(false);
  const idPainel = useId();
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    function aoClicarFora(evento: PointerEvent) {
      if (!raiz.current?.contains(evento.target as Node)) setAberto(false);
    }
    document.addEventListener('pointerdown', aoClicarFora);
    return () => document.removeEventListener('pointerdown', aoClicarFora);
  }, [aberto]);

  function aoTeclar(evento: KeyboardEvent) {
    if (evento.key !== 'Escape' || !aberto) return;
    evento.stopPropagation();
    setAberto(false);
    botao.current?.focus();
  }

  /* Fecha quando o foco vai para outro elemento fora daqui (o Tab para fora). O foco que sai sem
     destino não fecha: no Chrome, o mousedown no texto de uma opção, que não recebe foco, tira o
     foco do botão com relatedTarget nulo, e fechar ali esconderia a opção antes do clique. O
     clique fora de verdade já fecha pelo pointerdown. */
  function aoSairOFoco(evento: FocusEvent) {
    const destino = evento.relatedTarget as Node | null;
    if (destino && !raiz.current?.contains(destino)) setAberto(false);
  }

  return (
    <div ref={raiz} className="relative" onKeyDown={aoTeclar} onBlur={aoSairOFoco}>
      <BotaoIcone
        ref={botao}
        icone={ICONE[preferencia]}
        rotulo={`Tema: ${NOME[preferencia]}`}
        aria-expanded={aberto}
        aria-controls={idPainel}
        onClick={() => setAberto((atual) => !atual)}
      />
      <fieldset
        id={idPainel}
        hidden={!aberto}
        className="absolute top-full right-0 mt-1.5 w-56 rounded-painel border border-linha bg-superficie p-1.5 shadow-flutuante"
      >
        <legend className="sr-only">Tema</legend>
        {OPCOES.map((opcao) => {
          const Icone = ICONE[opcao.valor];
          return (
            <label
              key={opcao.valor}
              className="flex min-h-toque cursor-pointer items-center gap-2.5 rounded-controle px-2 text-sm hover:bg-superficie-suave has-checked:font-bold"
            >
              <input
                type="radio"
                name={idPainel}
                value={opcao.valor}
                checked={preferencia === opcao.valor}
                onChange={() => definirPreferencia(opcao.valor)}
                className="size-4 accent-(--color-acao)"
              />
              <Icone aria-hidden="true" className="size-4 shrink-0" />
              <span>
                {opcao.rotulo}
                {opcao.detalhe ? (
                  <span className="font-normal text-tinta-suave"> ({opcao.detalhe})</span>
                ) : null}
              </span>
            </label>
          );
        })}
      </fieldset>
    </div>
  );
}
