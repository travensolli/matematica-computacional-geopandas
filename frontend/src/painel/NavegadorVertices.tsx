import { ChevronLeft, ChevronRight, LocateFixed, Plus, Trash2 } from 'lucide-react';
import { useId } from 'react';
import { Botao } from '../componentes/Botao';

export interface NavegadorVerticesProps {
  /** Índice do vértice escolhido, a partir de zero. */
  atual: number;
  total: number;
  aoIrPara: (indice: number) => void;
  aoMoverParaCentro: () => void;
  aoInserirDepois: () => void;
  aoRemover: () => void;
}

/**
 * Redesenhar sem mouse e sem botão direito: escolher um vértice, movê-lo para o centro do mapa,
 * inserir um vértice depois dele ou removê-lo. São cinco paradas de Tab com 6 ou com 81 vértices,
 * em vez de uma alça focável e sem nome para cada vértice e cada ponto médio. Serve também ao
 * toque, onde arrastar uma alça pequena é difícil.
 */
export function NavegadorVertices({
  atual,
  total,
  aoIrPara,
  aoMoverParaCentro,
  aoInserirDepois,
  aoRemover,
}: NavegadorVerticesProps) {
  const id = useId();
  const podeRemover = total > 3;
  return (
    <div role="group" aria-labelledby={`${id}-atual`} className="space-y-2">
      <p id={`${id}-atual`} aria-live="polite" className="text-sm font-semibold tabular-nums">
        Vértice {atual + 1} de {total}
      </p>
      <div className="flex flex-wrap gap-1.5">
        <Botao
          variante="neutra"
          tamanho="pequeno"
          icone={ChevronLeft}
          onClick={() => aoIrPara(atual - 1)}
        >
          Anterior
        </Botao>
        <Botao
          variante="neutra"
          tamanho="pequeno"
          icone={ChevronRight}
          onClick={() => aoIrPara(atual + 1)}
        >
          Próximo
        </Botao>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Botao variante="neutra" tamanho="pequeno" icone={LocateFixed} onClick={aoMoverParaCentro}>
          Mover para o centro
        </Botao>
        <Botao variante="neutra" tamanho="pequeno" icone={Plus} onClick={aoInserirDepois}>
          Inserir depois
        </Botao>
        <Botao
          variante="neutra"
          tamanho="pequeno"
          icone={Trash2}
          onClick={aoRemover}
          /* aria-disabled, e não disabled: removido o quarto vértice, o foco fica no botão. */
          aria-disabled={!podeRemover || undefined}
          aria-describedby={podeRemover ? undefined : `${id}-minimo`}
          className={podeRemover ? undefined : 'opacity-55'}
        >
          Remover
        </Botao>
      </div>
      {podeRemover ? null : (
        <p id={`${id}-minimo`} className="text-xs text-tinta-suave">
          Com três vértices, nenhum pode sair: um polígono precisa de ao menos três.
        </p>
      )}
    </div>
  );
}
