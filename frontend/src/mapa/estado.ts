import type {
  FeatureArea,
  FeatureEstabelecimento,
  Poligono,
  TipoEstabelecimento,
} from '../api/esquemas';
import {
  acrescentarCruza,
  anelDoPoligono,
  contornoSeCruza,
  inserir,
  mesmaPosicao,
  mover,
  pontoMedio,
  remover,
  type Posicao,
} from './anel';
import { CAMADAS_INICIAIS, type CamadasVisiveis, todosIguais } from './camadas';
import type { RascunhoGuardado } from './rascunho-guardado';

/*
 * O estado da tela Mapa num redutor puro. A ferramenta diz o que o clique no mapa e o painel fazem;
 * os rascunhos (área nova, local novo, edição de um local, redesenho) são fatias independentes
 * dela. Trocar de ferramenta não apaga rascunho nenhum: o desenho continua onde estava ao voltar.
 * Só "Recomeçar", "Cancelar", o salvamento e "Descartar" apagam, e os três primeiros pedem
 * confirmação quando há trabalho a perder. A edição de algo que existe (redesenho ou local) termina
 * ao trocar de ferramenta, e com mudanças não salvas a troca também pede confirmação.
 */

export type Modo = 'consultar' | 'area' | 'estabelecimento';

export type Ferramenta =
  | { tipo: 'consultar' }
  | { tipo: 'area' }
  /** Cadastro de um local novo ou, com `editando`, a edição de um que existe. */
  | { tipo: 'estabelecimento'; editando: FeatureEstabelecimento | null }
  | { tipo: 'redesenho'; area: FeatureArea };

export interface RascunhoArea {
  vertices: Posicao[];
  fechado: boolean;
  nome: string;
}

export interface RascunhoLocal {
  posicao: Posicao | null;
  tipo: TipoEstabelecimento;
  nome: string;
}

export interface RascunhoRedesenho {
  vertices: Posicao[];
  furos: Poligono['coordinates'];
  alterado: boolean;
  /** O vértice escolhido no navegador de vértices. */
  atual: number;
}

/** O que acabou de ser excluído, para a faixa de "Desfazer exclusão". */
export interface Exclusao {
  tipo: 'area' | 'local';
  id: number;
  nome: string;
  /** As áreas que mudaram de classe com a exclusão de um local. */
  detalhe: string;
}

/** Começar a editar outra coisa: pode pedir confirmação se a edição atual tem mudanças. */
export type PedidoDeEdicao =
  | { tipo: 'redesenhar'; area: FeatureArea }
  | { tipo: 'editar-local'; local: FeatureEstabelecimento };

export type Confirmacao =
  | { tipo: 'recomecar' }
  | { tipo: 'cancelar-redesenho' }
  | { tipo: 'trocar-edicao'; depois: PedidoDeEdicao }
  /** Sair de uma edição alterada para outra ferramenta (os botões das listas vazias). */
  | { tipo: 'trocar-modo'; modo: Modo };

export interface EstadoMapa {
  /** A escolha do seletor "O que fazer no mapa", para onde a edição volta ao terminar. */
  modo: Modo;
  ferramenta: Ferramenta;
  area: RascunhoArea;
  local: RascunhoLocal;
  /** O rascunho da edição de um local, separado do cadastro de um novo. */
  edicao: RascunhoLocal | null;
  redesenho: RascunhoRedesenho | null;
  /** Por que o último pedido no desenho foi recusado, para o painel dizer. */
  recusa: string | null;
  localDestacado: number | null;
  camadas: CamadasVisiveis;
  exclusao: Exclusao | null;
  confirmacao: Confirmacao | null;
  /** O rascunho de uma visita anterior, à espera de "Continuar" ou "Descartar". */
  oferta: RascunhoGuardado | null;
}

