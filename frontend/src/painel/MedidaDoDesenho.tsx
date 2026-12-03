import type { Posicao } from '../mapa/anel';
import { areaDoAnel, comprimento } from '../mapa/medida';
import { formatarArea, formatarComprimento } from '../utilitarios/formatar';

export interface MedidaDoDesenhoProps {
  vertices: readonly Posicao[];
  fechado: boolean;
}

/**
 * Área e perímetro do desenho a cada vértice, na mesma unidade da lista de áreas. Aberto, o
 * perímetro é o da linha marcada e a área é a que o polígono teria se fechasse agora. Não é região
 * viva: o leitor de tela já ouve a contagem de vértices, e a medida fica à mão para quem a procura.
 */
export function MedidaDoDesenho({ vertices, fechado }: MedidaDoDesenhoProps) {
  if (vertices.length < 2) return null;
  const area = vertices.length >= 3 ? areaDoAnel(vertices) : null;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-sm tabular-nums">
      {area !== null ? (
        <>
          <dt className="text-tinta-suave">{fechado ? 'Área' : 'Área ao fechar'}</dt>
          <dd>{formatarArea(area)}</dd>
        </>
      ) : null}
      <dt className="text-tinta-suave">{fechado ? 'Perímetro' : 'Comprimento'}</dt>
      <dd>{formatarComprimento(comprimento(vertices, fechado))}</dd>
    </dl>
  );
}
