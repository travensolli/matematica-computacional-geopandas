import { useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Crosshair, MapPinPlus, Pentagon, Undo2, X } from 'lucide-react';
import { type Dispatch, type ReactNode, useEffect } from 'react';
import type { z } from 'zod';
import {
  chaves,
  useAreas,
  useConsultaPonto,
  useEstabelecimentos,
  useMunicipio,
  useRestaurarArea,
  useRestaurarEstabelecimento,
  useSobreposicoes,
} from '../api/consultas';
import type { ColecaoAreasSchema, FeatureArea, FeatureEstabelecimento } from '../api/esquemas';
import { useAvisar } from '../componentes/avisos-contexto';
import { Botao } from '../componentes/Botao';
import { DialogoConfirmacao } from '../componentes/Dialogo';
import { EstadoErro, Esqueleto } from '../componentes/Estados';
import { Faixa } from '../componentes/Faixa';
import { SeletorSegmentado } from '../componentes/SeletorSegmentado';
import { mudancasDeClasse } from '../dominio/reclassificacao';
import { useFocoPendente } from '../hooks/foco';
import { useSelecaoNoMapa } from '../hooks/selecao-no-mapa';
import type { ControlePainel } from '../layout/painel-com-mapa';
import type { Posicao } from '../mapa/anel';
import { type ControleMapa, limitesDasGeometrias } from '../mapa/controle';
import {
  type Acao,
  type Confirmacao,
  edicaoAlterada,
  type EstadoMapa,
  type Exclusao,
  type Modo,
  modoAtivo,
  type PedidoDeEdicao,
  rascunhoLocalAtivo,
} from '../mapa/estado';
import { descreverRascunho } from '../mapa/rascunho-guardado';
import { AcoesArea } from './AcoesArea';
import { BaixarAreas } from './BaixarAreas';
import { BuscaNoMapa } from './BuscaNoMapa';
import { ConsultaPorCoordenada } from './ConsultaPorCoordenada';
import { erroGeral } from './erros';
import { FormArea } from './FormArea';
import { FormEstabelecimento } from './FormEstabelecimento';
import { FormRedesenho } from './FormRedesenho';
import { ListaAreas } from './ListaAreas';
import { ListaEstabelecimentos } from './ListaEstabelecimentos';
import { ListaSobreposicoes, type Sobreposicao } from './ListaSobreposicoes';
import { ResultadoConsulta } from './ResultadoConsulta';

type Colecao = z.output<typeof ColecaoAreasSchema>;

const MODOS = [
  { valor: 'consultar' as const, rotulo: 'Consultar', icone: Crosshair },
  { valor: 'area' as const, rotulo: 'Nova área', icone: Pentagon },
  { valor: 'estabelecimento' as const, rotulo: 'Novo local', icone: MapPinPlus },
];

/** Os alvos de foco depois de cada ação (4.2.5). */
const FOCO = {
  area: (id: number) => `[data-area-id="${id}"]`,
  local: (id: number) => `[data-local-id="${id}"]`,
  resultado: '#titulo-resultado',
  modo: '#consulta [role="radio"][aria-checked="true"]',
  areas: '#titulo-areas',
  locais: '#titulo-estabelecimentos',
};

function posicaoDo(local: FeatureEstabelecimento): Posicao {
  const [lng = 0, lat = 0] = local.geometry.coordinates;
  return { lat, lng };
}

function SecaoRecolhivel({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-toque cursor-pointer list-none items-center gap-1.5 rounded-controle text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden="true"
          className="size-4 transition-transform duration-(--duracao-curta) group-open:rotate-90"
        />
        {titulo}
      </summary>
      <div className="pt-2">{children}</div>
    </details>
  );
}