export type Acao =
  | { tipo: 'trocar-modo'; modo: Modo }
  | { tipo: 'marcar-vertice'; ponto: Posicao }
  | { tipo: 'fechar-poligono' }
  | { tipo: 'desfazer-vertice' }
  | { tipo: 'pedir-recomecar' }
  | { tipo: 'nomear-area'; nome: string }
  | { tipo: 'area-salva' }
  | { tipo: 'posicionar-local'; posicao: Posicao | null }
  | { tipo: 'mudar-tipo-local'; tipoLocal: TipoEstabelecimento }
  | { tipo: 'nomear-local'; nome: string }
  | { tipo: 'local-salvo'; id: number }
  | { tipo: 'cancelar-edicao' }
  | PedidoDeEdicao
  | { tipo: 'forma-arrastada'; vertices: Posicao[] }
  | { tipo: 'ir-para-vertice'; indice: number }
  | { tipo: 'mover-vertice'; ponto: Posicao }
  | { tipo: 'inserir-vertice' }
  | { tipo: 'remover-vertice' }
  | { tipo: 'pedir-cancelar-redesenho' }
  | { tipo: 'redesenho-salvo' }
  | { tipo: 'destacar-local'; id: number | null }
  | { tipo: 'mudar-camadas'; camadas: CamadasVisiveis }
  | { tipo: 'mostrar-todas-as-classes' }
  | { tipo: 'excluido'; exclusao: Exclusao }
  | { tipo: 'dispensar-exclusao' }
  | { tipo: 'confirmar' }
  | { tipo: 'desistir' }
  /** Continua o rascunho oferecido; `area` é a do redesenho guardado e `local` o da edição
      guardada, se ainda existem. */
  | { tipo: 'retomar'; area: FeatureArea | null; local?: FeatureEstabelecimento | null }
  | { tipo: 'descartar-oferta' };

export const RECUSAS = {
  cruzaAoMarcar: 'Esse vértice faria o contorno cruzar a si mesmo. Escolha outro ponto.',
  poucosParaFechar: 'Marque ao menos três vértices para fechar o polígono.',
  cruzaAoFechar:
    'Fechar agora faria o contorno cruzar a si mesmo. Desfaça um vértice ou marque outro.',
  cruzaAoMover: 'Nessa posição, o contorno cruzaria a si mesmo. O vértice ficou onde estava.',
  poucosParaRemover: 'Um polígono precisa de ao menos três vértices.',
  cruzaAoRemover: 'Sem esse vértice, o contorno cruzaria a si mesmo. Ele ficou.',
} as const;

/** A partir de quantos vértices recomeçar o desenho pede confirmação. */
export const VERTICES_PARA_CONFIRMAR = 3;

export const AREA_VAZIA: RascunhoArea = { vertices: [], fechado: false, nome: '' };
export const LOCAL_VAZIO: RascunhoLocal = { posicao: null, tipo: 'escola', nome: '' };

export function estadoInicial(oferta: RascunhoGuardado | null = null): EstadoMapa {
  return {
    modo: 'consultar',
    ferramenta: { tipo: 'consultar' },
    area: AREA_VAZIA,
    local: LOCAL_VAZIO,
    edicao: null,
    redesenho: null,
    recusa: null,
    localDestacado: null,
    camadas: CAMADAS_INICIAIS,
    exclusao: null,
    confirmacao: null,
    oferta,
  };
}

function ferramentaDoModo(modo: Modo): Ferramenta {
  return modo === 'estabelecimento' ? { tipo: 'estabelecimento', editando: null } : { tipo: modo };
}

/** Consultar, nova área, novo local, edição de um local ou redesenho. */
export function modoAtivo(estado: EstadoMapa): Modo | 'edicao' | 'redesenho' {
  const { ferramenta } = estado;
  if (ferramenta.tipo === 'redesenho') return 'redesenho';
  if (ferramenta.tipo === 'estabelecimento' && ferramenta.editando) return 'edicao';
  return ferramenta.tipo;
}

/** O local que o painel e o mapa mostram agora: o da edição ou o do cadastro novo. */
export function rascunhoLocalAtivo(estado: EstadoMapa): RascunhoLocal {
  return estado.ferramenta.tipo === 'estabelecimento' && estado.ferramenta.editando
    ? (estado.edicao ?? LOCAL_VAZIO)
    : estado.local;
}

function rascunhoDoLocal(local: FeatureEstabelecimento): RascunhoLocal {
  const [lng = 0, lat = 0] = local.geometry.coordinates;
  return { posicao: { lat, lng }, tipo: local.properties.tipo, nome: local.properties.nome };
}

