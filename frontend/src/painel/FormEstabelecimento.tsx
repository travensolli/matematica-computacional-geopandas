import { useQueryClient } from '@tanstack/react-query';
import { Factory, House, LocateFixed, School } from 'lucide-react';
import { useId, type FormEvent } from 'react';
import type { z } from 'zod';
import { chaves, useCriarEstabelecimento, useEditarEstabelecimento } from '../api/consultas';
import type {
  ColecaoAreasSchema,
  FeatureEstabelecimento,
  TipoEstabelecimento,
} from '../api/esquemas';
import { useAvisar } from '../componentes/avisos-contexto';
import { Botao } from '../componentes/Botao';
import { CampoTexto } from '../componentes/CampoTexto';
import { SeletorSegmentado } from '../componentes/SeletorSegmentado';
import { ROTULO_TIPO } from '../dominio/classes';
import { mudancasDeClasse } from '../dominio/reclassificacao';
import { useFocoAoMontar } from '../hooks/foco';
import type { Posicao } from '../mapa/anel';
import type { RascunhoLocal } from '../mapa/estado';
import { listarComE } from '../utilitarios/formatar';
import { CamposCoordenada } from './CamposCoordenada';
import { erroDoCampo, erroGeral } from './erros';
import { useCamposDaPosicao } from './texto-coordenada';

type Colecao = z.output<typeof ColecaoAreasSchema>;

const OPCOES_TIPO = [
  { valor: 'escola' as const, rotulo: 'Escola', icone: School },
  { valor: 'industria' as const, rotulo: 'Indústria', icone: Factory },
  { valor: 'residencia' as const, rotulo: 'Residência', icone: House },
];

export interface FormEstabelecimentoProps {
  rascunho: RascunhoLocal;
  /** Local em edição; sem ele, o formulário cadastra um novo. */
  editando: FeatureEstabelecimento | null;
  aoPosicionar: (posicao: Posicao | null) => void;
  aoMudarTipo: (tipo: TipoEstabelecimento) => void;
  aoNomear: (nome: string) => void;
  /** O centro do mapa, onde fica a mira: o caminho sem mouse para pôr o local no mapa. */
  centroDoMapa: () => Posicao | null;
  aoSalvar: (local: FeatureEstabelecimento) => void;
  aoCancelar: () => void;
}

function oQueFalta({ posicao, nome }: RascunhoLocal): string | null {
  const falta = [
    posicao ? null : 'marcar a localização',
    nome.trim() ? null : 'dar um nome ao local',
  ].filter((item): item is string => item !== null);
  return falta.length ? `Para salvar, falta ${listarComE(falta)}.` : null;
}

/** O título da edição, que recebe o foco quando ela abre: diz qual local muda. */
function TituloDaEdicao({ nome }: { nome: string }) {
  const titulo = useFocoAoMontar<HTMLHeadingElement>();
  return (
    <h2 ref={titulo} tabIndex={-1} className="text-lg font-bold">
      Editar “{nome}”
    </h2>
  );
}

/**
 * Cadastro e edição de um local: tipo e nome aqui; a localização no mapa (clique, arraste do
 * marcador ou o centro do mapa) ou digitada. Na edição, um título diz qual local muda, porque o
 * seletor de modo do mapa some.
 */
export function FormEstabelecimento({
  rascunho,
  editando,
  aoPosicionar,
  aoMudarTipo,
  aoNomear,
  centroDoMapa,
  aoSalvar,
  aoCancelar,
}: FormEstabelecimentoProps) {
  const id = useId();
  const criar = useCriarEstabelecimento();
  const editar = useEditarEstabelecimento();
  const mutacao = editando ? editar : criar;
  const cliente = useQueryClient();
  const avisar = useAvisar();
  const { posicao, tipo, nome } = rascunho;
  const campos = useCamposDaPosicao(posicao, aoPosicionar);
  const falta = oQueFalta(rascunho);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (!posicao || falta) return;
    const antes = cliente.getQueryData<Colecao>(chaves.areas)?.features ?? [];
    const dados = { nome, tipo, lat: posicao.lat, lng: posicao.lng };
    try {
      const salvo = editando
        ? await editar.mutateAsync({ id: editando.properties.id, dados })
        : await criar.mutateAsync(dados);
      const depois = cliente.getQueryData<Colecao>(chaves.areas)?.features ?? [];
      const mudancas = mudancasDeClasse(antes, depois);
      avisar(
        `${ROTULO_TIPO[tipo]} salva: “${nome.trim()}”.` +
          (mudancas.length ? ` ${mudancas.join('; ')}.` : ''),
      );
      mutacao.reset();
      aoSalvar(salvo);
    } catch {
      /* o erro aparece junto do campo */
    }
  }

  function usarCentro() {
    const centro = centroDoMapa();
    if (centro) aoPosicionar(centro);
  }

  const outroErro = erroGeral(mutacao.error, ['nome', 'tipo', 'lat', 'lng']);
  const erroPosicao = erroDoCampo(mutacao.error, 'lat') ?? erroDoCampo(mutacao.error, 'lng');

  return (
    <form onSubmit={salvar} noValidate className="space-y-4">
      {editando ? <TituloDaEdicao nome={editando.properties.nome} /> : null}
      <SeletorSegmentado
        rotulo="Tipo de local"
        rotuloVisivel
        valor={tipo}
        aoMudar={aoMudarTipo}
        opcoes={OPCOES_TIPO}
      />
      <CampoTexto
        rotulo="Nome"
        placeholder={
          tipo === 'escola'
            ? 'Ex.: Fatec Jacareí'
            : tipo === 'industria'
              ? 'Ex.: Metalúrgica'
              : 'Ex.: Residência 12'
        }
        maxLength={120}
        aria-required="true"
        value={nome}
        onChange={(e) => aoNomear(e.target.value)}
        erro={erroDoCampo(mutacao.error, 'nome')}
      />
      <div className="space-y-2 rounded-painel bg-superficie-suave p-3">
        <CamposCoordenada
          legenda="Localização"
          texto={campos.texto}
          aoMudar={campos.mudar}
          aoSair={campos.sair}
          erro={campos.erro}
        >
          <p className="text-xs text-tinta-suave">
            {posicao
              ? 'Arraste o marcador, clique de novo no mapa ou digite para ajustar.'
              : 'Clique no mapa, digite as coordenadas ou centre a mira e use o centro do mapa.'}
          </p>
          <Botao variante="neutra" tamanho="pequeno" icone={LocateFixed} onClick={usarCentro}>
            Usar o centro do mapa
          </Botao>
        </CamposCoordenada>
        {erroPosicao ? (
          <p role="alert" className="text-sm font-semibold text-erro">
            {erroPosicao}
          </p>
        ) : null}
      </div>
      {outroErro ? (
        <p role="alert" className="text-sm font-semibold text-erro">
          {outroErro}
        </p>
      ) : null}
      <div className="flex flex-col gap-2">
        <Botao
          type="submit"
          largo
          disabled={falta !== null}
          carregando={mutacao.isPending}
          aria-describedby={falta ? `${id}-falta` : undefined}
        >
          {editando ? 'Salvar alterações' : 'Salvar local'}
        </Botao>
        {falta ? (
          <p id={`${id}-falta`} className="text-sm text-tinta-suave">
            {falta}
          </p>
        ) : null}
        {editando ? (
          <Botao variante="neutra" largo onClick={aoCancelar}>
            Cancelar edição
          </Botao>
        ) : null}
      </div>
    </form>
  );
}
