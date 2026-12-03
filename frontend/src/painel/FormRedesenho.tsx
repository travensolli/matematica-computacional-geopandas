import { useId } from 'react';
import { useEditarArea } from '../api/consultas';
import type { FeatureArea } from '../api/esquemas';
import { useAvisar } from '../componentes/avisos-contexto';
import { Botao } from '../componentes/Botao';
import { descreverClasses } from '../dominio/classes';
import { useFocoAoMontar } from '../hooks/foco';
import { paraPoligono } from '../mapa/anel';
import type { RascunhoRedesenho } from '../mapa/estado';
import { erroGeral } from './erros';
import { MedidaDoDesenho } from './MedidaDoDesenho';
import { NavegadorVertices } from './NavegadorVertices';

export interface FormRedesenhoProps {
  area: FeatureArea;
  rascunho: RascunhoRedesenho;
  /** Por que o último movimento, inserção ou remoção foi recusado. */
  recusa: string | null;
  aoIrPara: (indice: number) => void;
  aoMoverParaCentro: () => void;
  aoInserirDepois: () => void;
  aoRemover: () => void;
  aoSalvar: () => void;
  /** Pede para sair: com a forma alterada, a página confirma antes de descartar. */
  aoCancelar: () => void;
}

/** Ajuste do contorno de uma área existente: com o mouse, nas alças; sem ele, vértice a vértice. */
export function FormRedesenho({
  area,
  rascunho,
  recusa,
  aoIrPara,
  aoMoverParaCentro,
  aoInserirDepois,
  aoRemover,
  aoSalvar,
  aoCancelar,
}: FormRedesenhoProps) {
  const id = useId();
  const editar = useEditarArea();
  const avisar = useAvisar();
  const titulo = useFocoAoMontar<HTMLHeadingElement>();
  const { vertices, furos, alterado, atual } = rascunho;

  async function salvar() {
    if (!alterado) return;
    try {
      const atualizada = await editar.mutateAsync({
        id: area.properties.id,
        dados: { geometry: paraPoligono(vertices, furos) },
      });
      avisar(
        `Forma salva: “${atualizada.properties.nome}”, ${descreverClasses(atualizada.properties.classes)}.`,
      );
      aoSalvar();
    } catch {
      /* mensagem abaixo */
    }
  }

  const erro = erroGeral(editar.error, []);
  return (
    <div className="space-y-4">
      <h2 ref={titulo} tabIndex={-1} className="text-lg font-bold">
        Redesenhar “{area.properties.nome}”
      </h2>
      <ul className="list-disc space-y-1 pl-5 text-sm text-tinta-suave">
        <li>Arraste os vértices para ajustar o contorno.</li>
        <li>Arraste o ponto do meio de uma aresta para criar um vértice.</li>
        <li>Sem mouse ou no toque, escolha o vértice abaixo e use a mira no centro do mapa.</li>
      </ul>
      <div className="space-y-3 rounded-painel bg-superficie-suave p-3">
        <NavegadorVertices
          atual={atual}
          total={vertices.length}
          aoIrPara={aoIrPara}
          aoMoverParaCentro={aoMoverParaCentro}
          aoInserirDepois={aoInserirDepois}
          aoRemover={aoRemover}
        />
        {recusa ? (
          <p role="alert" className="text-sm font-semibold text-erro">
            {recusa}
          </p>
        ) : null}
        <MedidaDoDesenho vertices={vertices} fechado />
      </div>
      <p id={`${id}-estado`} aria-live="polite" className="text-sm font-semibold">
        {alterado ? 'Forma alterada, ainda não salva.' : 'Nenhuma alteração ainda.'}
      </p>
      {erro ? (
        <p role="alert" className="text-sm font-semibold text-erro">
          {erro}
        </p>
      ) : null}
      <div className="flex flex-col gap-2">
        <Botao
          largo
          onClick={() => void salvar()}
          disabled={!alterado}
          carregando={editar.isPending}
          aria-describedby={alterado ? undefined : `${id}-estado`}
        >
          Salvar forma
        </Botao>
        <Botao variante="neutra" largo onClick={aoCancelar}>
          Cancelar
        </Botao>
      </div>
    </div>
  );
}
