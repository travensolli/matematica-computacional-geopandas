import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, LocateFixed, MapPinPlus, Pencil, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import type { z } from 'zod';
import { chaves, useExcluirEstabelecimento } from '../api/consultas';
import type {
  ColecaoAreasSchema,
  FeatureEstabelecimento,
  TipoEstabelecimento,
} from '../api/esquemas';
import { Botao, BotaoIcone } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { DialogoConfirmacao } from '../componentes/Dialogo';
import { EstadoVazio } from '../componentes/Estados';
import { SeletorSegmentado } from '../componentes/SeletorSegmentado';
import { PLURAL_TIPO, ROTULO_TIPO, TIPOS } from '../dominio/classes';
import { mudancasDeClasse } from '../dominio/reclassificacao';
import { COR_TIPO } from '../mapa/estilos';
import { juntarClasses } from '../utilitarios/classes';
import { contar, formatarInteiro } from '../utilitarios/formatar';
import { contemTermo, normalizar } from '../utilitarios/texto';
import { erroGeral } from './erros';

/** Quantos locais a lista mostra de cada vez: a semente tem quase seis mil. */
const PAGINA = 25;

type FiltroTipo = TipoEstabelecimento | 'todos';

function maiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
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
  /** O próximo passo da lista vazia: marcar o primeiro local. */
  aoNovoLocal?: () => void;
}

/**
 * Os locais cadastrados, à vista desde o começo: filtro por tipo, com a contagem de cada um, e
 * pelo nome, de 25 em 25. É também o caminho do teclado até cada marcador do mapa.
 */
export function ListaEstabelecimentos({
  estabelecimentos,
  destacado,
  aoMostrar,
  aoEditar,
  aoExcluido,
  aoNovoLocal,
}: ListaEstabelecimentosProps) {
  const idBusca = useId();
  const [busca, setBusca] = useState('');
  const [tipo, setTipo] = useState<FiltroTipo>('todos');
  const [quantos, setQuantos] = useState(PAGINA);
  const [excluindo, setExcluindo] = useState<FeatureEstabelecimento | null>(null);
  const excluir = useExcluirEstabelecimento();
  const cliente = useQueryClient();

  const termo = normalizar(busca.trim());
  const doTipo = (alvo: FiltroTipo) =>
    alvo === 'todos'
      ? estabelecimentos
      : estabelecimentos.filter((e) => e.properties.tipo === alvo);
  const encontrados = doTipo(tipo).filter((e) => contemTermo(e.properties.nome, termo));
  const filtrada = encontrados.length < estabelecimentos.length;
  const pagina = encontrados.slice(0, quantos);
  /* O local destacado no mapa fica sempre na lista, mesmo fora do filtro ou da página. */
  const foraDaPagina =
    destacado === null || pagina.some((e) => e.properties.id === destacado)
      ? undefined
      : estabelecimentos.find((e) => e.properties.id === destacado);
  const exibidos = foraDaPagina ? [foraDaPagina, ...pagina] : pagina;
  const restantes = encontrados.length - pagina.length;

  const opcoesTipo = [
    { valor: 'todos' as const, rotulo: `Todos (${formatarInteiro(estabelecimentos.length)})` },
    ...TIPOS.map((t) => ({
      valor: t,
      rotulo: `${maiuscula(PLURAL_TIPO[t])} (${formatarInteiro(doTipo(t).length)})`,
    })),
  ];

  /** Um filtro novo volta à primeira página. */
  function mudarFiltro(mudar: () => void) {
    mudar();
    setQuantos(PAGINA);
  }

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

  if (estabelecimentos.length === 0) {
    return (
      <EstadoVazio
        titulo="Nenhum local cadastrado ainda."
        acao={
          aoNovoLocal ? (
            <Botao tamanho="pequeno" icone={MapPinPlus} onClick={aoNovoLocal}>
              Marcar o primeiro local
            </Botao>
          ) : null
        }
      >
        Os locais são os elementos dos conjuntos: a classe de cada área vem deles.
      </EstadoVazio>
    );
  }

  return (
    <div className="space-y-2">
      <SeletorSegmentado
        rotulo="Filtrar locais por tipo"
        valor={tipo}
        aoMudar={(novo) => mudarFiltro(() => setTipo(novo))}
        opcoes={opcoesTipo}
      />
      <label htmlFor={idBusca} className="block pt-1 text-sm font-semibold">
        Buscar pelo nome
      </label>
      <Campo
        id={idBusca}
        type="search"
        value={busca}
        onChange={(e) => mudarFiltro(() => setBusca(e.target.value))}
      />
      <p className="text-xs text-tinta-suave" aria-live="polite">
        {filtrada
          ? `${contar(encontrados.length, 'local', 'locais')} de ${formatarInteiro(estabelecimentos.length)}`
          : contar(estabelecimentos.length, 'local', 'locais')}
        {restantes > 0 ? `; mostrando ${formatarInteiro(pagina.length)}` : ''}
      </p>
      {encontrados.length === 0 ? (
        <p className="text-sm text-tinta-suave">
          {termo ? 'Nenhum local com esse nome.' : 'Nenhum local deste tipo.'}
        </p>
      ) : null}
      <ul aria-label="Locais cadastrados" className="divide-y divide-linha">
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
              {/* O nome inteiro, quebrando a linha: cortado com reticências, dois locais de nome
                  parecido ficariam iguais na lista. */}
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-semibold break-words">{p.nome}</span>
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
      {restantes > 0 ? (
        <Botao
          variante="neutra"
          tamanho="pequeno"
          icone={ChevronDown}
          onClick={() => setQuantos((atual) => atual + PAGINA)}
        >
          {`Mostrar mais ${formatarInteiro(Math.min(PAGINA, restantes))}`}
        </Botao>
      ) : null}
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
