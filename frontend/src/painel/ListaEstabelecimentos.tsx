import { useQueryClient } from '@tanstack/react-query';
import { LocateFixed, Pencil, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import type { z } from 'zod';
import { chaves, useExcluirEstabelecimento } from '../api/consultas';
import type { ColecaoAreasSchema, FeatureEstabelecimento } from '../api/esquemas';
import { BotaoIcone } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { DialogoConfirmacao } from '../componentes/Dialogo';
import { ROTULO_TIPO } from '../dominio/classes';
import { mudancasDeClasse } from '../dominio/reclassificacao';
import { COR_TIPO } from '../mapa/estilos';
import { juntarClasses } from '../utilitarios/classes';
import { contar } from '../utilitarios/formatar';
import { erroGeral } from './erros';

const LIMITE = 25;

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

export interface ListaEstabelecimentosProps {
  estabelecimentos: FeatureEstabelecimento[];
  destacado: number | null;
  aoMostrar: (estabelecimento: FeatureEstabelecimento) => void;
  aoEditar: (estabelecimento: FeatureEstabelecimento) => void;
  /**
   * Depois da exclusão, com as áreas que mudaram de classe ("Vila residencial passou de escolar
   * para residencial"): a página mostra a faixa de "Desfazer exclusão".
   */
  aoExcluido?: (estabelecimento: FeatureEstabelecimento, mudancas: string[]) => void;
}

/** Busca de estabelecimentos: o caminho do teclado até o que está no mapa. */
export function ListaEstabelecimentos({
  estabelecimentos,
  destacado,
  aoMostrar,
  aoEditar,
  aoExcluido,
}: ListaEstabelecimentosProps) {
  const idBusca = useId();
  const [busca, setBusca] = useState('');
  const [excluindo, setExcluindo] = useState<FeatureEstabelecimento | null>(null);
  const excluir = useExcluirEstabelecimento();
  const cliente = useQueryClient();

  const termo = normalizar(busca.trim());
  const encontrados = estabelecimentos.filter(
    (e) =>
      e.properties.id === destacado || (termo && normalizar(e.properties.nome).includes(termo)),
  );
  const exibidos = encontrados.slice(0, LIMITE);

  async function confirmarExclusao() {
    if (!excluindo) return;
    const antes =
      cliente.getQueryData<z.output<typeof ColecaoAreasSchema>>(chaves.areas)?.features ?? [];
    try {
      await excluir.mutateAsync(excluindo.properties.id);
      const depois =
        cliente.getQueryData<z.output<typeof ColecaoAreasSchema>>(chaves.areas)?.features ?? [];
      setExcluindo(null);
      aoExcluido?.(excluindo, mudancasDeClasse(antes, depois));
    } catch {
      /* o erro aparece dentro do diálogo */
    }
  }

  function fecharDialogo() {
    setExcluindo(null);
    excluir.reset();
  }

  return (
    <div className="space-y-2">
      <label htmlFor={idBusca} className="text-sm font-semibold">
        Buscar pelo nome
      </label>
      <Campo
        id={idBusca}
        type="search"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder={`${estabelecimentos.length} cadastrados`}
      />
      {termo ? (
        <p className="text-xs text-tinta-suave" aria-live="polite">
          {contar(encontrados.length, 'encontrado', 'encontrados')}
          {encontrados.length > LIMITE ? `; mostrando os ${LIMITE} primeiros` : ''}
        </p>
      ) : null}
      <ul className="divide-y divide-linha">
        {exibidos.map((e) => {
          const p = e.properties;
          const ativo = p.id === destacado;
          return (
            <li
              key={p.id}
              aria-current={ativo || undefined}
              className={juntarClasses(
                'flex items-center gap-2 py-1.5',
                ativo && '-mx-1.5 rounded-controle bg-superficie-suave px-1.5',
              )}
            >
              <span
                aria-hidden="true"
                className="size-3 shrink-0 rounded-full"
                style={{ background: COR_TIPO[p.tipo] }}
              />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block truncate font-semibold">{p.nome}</span>
                <span className="block text-tinta-suave">{ROTULO_TIPO[p.tipo]}</span>
              </span>
              <BotaoIcone
                icone={LocateFixed}
                rotulo={`Mostrar ${p.nome} no mapa`}
                onClick={() => aoMostrar(e)}
                data-local-id={p.id}
              />
              <BotaoIcone icone={Pencil} rotulo={`Editar ${p.nome}`} onClick={() => aoEditar(e)} />
              <BotaoIcone
                icone={Trash2}
                rotulo={`Excluir ${p.nome}`}
                onClick={() => setExcluindo(e)}
              />
            </li>
          );
        })}
      </ul>
      <DialogoConfirmacao
        aberto={excluindo !== null}
        aoFechar={fecharDialogo}
        aoConfirmar={() => void confirmarExclusao()}
        titulo={`Excluir “${excluindo?.properties.nome ?? ''}”?`}
        descricao="As áreas que o contêm são reclassificadas sem ele. Logo depois, “Desfazer exclusão” o traz de volta."
        rotuloConfirmar="Excluir local"
        varianteConfirmar="perigo"
        carregando={excluir.isPending}
        erro={erroGeral(excluir.error, [])}
      />
    </div>
  );
}