/** Título, texto e botões de cada confirmação antes de descartar trabalho (4.2.3). */
function textosDaConfirmacao(confirmacao: Confirmacao, estado: EstadoMapa) {
  const { ferramenta } = estado;
  const emEdicao =
    ferramenta.tipo === 'redesenho'
      ? ferramenta.area.properties.nome
      : ferramenta.tipo === 'estabelecimento'
        ? (ferramenta.editando?.properties.nome ?? '')
        : '';
  switch (confirmacao.tipo) {
    case 'recomecar':
      return {
        titulo: 'Recomeçar o desenho?',
        descricao: `Os ${estado.area.vertices.length} vértices marcados serão apagados. O nome digitado continua.`,
        confirmar: 'Recomeçar desenho',
        voltar: 'Continuar desenhando',
      };
    case 'cancelar-redesenho':
      return {
        titulo: `Descartar a nova forma de “${emEdicao}”?`,
        descricao: 'A área continua com a forma que estava salva.',
        confirmar: 'Descartar forma',
        voltar: 'Continuar redesenhando',
      };
    case 'trocar-edicao':
    case 'trocar-modo':
      return {
        titulo: `Descartar as mudanças em “${emEdicao}”?`,
        descricao: 'Elas ainda não foram salvas. Para guardá-las, volte e salve antes.',
        confirmar: 'Descartar mudanças',
        voltar: 'Continuar editando',
      };
  }
}

function textoDaExclusao(exclusao: Exclusao): string {
  const verbo = exclusao.tipo === 'area' ? 'excluída' : 'excluído';
  return `“${exclusao.nome}” foi ${verbo}.${exclusao.detalhe ? ` ${exclusao.detalhe}` : ''}`;
}

export interface PainelMapaProps {
  estado: EstadoMapa;
  despachar: Dispatch<Acao>;
  /** Os comandos ao mapa. O painel não importa o Leaflet: por isso é testável no jsdom. */
  controle: ControleMapa;
  painel: ControlePainel;
}

/**
 * O painel da tela Mapa: o seletor de modo, os formulários de cada ferramenta, a consulta e as
 * listas. Lê o cadastro e a URL e muda o estado da página pelo redutor; ao mapa, só dá comandos.
 */
