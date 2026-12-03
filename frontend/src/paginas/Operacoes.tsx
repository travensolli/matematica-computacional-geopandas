import { ArrowLeftRight, Pentagon } from 'lucide-react';
import { useId } from 'react';
import {
  useAreas,
  useEstabelecimentos,
  useMunicipio,
  useOperacao,
  useRelacoes,
} from '../api/consultas';
import { type Operacao, OperacaoSchema } from '../api/esquemas';
import { Botao, BotaoLink } from '../componentes/Botao';
import { Selecao } from '../componentes/Campo';
import { EstadoErro, EstadoVazio, Esqueleto } from '../componentes/Estados';
import { LimiteDeErro } from '../componentes/LimiteDeErro';
import { SeletorSegmentado } from '../componentes/SeletorSegmentado';
import { BotaoCompartilhar } from '../componentes/BotaoCompartilhar';
import { useRolarAteAncora } from '../hooks/ancora';
import { useFundoNaUrl } from '../hooks/fundo-na-url';
import { lerId, type MudancaParametros, useParametrosUrl } from '../hooks/parametros-url';
import { useTituloPagina } from '../hooks/titulo-pagina';
import { PainelComMapa } from '../layout/PainelComMapa';
import { usePainelComMapa } from '../layout/painel-com-mapa';
import { MapaOperacao } from '../operacoes/MapaOperacao';
import { OPERACOES, ORDEM_OPERACOES } from '../operacoes/operacoes';
import { ProdutoCartesiano } from '../operacoes/ProdutoCartesiano';
import { RelacoesAreas } from '../operacoes/RelacoesAreas';
import { ResultadoOperacaoCartao } from '../operacoes/ResultadoOperacao';
import { contar, formatarArea } from '../utilitarios/formatar';

/* O símbolo e o nome à vista; o leitor de tela lê só o nome, sem soletrar o símbolo antes. */
const OPCOES = ORDEM_OPERACOES.map((op) => ({
  valor: op,
  rotulo: (
    <>
      <span aria-hidden="true" className="notacao text-[1.05rem]">
        {OPERACOES[op].simbolo}
      </span>
      <span>{OPERACOES[op].nome}</span>
    </>
  ),
}));

/**
 * O endereço com A, B e a operação sempre explícitos: sem eles, o link abriria as duas primeiras
 * áreas do cadastro de quem o recebe, que podem ser outras. O mapa base já está na URL.
 */
function enderecoDaOperacao(a: number | null, b: number | null, operacao: Operacao): string {
  const url = new URL(window.location.href);
  url.hash = '';
  if (a !== null) url.searchParams.set('a', String(a));
  if (b !== null) url.searchParams.set('b', String(b));
  url.searchParams.set('op', operacao);
  return url.href;
}