/** A edição em curso (redesenho ou local) tem mudanças que ainda não foram salvas. */
export function edicaoAlterada(estado: EstadoMapa): boolean {
  const { ferramenta, edicao, redesenho } = estado;
  if (ferramenta.tipo === 'redesenho') return redesenho?.alterado ?? false;
  if (ferramenta.tipo !== 'estabelecimento' || !ferramenta.editando || !edicao) return false;
  const original = rascunhoDoLocal(ferramenta.editando);
  return (
    original.nome !== edicao.nome ||
    original.tipo !== edicao.tipo ||
    !edicao.posicao ||
    !mesmaPosicao(original.posicao!, edicao.posicao)
  );
}

/** Volta da edição ao modo escolhido no seletor, sem o rascunho da edição. */
function encerrarEdicao(estado: EstadoMapa): EstadoMapa {
  return {
    ...estado,
    ferramenta: ferramentaDoModo(estado.modo),
    edicao: null,
    redesenho: null,
    recusa: null,
    confirmacao: null,
  };
}

function iniciarEdicao(estado: EstadoMapa, pedido: PedidoDeEdicao): EstadoMapa {
  const base = encerrarEdicao(estado);
  if (pedido.tipo === 'editar-local') {
    return {
      ...base,
      ferramenta: { tipo: 'estabelecimento', editando: pedido.local },
      edicao: rascunhoDoLocal(pedido.local),
      localDestacado: pedido.local.properties.id,
    };
  }
  const contorno = anelDoPoligono(pedido.area.geometry);
  if (!contorno) return estado;
  return {
    ...base,
    ferramenta: { tipo: 'redesenho', area: pedido.area },
    redesenho: { vertices: contorno.anel, furos: contorno.furos, alterado: false, atual: 0 },
  };
}

function mesmaEdicao(estado: EstadoMapa, pedido: PedidoDeEdicao): boolean {
  const { ferramenta } = estado;
  return pedido.tipo === 'redesenhar'
    ? ferramenta.tipo === 'redesenho' && ferramenta.area.properties.id === pedido.area.properties.id
    : ferramenta.tipo === 'estabelecimento' &&
        ferramenta.editando?.properties.id === pedido.local.properties.id;
}

function fechar(estado: EstadoMapa): EstadoMapa {
  const { vertices } = estado.area;
  if (vertices.length < 3) return { ...estado, recusa: RECUSAS.poucosParaFechar };
  if (contornoSeCruza(vertices)) return { ...estado, recusa: RECUSAS.cruzaAoFechar };
  return { ...estado, area: { ...estado.area, fechado: true }, recusa: null };
}

function marcar(estado: EstadoMapa, ponto: Posicao): EstadoMapa {
  const { vertices, fechado } = estado.area;
  if (fechado) return estado;
  const [primeiro] = vertices;
  const ultimo = vertices.at(-1);
  // O primeiro vértice de novo fecha o polígono, como no clique sobre ele.
  if (primeiro && vertices.length >= 3 && mesmaPosicao(primeiro, ponto)) return fechar(estado);
  if (ultimo && mesmaPosicao(ultimo, ponto)) return estado;
  if (acrescentarCruza(vertices, ponto)) return { ...estado, recusa: RECUSAS.cruzaAoMarcar };
  return { ...estado, area: { ...estado.area, vertices: [...vertices, ponto] }, recusa: null };
}

/** Aplica uma mudança ao rascunho do local em curso: o da edição ou o do cadastro novo. */
function mudarLocal(estado: EstadoMapa, mudanca: Partial<RascunhoLocal>): EstadoMapa {
  if (estado.ferramenta.tipo === 'estabelecimento' && estado.ferramenta.editando) {
    return { ...estado, edicao: { ...(estado.edicao ?? LOCAL_VAZIO), ...mudanca } };
  }
  return { ...estado, local: { ...estado.local, ...mudanca } };
}

/** Aplica uma mudança ao contorno do redesenho, recusando a que o faria cruzar a si mesmo. */
function mudarContorno(
  estado: EstadoMapa,
  vertices: Posicao[],
  atual: number,
  recusa: string,
): EstadoMapa {
  const { redesenho } = estado;
  if (!redesenho) return estado;
  if (contornoSeCruza(vertices)) return { ...estado, recusa };
  return { ...estado, redesenho: { ...redesenho, vertices, atual, alterado: true }, recusa: null };
}

