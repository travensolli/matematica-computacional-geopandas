import { Pentagon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { FeatureArea } from '../api/esquemas';
import { Botao } from '../componentes/Botao';
import { EstadoVazio } from '../componentes/Estados';
import { Amostra } from '../componentes/MarcaClasse';
import { aparencia, type Aparencia, descreverClasses, PLURAL_TIPO } from '../dominio/classes';
import { juntarClasses } from '../utilitarios/classes';
import { contar, formatarArea } from '../utilitarios/formatar';

function resumoContagem(area: FeatureArea['properties']): string {
  const partes = [
    area.escolas ? contar(area.escolas, 'escola', PLURAL_TIPO.escola) : null,
    area.industrias ? contar(area.industrias, 'indústria', PLURAL_TIPO.industria) : null,
    area.residencias ? contar(area.residencias, 'residência', PLURAL_TIPO.residencia) : null,
  ].filter(Boolean);
  return partes.length ? partes.join(', ') : 'nenhum local';
}

export interface ListaAreasProps {
  areas: FeatureArea[];
  selecionada: number | null;
  aoSelecionar: (area: FeatureArea) => void;
  /**
   * Ações da área selecionada (renomear, redesenhar, excluir), com texto, abaixo dela. Só numa
   * linha por vez: três ícones sem rótulo em cada linha não diziam nada no toque.
   */
  acoes?: (area: FeatureArea) => ReactNode;
  /** As classes ligadas na legenda do mapa: a lista mostra o mesmo que o mapa. */
  aparencias?: Record<Aparencia, boolean>;
  /** Religa todas as classes na legenda. */
  aoMostrarTodas?: () => void;
  /** O próximo passo da lista vazia: desenhar a primeira área. */
  aoNovaArea?: () => void;
}

/**
 * As áreas cadastradas, com zoom ao escolher uma. O filtro por classe é o da legenda do mapa: a
 * lista mostra as mesmas áreas que o mapa, e diz quando há classes desligadas.
 */
export function ListaAreas({
  areas,
  selecionada,
  aoSelecionar,
  acoes,
  aparencias,
  aoMostrarTodas,
  aoNovaArea,
}: ListaAreasProps) {
  const visiveis = aparencias
    ? areas.filter((area) => aparencias[aparencia(area.properties.classes)])
    : areas;
  const filtrada = visiveis.length < areas.length;

  if (areas.length === 0) {
    return (
      <EstadoVazio
        titulo="Nenhuma área cadastrada ainda."
        acao={
          aoNovaArea ? (
            <Botao tamanho="pequeno" icone={Pentagon} onClick={aoNovaArea}>
              Desenhar a primeira área
            </Botao>
          ) : null
        }
      >
        Uma área é um conjunto de pontos desenhado sobre o mapa; a classe vem dos locais dentro
        dela.
      </EstadoVazio>
    );
  }

  return (
    <div className="space-y-2">
      {filtrada ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1" aria-live="polite">
          <p className="text-sm text-tinta-suave">
            {contar(visiveis.length, 'área à vista', 'áreas à vista')} de {areas.length}: as outras
            classes estão desligadas na legenda.
          </p>
          {aoMostrarTodas ? (
            <Botao variante="neutra" tamanho="pequeno" onClick={aoMostrarTodas}>
              Mostrar todas
            </Botao>
          ) : null}
        </div>
      ) : (
        <p className="text-xs text-tinta-suave" aria-live="polite">
          {contar(areas.length, 'área', 'áreas')}
        </p>
      )}
      <ul className="divide-y divide-linha">
        {visiveis.map((area) => {
          const p = area.properties;
          const ativa = selecionada === p.id;
          return (
            <li key={p.id} className={juntarClasses(ativa && 'bg-superficie-suave')}>
              <button
                type="button"
                onClick={() => aoSelecionar(area)}
                aria-current={ativa || undefined}
                data-area-id={p.id}
                className="flex min-h-toque w-full items-start gap-2.5 rounded-controle px-1.5 py-2 text-left hover:bg-superficie-suave active:bg-linha"
              >
                <Amostra aparencia={aparencia(p.classes)} className="mt-0.5" />
                <span className="min-w-0">
                  <span className="block font-semibold">{p.nome}</span>
                  <span className="block text-sm text-tinta-suave">
                    {descreverClasses(p.classes)}, {formatarArea(p.area_m2)}
                  </span>
                  <span className="block text-sm text-tinta-suave">{resumoContagem(p)}</span>
                </span>
              </button>
              {acoes && ativa ? (
                <div className="flex flex-wrap gap-1.5 pr-1.5 pb-2 pl-8.5">{acoes(area)}</div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