export default function PaginaOperacoes() {
  useTituloPagina('Operações');
  useFundoNaUrl();
  const idCampoA = useId();
  const idCampoB = useId();
  const [parametros, mudarParametros] = useParametrosUrl();
  const painel = usePainelComMapa();

  const areas = useAreas();
  const estabelecimentos = useEstabelecimentos();
  const municipio = useMunicipio();
  const lista = areas.data?.features ?? [];

  const idA = lerId(parametros.get('a')) ?? lista[0]?.properties.id ?? null;
  const idB = lerId(parametros.get('b')) ?? lista[1]?.properties.id ?? null;
  const operacao: Operacao = OperacaoSchema.safeParse(parametros.get('op')).data ?? 'interseccao';
  const areaA = lista.find((a) => a.properties.id === idA);
  const areaB = lista.find((a) => a.properties.id === idB);
  const escolhidas = areaA && areaB;

  const resultado = useOperacao(escolhidas ? idA : null, escolhidas ? idB : null, operacao);
  const relacoes = useRelacoes(escolhidas ? idA : null, escolhidas ? idB : null);

  useRolarAteAncora(areas.isSuccess);

  /* Fixa na URL as áreas mostradas por padrão: mudar só a operação não as troca depois. O
     resultado muda no mapa: com o painel em tela cheia, ele volta para a metade. */
  function mudar(valores: MudancaParametros) {
    mudarParametros({
      a: parametros.has('a') ? undefined : idA,
      b: parametros.has('b') ? undefined : idB,
      ...valores,
    });
    painel.mostrarMapa();
  }

  const r = resultado.data;
  const anuncio = r
    ? `${OPERACOES[r.operacao].nome}: ${r.vazio ? 'conjunto vazio' : formatarArea(r.area_m2)}, ${contar(r.estabelecimentos.length, 'local dentro', 'locais dentro')}.`
    : '';

  return (
    <PainelComMapa
      controle={painel}
      rotulo="Painel de operações"
      resumo={anuncio ? <span className="line-clamp-2">{anuncio}</span> : null}
      anuncio={anuncio}
      mapa={
        <LimiteDeErro titulo="O mapa não abriu." className="absolute inset-0 z-(--z-sobre-o-mapa)">
          <MapaOperacao
            areaA={areaA}
            areaB={areaB}
            resultado={resultado.data}
            estabelecimentos={estabelecimentos.data?.features}
            municipio={municipio.data}
          />
        </LimiteDeErro>
      }
    >
      <div className="space-y-7 p-4">
        <header>
          <h1 className="text-xl font-bold">Operações entre áreas</h1>
          <p className="prosa mt-1 text-sm text-tinta-suave">
            Escolha duas áreas e uma operação. O backend aplica a operação com o overlay do
            GeoPandas e devolve o conjunto resultante, desenhado no mapa.
          </p>
        </header>

        {areas.isError ? (
          <EstadoErro erro={areas.error} aoTentarDeNovo={() => void areas.refetch()} />
        ) : areas.isPending ? (
          <Esqueleto rotulo="Carregando as áreas" linhas={4} />
        ) : lista.length < 2 ? (
          <EstadoVazio
            titulo="São precisas duas áreas."
            acao={
              <BotaoLink to="/mapa" state={{ modo: 'area' }} tamanho="pequeno" icone={Pentagon}>
                Desenhar uma área no mapa
              </BotaoLink>
            }
          >
            {lista.length === 1
              ? `Só há uma área cadastrada, ${lista[0]?.properties.nome}. Desenhe mais uma no mapa para operar com as duas.`
              : 'Cadastre ao menos duas áreas no mapa para operar com elas.'}
          </EstadoVazio>
        ) : (
          <section aria-label="Escolha das áreas e da operação" className="space-y-4">
            <div className="space-y-2">
              <div>
                <label htmlFor={idCampoA} className="text-sm font-semibold">
                  Conjunto <span className="notacao">A</span>
                </label>
                <Selecao
                  id={idCampoA}
                  className="mt-1 text-sm"
                  value={idA ?? ''}
                  onChange={(e) => mudar({ a: e.target.value })}
                >
                  {lista.map((a) => (
                    <option key={a.properties.id} value={a.properties.id}>
                      {a.properties.nome}
                    </option>
                  ))}
                </Selecao>
              </div>
              <Botao
                variante="discreta"
                tamanho="pequeno"
                icone={ArrowLeftRight}
                onClick={() => mudar({ a: idB, b: idA })}
                className="-ml-2.5"
              >
                Trocar A e B
              </Botao>
              <div>
                <label htmlFor={idCampoB} className="text-sm font-semibold">
                  Conjunto <span className="notacao">B</span>
                </label>
                <Selecao
                  id={idCampoB}
                  className="mt-1 text-sm"
                  value={idB ?? ''}
                  onChange={(e) => mudar({ b: e.target.value })}
                >
                  {lista.map((a) => (
                    <option key={a.properties.id} value={a.properties.id}>
                      {a.properties.nome}
                    </option>
                  ))}
                </Selecao>
              </div>
            </div>
            <SeletorSegmentado
              rotulo="Operação"
              rotuloVisivel
              valor={operacao}
              aoMudar={(op) => mudar({ op })}
              opcoes={OPCOES}
            />
          </section>
        )}

        {escolhidas ? (
          <>
            <ResultadoOperacaoCartao
              resultado={resultado.data}
              carregando={resultado.isPending}
              erro={resultado.error}
              aoTentarDeNovo={() => void resultado.refetch()}
              estabelecimentos={estabelecimentos.data?.features}
            />
            {r ? (
              <BotaoCompartilhar
                titulo={`${OPERACOES[r.operacao].nome} de ${r.a.nome} e ${r.b.nome}`}
                endereco={() => enderecoDaOperacao(idA, idB, operacao)}
                oQueAbre="Quem abrir o link verá estas mesmas áreas e operação."
              />
            ) : null}
            <RelacoesAreas
              relacoes={relacoes.data}
              carregando={relacoes.isPending}
              erro={relacoes.error}
              aoTentarDeNovo={() => void relacoes.refetch()}
            />
          </>
        ) : lista.length >= 2 ? (
          <EstadoVazio
            titulo="Escolha duas áreas que existam."
            acao={
              <Botao
                variante="neutra"
                tamanho="pequeno"
                onClick={() => mudar({ a: lista[0]?.properties.id, b: lista[1]?.properties.id })}
              >
                Usar as duas primeiras áreas
              </Botao>
            }
          >
            O endereço aponta para uma área que não está mais cadastrada.
          </EstadoVazio>
        ) : null}

        <ProdutoCartesiano />
      </div>
    </PainelComMapa>
  );
}