export function PainelMapa({ estado, despachar, controle, painel }: PainelMapaProps) {
  const { ponto, selecionada, consultar, limparConsulta, selecionar } = useSelecaoNoMapa();
  const areas = useAreas();
  const estabelecimentos = useEstabelecimentos();
  const sobreposicoes = useSobreposicoes();
  const municipio = useMunicipio();
  const consulta = useConsultaPonto(ponto);
  const restaurarArea = useRestaurarArea();
  const restaurarLocal = useRestaurarEstabelecimento();
  const cliente = useQueryClient();
  const avisar = useAvisar();
  const pedirFoco = useFocoPendente();
  const { mostrarMapa, forma } = painel;

  const modo = modoAtivo(estado);
  const { ferramenta, exclusao, confirmacao, oferta } = estado;

  /* Na folha, o resultado de um clique no mapa chega ao painel, que pode estar rolado para baixo:
     a seção da consulta volta à vista. */
  const dadosDaConsulta = consulta.data;
  useEffect(() => {
    if (forma === 'folha' && dadosDaConsulta) {
      document.getElementById('consulta')?.scrollIntoView({ block: 'nearest' });
    }
  }, [forma, dadosDaConsulta]);

  function trocarModo(novo: Modo) {
    despachar({ tipo: 'trocar-modo', modo: novo });
    // Desenhar e marcar um local acontecem no mapa.
    if (novo !== 'consultar') mostrarMapa();
  }

  /** O próximo passo de uma lista vazia: a ferramenta, com o foco no modo marcado. Com uma edição
      alterada em curso, a confirmação vem antes, e o resto só depois dela. */
  function comecar(novo: Modo) {
    if (edicaoAlterada(estado)) {
      despachar({ tipo: 'trocar-modo', modo: novo });
      return;
    }
    trocarModo(novo);
    pedirFoco(FOCO.modo);
  }

  function consultarPeloFormulario(lat: number, lng: number) {
    consultar(lat, lng);
    controle.irPara({ lat, lng });
    mostrarMapa();
    pedirFoco(FOCO.resultado);
  }

  function selecionarArea(area: FeatureArea) {
    selecionar(area.properties.id);
    controle.enquadrar(limitesDasGeometrias([area.geometry]), { margem: 40, maxZoom: 17 });
    mostrarMapa();
  }

  /** A sobreposição enquadrada, com a camada ligada: desligada na legenda, nada se veria. */
  function mostrarSobreposicao(sobreposicao: Sobreposicao) {
    if (!estado.camadas.sobreposicoes) {
      despachar({ tipo: 'mudar-camadas', camadas: { ...estado.camadas, sobreposicoes: true } });
    }
    controle.enquadrar(limitesDasGeometrias([sobreposicao.geometry]), { margem: 40, maxZoom: 18 });
    mostrarMapa();
  }

  function mostrarLocal(local: FeatureEstabelecimento) {
    despachar({ tipo: 'destacar-local', id: local.properties.id });
    controle.irPara(posicaoDo(local), 17);
    mostrarMapa();
  }

  /** O mapa vai até o que vai ser editado. */
  function levarAoMapa(pedido: PedidoDeEdicao) {
    if (pedido.tipo === 'redesenhar') {
      controle.enquadrar(limitesDasGeometrias([pedido.area.geometry]), { margem: 48 });
    } else {
      controle.irPara(posicaoDo(pedido.local), 16);
    }
    mostrarMapa();
  }

  /** Começar uma edição; com outra alterada em curso, a confirmação vem antes. */
  function editar(pedido: PedidoDeEdicao) {
    const confirmar = edicaoAlterada(estado);
    despachar(pedido);
    if (!confirmar) levarAoMapa(pedido);
  }

  function confirmar() {
    if (!confirmacao) return;
    despachar({ tipo: 'confirmar' });
    if (confirmacao.tipo === 'trocar-edicao') levarAoMapa(confirmacao.depois);
    if (confirmacao.tipo === 'trocar-modo') {
      if (confirmacao.modo !== 'consultar') mostrarMapa();
      pedirFoco(FOCO.modo);
    }
    if (confirmacao.tipo === 'cancelar-redesenho' && ferramenta.tipo === 'redesenho') {
      pedirFoco(FOCO.area(ferramenta.area.properties.id));
    }
  }

  function cancelarRedesenho() {
    if (ferramenta.tipo !== 'redesenho') return;
    despachar({ tipo: 'pedir-cancelar-redesenho' });
    if (!estado.redesenho?.alterado) pedirFoco(FOCO.area(ferramenta.area.properties.id));
  }

  function concluirRedesenho() {
    if (ferramenta.tipo !== 'redesenho') return;
    const { id } = ferramenta.area.properties;
    despachar({ tipo: 'redesenho-salvo' });
    selecionar(id);
    mostrarMapa();
    pedirFoco(FOCO.area(id));
  }

  function centroOuNada(): Posicao | null {
    return controle.centro();
  }

  function irParaVertice(indice: number) {
    const vertices = estado.redesenho?.vertices ?? [];
    if (!vertices.length) return;
    despachar({ tipo: 'ir-para-vertice', indice });
    const alvo = vertices[((indice % vertices.length) + vertices.length) % vertices.length];
    if (alvo) controle.mostrar(alvo);
  }

  function excluiuArea(area: FeatureArea) {
    const { id, nome } = area.properties;
    if (selecionada === id) selecionar(null);
    despachar({ tipo: 'excluido', exclusao: { tipo: 'area', id, nome, detalhe: '' } });
  }

  function excluiuLocal(local: FeatureEstabelecimento, mudancas: string[]) {
    const { id, nome } = local.properties;
    const detalhe = mudancas.length ? `${mudancas.join('; ')}.` : '';
    despachar({ tipo: 'excluido', exclusao: { tipo: 'local', id, nome, detalhe } });
  }

  async function desfazerExclusao() {
    if (!exclusao) return;
    try {
      if (exclusao.tipo === 'area') {
        const area = await restaurarArea.mutateAsync(exclusao.id);
        despachar({ tipo: 'dispensar-exclusao' });
        avisar(`“${area.properties.nome}” foi restaurada.`);
        selecionarArea(area);
        pedirFoco(FOCO.area(area.properties.id));
      } else {
        const antes = cliente.getQueryData<Colecao>(chaves.areas)?.features ?? [];
        const local = await restaurarLocal.mutateAsync(exclusao.id);
        const depois = cliente.getQueryData<Colecao>(chaves.areas)?.features ?? [];
        const mudancas = mudancasDeClasse(antes, depois);
        despachar({ tipo: 'dispensar-exclusao' });
        avisar(
          `“${local.properties.nome}” foi restaurado.` +
            (mudancas.length ? ` ${mudancas.join('; ')}.` : ''),
        );
        mostrarLocal(local);
        pedirFoco(FOCO.local(local.properties.id));
      }
    } catch {
      /* o erro aparece na faixa, junto do botão */
    }
  }

  function dispensarExclusao() {
    if (!exclusao) return;
    despachar({ tipo: 'dispensar-exclusao' });
    pedirFoco(exclusao.tipo === 'area' ? FOCO.areas : FOCO.locais);
  }

  function continuarRascunho() {
    if (!oferta) return;
    const area = oferta.redesenho
      ? (areas.data?.features.find((a) => a.properties.id === oferta.redesenho?.id) ?? null)
      : null;
    const local = oferta.edicao
      ? (estabelecimentos.data?.features.find((l) => l.properties.id === oferta.edicao?.id) ?? null)
      : null;
    despachar({ tipo: 'retomar', area, local });
    if (area) levarAoMapa({ tipo: 'redesenhar', area });
    else if (local) levarAoMapa({ tipo: 'editar-local', local });
    else {
      if (oferta.modo !== 'consultar') mostrarMapa();
      pedirFoco(FOCO.modo);
    }
  }

  function descartarRascunho() {
    despachar({ tipo: 'descartar-oferta' });
    pedirFoco(FOCO.modo);
  }

  const mutacaoDaExclusao = exclusao?.tipo === 'area' ? restaurarArea : restaurarLocal;
  const erroDaRestauracao =
    exclusao && mutacaoDaExclusao.variables === exclusao.id
      ? erroGeral(mutacaoDaExclusao.error, [])
      : null;
  const faixaDeExclusao = (tipo: Exclusao['tipo']) =>
    exclusao?.tipo === tipo ? (
      <Faixa
        key={`${exclusao.tipo}-${exclusao.id}`}
        focar
        erro={erroDaRestauracao}
        acoes={
          <>
            <Botao
              tamanho="pequeno"
              icone={Undo2}
              onClick={() => void desfazerExclusao()}
              carregando={mutacaoDaExclusao.isPending}
            >
              Desfazer exclusão
            </Botao>
            <Botao variante="neutra" tamanho="pequeno" icone={X} onClick={dispensarExclusao}>
              Dispensar
            </Botao>
          </>
        }
      >
        {textoDaExclusao(exclusao)}
      </Faixa>
    ) : null;

  const textos = confirmacao ? textosDaConfirmacao(confirmacao, estado) : null;
  const local = rascunhoLocalAtivo(estado);
  const editando = ferramenta.tipo === 'estabelecimento' ? ferramenta.editando : null;

  return (
    <div className="space-y-7 p-4">
      <header>
        <h1 className="text-xl font-bold">Mapa de Jacareí</h1>
        <p className="prosa mt-1 text-sm text-tinta-suave">
          Cada área é um conjunto de pontos. A classe dela vem dos locais que estão no seu interior.
        </p>
      </header>

      {areas.data && estabelecimentos.data ? (
        <BuscaNoMapa
          areas={areas.data.features}
          locais={estabelecimentos.data.features}
          aoEscolherArea={selecionarArea}
          aoEscolherLocal={mostrarLocal}
        />
      ) : null}

      {oferta && !areas.isPending && !estabelecimentos.isPending ? (
        <Faixa
          acoes={
            <>
              <Botao tamanho="pequeno" onClick={continuarRascunho}>
                Continuar
              </Botao>
              <Botao variante="neutra" tamanho="pequeno" onClick={descartarRascunho}>
                Descartar
              </Botao>
            </>
          }
        >
          Você deixou um rascunho nesta tela: {descreverRascunho(oferta)}.
        </Faixa>
      ) : null}

      {ferramenta.tipo === 'redesenho' && estado.redesenho ? (
        <FormRedesenho
          key={ferramenta.area.properties.id}
          area={ferramenta.area}
          rascunho={estado.redesenho}
          recusa={estado.recusa}
          aoIrPara={irParaVertice}
          aoMoverParaCentro={() => {
            const centro = centroOuNada();
            if (centro) despachar({ tipo: 'mover-vertice', ponto: centro });
          }}
          aoInserirDepois={() => despachar({ tipo: 'inserir-vertice' })}
          aoRemover={() => despachar({ tipo: 'remover-vertice' })}
          aoSalvar={concluirRedesenho}
          aoCancelar={cancelarRedesenho}
        />
      ) : (
        <section id="consulta" aria-label="Modo do mapa" className="space-y-5">
          {modo === 'edicao' ? null : (
            <SeletorSegmentado
              rotulo="O que fazer no mapa"
              valor={estado.modo}
              aoMudar={trocarModo}
              opcoes={MODOS}
            />
          )}
          {modo === 'consultar' ? (
            <>
              {ponto ? (
                <ResultadoConsulta
                  consulta={consulta.data}
                  carregando={consulta.isPending}
                  erro={consulta.error}
                  aoTentarDeNovo={() => void consulta.refetch()}
                  aoLimpar={limparConsulta}
                />
              ) : (
                <div className="rounded-painel border border-dashed border-linha-forte p-4">
                  <h2 className="font-bold">Consulte um ponto</h2>
                  <p className="mt-1 text-sm text-tinta-suave">
                    Clique em qualquer lugar do mapa para saber a que tipo de área o ponto pertence.
                  </p>
                </div>
              )}
              <SecaoRecolhivel titulo="Consultar por coordenadas">
                <ConsultaPorCoordenada
                  aoConsultar={consultarPeloFormulario}
                  centroDoMapa={centroOuNada}
                />
              </SecaoRecolhivel>
            </>
          ) : modo === 'area' ? (
            <FormArea
              rascunho={estado.area}
              recusa={estado.recusa}
              aoNomear={(nome) => despachar({ tipo: 'nomear-area', nome })}
              aoMarcarNoCentro={() => {
                const centro = centroOuNada();
                if (centro) despachar({ tipo: 'marcar-vertice', ponto: centro });
              }}
              aoFechar={() => despachar({ tipo: 'fechar-poligono' })}
              aoDesfazer={() => despachar({ tipo: 'desfazer-vertice' })}
              aoRecomecar={() => despachar({ tipo: 'pedir-recomecar' })}
              aoDesenharPeloTeclado={() => {
                mostrarMapa();
                controle.focar();
              }}
              aoSalvar={(area) => {
                despachar({ tipo: 'area-salva' });
                selecionar(area.properties.id);
                mostrarMapa();
                pedirFoco(FOCO.area(area.properties.id));
              }}
            />
          ) : (
            <FormEstabelecimento
              key={editando?.properties.id ?? 'novo'}
              rascunho={local}
              editando={editando}
              aoPosicionar={(posicao) => despachar({ tipo: 'posicionar-local', posicao })}
              aoMudarTipo={(tipoLocal) => despachar({ tipo: 'mudar-tipo-local', tipoLocal })}
              aoNomear={(nome) => despachar({ tipo: 'nomear-local', nome })}
              centroDoMapa={centroOuNada}
              aoSalvar={(salvo) => {
                despachar({ tipo: 'local-salvo', id: salvo.properties.id });
                if (editando) pedirFoco(FOCO.local(salvo.properties.id));
              }}
              aoCancelar={() => {
                despachar({ tipo: 'cancelar-edicao' });
                if (editando) pedirFoco(FOCO.local(editando.properties.id));
              }}
            />
          )}
        </section>
      )}

      {/* Camadas que só o mapa mostra: sem este aviso, a falha passaria despercebida. */}
      {municipio.isError ? (
        <section aria-label="Camadas do mapa" className="space-y-3">
          <EstadoErro
            titulo="O limite do município não carregou."
            erro={municipio.error}
            aoTentarDeNovo={() => void municipio.refetch()}
          />
        </section>
      ) : null}

      <section aria-labelledby="titulo-areas" className="space-y-2">
        <h2 id="titulo-areas" tabIndex={-1} className="font-bold">
          Áreas cadastradas
        </h2>
        {faixaDeExclusao('area')}
        {areas.isError ? (
          <EstadoErro erro={areas.error} aoTentarDeNovo={() => void areas.refetch()} />
        ) : areas.isPending ? (
          <Esqueleto rotulo="Carregando as áreas" linhas={5} />
        ) : (
          <ListaAreas
            areas={areas.data.features}
            selecionada={selecionada}
            aoSelecionar={selecionarArea}
            aparencias={estado.camadas.aparencias}
            aoMostrarTodas={() => despachar({ tipo: 'mostrar-todas-as-classes' })}
            aoNovaArea={() => comecar('area')}
            acoes={(area) => (
              <AcoesArea
                area={area}
                aoRedesenhar={(alvo) => editar({ tipo: 'redesenhar', area: alvo })}
                aoExcluida={excluiuArea}
              />
            )}
          />
        )}
        {areas.data?.features.length ? <BaixarAreas areas={areas.data.features} /> : null}
      </section>

      <section aria-labelledby="titulo-sobreposicoes" className="space-y-2">
        <h2 id="titulo-sobreposicoes" className="font-bold">
          Sobreposições
        </h2>
        {sobreposicoes.isError ? (
          <EstadoErro
            titulo="As sobreposições não carregaram."
            erro={sobreposicoes.error}
            aoTentarDeNovo={() => void sobreposicoes.refetch()}
          />
        ) : sobreposicoes.isPending ? (
          <Esqueleto rotulo="Carregando as sobreposições" linhas={2} />
        ) : (
          <ListaSobreposicoes
            sobreposicoes={sobreposicoes.data.features}
            aoMostrar={mostrarSobreposicao}
          />
        )}
      </section>

      <section aria-labelledby="titulo-estabelecimentos" className="space-y-2">
        <h2 id="titulo-estabelecimentos" tabIndex={-1} className="font-bold">
          Locais
        </h2>
        {faixaDeExclusao('local')}
        {estabelecimentos.isError ? (
          <EstadoErro
            erro={estabelecimentos.error}
            aoTentarDeNovo={() => void estabelecimentos.refetch()}
          />
        ) : estabelecimentos.isPending ? (
          <Esqueleto rotulo="Carregando os locais" linhas={3} />
        ) : (
          <ListaEstabelecimentos
            estabelecimentos={estabelecimentos.data.features}
            destacado={estado.localDestacado}
            aoMostrar={mostrarLocal}
            aoEditar={(alvo) => editar({ tipo: 'editar-local', local: alvo })}
            aoExcluido={excluiuLocal}
            aoNovoLocal={() => comecar('estabelecimento')}
          />
        )}
      </section>

      {confirmacao && textos ? (
        <DialogoConfirmacao
          aberto
          aoFechar={() => despachar({ tipo: 'desistir' })}
          aoConfirmar={confirmar}
          titulo={textos.titulo}
          descricao={textos.descricao}
          rotuloConfirmar={textos.confirmar}
          rotuloCancelar={textos.voltar}
          varianteConfirmar="perigo"
        />
      ) : null}
    </div>
  );
}