/** Vai para a ferramenta do modo; a edição em curso (redesenho ou local) termina. */
function trocarModo(estado: EstadoMapa, modo: Modo): EstadoMapa {
  return {
    ...estado,
    modo,
    ferramenta: ferramentaDoModo(modo),
    edicao: null,
    redesenho: null,
    recusa: null,
  };
}

function retomar(
  estado: EstadoMapa,
  area: FeatureArea | null,
  local: FeatureEstabelecimento | null,
): EstadoMapa {
  const { oferta } = estado;
  if (!oferta) return estado;
  /* Só preenche o que está vazio: o que já foi feito nesta visita, antes de responder à oferta,
     não é sobrescrito. */
  const areaVazia = estado.area.vertices.length === 0 && !estado.area.nome;
  const localVazio = !estado.local.posicao && !estado.local.nome;
  let novo: EstadoMapa = {
    ...estado,
    oferta: null,
    area: areaVazia ? oferta.area : estado.area,
    local: localVazio ? oferta.local : estado.local,
  };
  const emEdicao = modoAtivo(estado) === 'edicao' || modoAtivo(estado) === 'redesenho';
  if (!emEdicao) novo = { ...novo, modo: oferta.modo, ferramenta: ferramentaDoModo(oferta.modo) };
  const contorno = area ? anelDoPoligono(area.geometry) : null;
  if (oferta.redesenho && area && contorno && !emEdicao) {
    novo = {
      ...novo,
      ferramenta: { tipo: 'redesenho', area },
      redesenho: {
        vertices: oferta.redesenho.vertices,
        furos: contorno.furos,
        alterado: true,
        atual: 0,
      },
    };
  } else if (oferta.edicao && local && !emEdicao) {
    novo = {
      ...novo,
      ferramenta: { tipo: 'estabelecimento', editando: local },
      edicao: oferta.edicao.local,
      localDestacado: local.properties.id,
    };
  }
  return novo;
}

export function reduzirMapa(estado: EstadoMapa, acao: Acao): EstadoMapa {
  switch (acao.tipo) {
    case 'trocar-modo':
      // Trocar de ferramenta encerra a edição: com mudanças não salvas, a confirmação vem antes.
      if (edicaoAlterada(estado)) {
        return { ...estado, confirmacao: { tipo: 'trocar-modo', modo: acao.modo } };
      }
      return trocarModo(estado, acao.modo);

    case 'marcar-vertice':
      return marcar(estado, acao.ponto);
    case 'fechar-poligono':
      return estado.area.fechado ? estado : fechar(estado);
    case 'desfazer-vertice':
      if (estado.area.fechado || estado.area.vertices.length === 0) return estado;
      return {
        ...estado,
        area: { ...estado.area, vertices: estado.area.vertices.slice(0, -1) },
        recusa: null,
      };
    case 'pedir-recomecar':
      if (estado.area.vertices.length >= VERTICES_PARA_CONFIRMAR) {
        return { ...estado, confirmacao: { tipo: 'recomecar' } };
      }
      return { ...estado, area: { ...estado.area, vertices: [], fechado: false }, recusa: null };
    case 'nomear-area':
      return { ...estado, area: { ...estado.area, nome: acao.nome } };
    case 'area-salva':
      return { ...estado, area: AREA_VAZIA, recusa: null };

    case 'posicionar-local':
      return mudarLocal(estado, { posicao: acao.posicao });
    case 'mudar-tipo-local':
      return mudarLocal(estado, { tipo: acao.tipoLocal });
    case 'nomear-local':
      return mudarLocal(estado, { nome: acao.nome });
    case 'local-salvo':
      if (modoAtivo(estado) === 'edicao') {
        return { ...encerrarEdicao(estado), localDestacado: acao.id };
      }
      return { ...estado, local: { ...LOCAL_VAZIO, tipo: estado.local.tipo } };
    case 'cancelar-edicao':
      return encerrarEdicao(estado);

    case 'redesenhar':
    case 'editar-local':
      if (mesmaEdicao(estado, acao)) return estado;
      if (edicaoAlterada(estado)) {
        return { ...estado, confirmacao: { tipo: 'trocar-edicao', depois: acao } };
      }
      return iniciarEdicao(estado, acao);

    case 'forma-arrastada':
      if (!estado.redesenho) return estado;
      return {
        ...estado,
        redesenho: {
          ...estado.redesenho,
          vertices: acao.vertices,
          atual: Math.min(estado.redesenho.atual, acao.vertices.length - 1),
          alterado: true,
        },
        recusa: null,
      };
    case 'ir-para-vertice': {
      const { redesenho } = estado;
      if (!redesenho) return estado;
      const total = redesenho.vertices.length;
      const atual = ((acao.indice % total) + total) % total;
      return { ...estado, redesenho: { ...redesenho, atual }, recusa: null };
    }
    case 'mover-vertice': {
      const { redesenho } = estado;
      if (!redesenho) return estado;
      const vertices = mover(redesenho.vertices, redesenho.atual, acao.ponto);
      return mudarContorno(estado, vertices, redesenho.atual, RECUSAS.cruzaAoMover);
    }
    case 'inserir-vertice': {
      const { redesenho } = estado;
      if (!redesenho) return estado;
      const { vertices, atual } = redesenho;
      const seguinte = vertices[(atual + 1) % vertices.length]!;
      const novos = inserir(vertices, atual, pontoMedio(vertices[atual]!, seguinte));
      return mudarContorno(estado, novos, atual + 1, RECUSAS.cruzaAoMover);
    }
    case 'remover-vertice': {
      const { redesenho } = estado;
      if (!redesenho) return estado;
      if (redesenho.vertices.length <= 3) return { ...estado, recusa: RECUSAS.poucosParaRemover };
      const vertices = remover(redesenho.vertices, redesenho.atual);
      // Fica no vértice que vinha antes do removido: "Remover" de novo não pula nenhum.
      const atual = (redesenho.atual - 1 + vertices.length) % vertices.length;
      return mudarContorno(estado, vertices, atual, RECUSAS.cruzaAoRemover);
    }
    case 'pedir-cancelar-redesenho':
      if (estado.redesenho?.alterado) {
        return { ...estado, confirmacao: { tipo: 'cancelar-redesenho' } };
      }
      return encerrarEdicao(estado);
    case 'redesenho-salvo':
      return encerrarEdicao(estado);

    case 'destacar-local':
      return { ...estado, localDestacado: acao.id };
    case 'mudar-camadas':
      return { ...estado, camadas: acao.camadas };
    case 'mostrar-todas-as-classes':
      return {
        ...estado,
        camadas: { ...estado.camadas, aparencias: todosIguais(estado.camadas.aparencias, true) },
      };

    case 'excluido': {
      const { exclusao } = acao;
      const { ferramenta } = estado;
      const emUso =
        (exclusao.tipo === 'area' &&
          ferramenta.tipo === 'redesenho' &&
          ferramenta.area.properties.id === exclusao.id) ||
        (exclusao.tipo === 'local' &&
          ferramenta.tipo === 'estabelecimento' &&
          ferramenta.editando?.properties.id === exclusao.id);
      const base = emUso ? encerrarEdicao(estado) : estado;
      return {
        ...base,
        exclusao,
        localDestacado:
          exclusao.tipo === 'local' && base.localDestacado === exclusao.id
            ? null
            : base.localDestacado,
      };
    }
    case 'dispensar-exclusao':
      return { ...estado, exclusao: null };

    case 'confirmar': {
      const { confirmacao } = estado;
      if (!confirmacao) return estado;
      const sem = { ...estado, confirmacao: null };
      if (confirmacao.tipo === 'recomecar') {
        return { ...sem, area: { ...sem.area, vertices: [], fechado: false }, recusa: null };
      }
      if (confirmacao.tipo === 'cancelar-redesenho') return encerrarEdicao(sem);
      if (confirmacao.tipo === 'trocar-modo') return trocarModo(sem, confirmacao.modo);
      return iniciarEdicao(sem, confirmacao.depois);
    }
    case 'desistir':
      return { ...estado, confirmacao: null };

    case 'retomar':
      return retomar(estado, acao.area, acao.local ?? null);
    case 'descartar-oferta':
      return { ...estado, oferta: null };
  }
}
