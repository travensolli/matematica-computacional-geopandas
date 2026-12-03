import type { z } from 'zod';
import { dicaDeDesenvolvimento } from '../utilitarios/desenvolvimento';
import {
  ColecaoAreasSchema,
  ColecaoEstabelecimentosSchema,
  ColecaoSobreposicoesSchema,
  ConsultaSchema,
  ErroSchema,
  FeatureAreaSchema,
  FeatureEstabelecimentoSchema,
  MetadadosSchema,
  MunicipioSchema,
  type Operacao,
  PartesSchema,
  type Poligono,
  ProdutoSchema,
  RelacoesSchema,
  ResultadoOperacaoSchema,
  SaudeSchema,
  type TipoEstabelecimento,
  TrechosSchema,
} from './esquemas';

/** Erro de comunicação ou recusa do servidor, com a mensagem em português e o campo de origem. */
export class ErroApi extends Error {
  readonly status: number;
  readonly campo: string | null;

  constructor(mensagem: string, status: number, campo: string | null = null) {
    super(mensagem);
    this.name = 'ErroApi';
    this.status = status;
    this.campo = campo;
  }
}

/** A resposta não chegou dentro do tempo limite. */
export class ErroTempoEsgotado extends ErroApi {
  constructor() {
    super('O servidor demorou demais para responder. Tente de novo em instantes.', 0);
    this.name = 'ErroTempoEsgotado';
  }
}

/** Quanto uma requisição espera pela resposta antes de desistir. */
export const TEMPO_LIMITE_MS = 15_000;

/**
 * Repete uma vez a consulta que falhou por rede ou por erro do servidor, que costumam passar.
 * Recusa e resposta fora do contrato voltariam iguais; tempo esgotado dobraria a espera, e o
 * "Tentar de novo" fica com quem usa.
 */
export function deveRepetir(falhas: number, erro: unknown): boolean {
  return (
    falhas < 1 &&
    erro instanceof ErroApi &&
    !(erro instanceof ErroTempoEsgotado) &&
    (erro.status === 0 || erro.status >= 500)
  );
}

/** O sinal com que o TanStack Query cancela uma leitura que ninguém mais espera. */
export interface OpcoesLeitura {
  signal?: AbortSignal;
}

const BASE = import.meta.env.VITE_API_URL ?? '';

function analisarJson(texto: string): unknown {
  if (!texto) return null;
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

async function requisitar<T extends z.ZodType>(
  caminho: string,
  schema: T,
  init: RequestInit = {},
): Promise<z.output<T>> {
  const limite = AbortSignal.timeout(TEMPO_LIMITE_MS);
  let resposta: Response;
  let texto: string;
  try {
    resposta = await fetch(`${BASE}${caminho}`, {
      ...init,
      signal: init.signal ? AbortSignal.any([init.signal, limite]) : limite,
      headers: { accept: 'application/json', 'content-type': 'application/json', ...init.headers },
    });
    texto = await resposta.text();
  } catch (erro) {
    /* Cancelada por quem pediu: o erro original segue, e o TanStack Query o reconhece. */
    if (init.signal?.aborted) throw erro;
    if (limite.aborted) throw new ErroTempoEsgotado();
    throw new ErroApi(
      'Não foi possível falar com o servidor. Verifique a sua conexão e tente de novo.' +
        dicaDeDesenvolvimento('Confira se o backend está rodando.'),
      0,
    );
  }

  if (resposta.status === 204) return undefined as z.output<T>;
  const corpo = analisarJson(texto);

  if (!resposta.ok) {
    const erro = ErroSchema.safeParse(corpo);
    if (erro.success) throw new ErroApi(erro.data.erro, resposta.status, erro.data.campo);
    throw new ErroApi(mensagemSemCorpo(resposta.status), resposta.status);
  }

  const analise = schema.safeParse(corpo);
  if (!analise.success) {
    /* O caso típico é uma aba aberta antes de uma atualização do sistema: recarregar traz a
       página nova, que conhece o formato novo. */
    throw new ErroApi(
      'A resposta do servidor veio num formato que esta página não reconhece. Recarregue a ' +
        'página para buscar a versão mais nova.' +
        dicaDeDesenvolvimento('Confira se o frontend e o backend estão na mesma versão.'),
      resposta.status,
    );
  }
  return analise.data;
}

/* Erro sem a mensagem do backend, vindo de algo no meio do caminho (o nginx, um proxy). O código
   fica entre parênteses para quem for relatar o problema. */
function mensagemSemCorpo(status: number): string {
  return status >= 500
    ? `O servidor teve um problema e não atendeu ao pedido (erro ${status}). Tente de novo em instantes.`
    : `O servidor não aceitou o pedido (erro ${status}).`;
}

function enviar<T extends z.ZodType>(metodo: string, caminho: string, corpo: unknown, schema: T) {
  return requisitar(caminho, schema, { method: metodo, body: JSON.stringify(corpo) });
}

const Vazio = {
  safeParse: () => ({ success: true, data: undefined }),
} as unknown as z.ZodType<void>;

export interface NovaArea {
  nome: string;
  geometry: Poligono;
}

export interface NovoEstabelecimento {
  nome: string;
  tipo: TipoEstabelecimento;
  lat: number;
  lng: number;
}

export const api = {
  saude: (opcoes?: OpcoesLeitura) => requisitar('/api/saude', SaudeSchema, opcoes),

  areas: (opcoes?: OpcoesLeitura) => requisitar('/api/areas', ColecaoAreasSchema, opcoes),
  criarArea: (dados: NovaArea) => enviar('POST', '/api/areas', dados, FeatureAreaSchema),
  editarArea: (id: number, dados: Partial<NovaArea>) =>
    enviar('PATCH', `/api/areas/${id}`, dados, FeatureAreaSchema),
  excluirArea: (id: number) => requisitar(`/api/areas/${id}`, Vazio, { method: 'DELETE' }),
  /** Devolve da lixeira do servidor a área excluída, com o mesmo id. */
  restaurarArea: (id: number) =>
    requisitar(`/api/areas/${id}/restaurar`, FeatureAreaSchema, { method: 'POST' }),

  estabelecimentos: (opcoes?: OpcoesLeitura) =>
    requisitar('/api/estabelecimentos', ColecaoEstabelecimentosSchema, opcoes),
  criarEstabelecimento: (dados: NovoEstabelecimento) =>
    enviar('POST', '/api/estabelecimentos', dados, FeatureEstabelecimentoSchema),
  editarEstabelecimento: (id: number, dados: Partial<NovoEstabelecimento>) =>
    enviar('PATCH', `/api/estabelecimentos/${id}`, dados, FeatureEstabelecimentoSchema),
  excluirEstabelecimento: (id: number) =>
    requisitar(`/api/estabelecimentos/${id}`, Vazio, { method: 'DELETE' }),
  restaurarEstabelecimento: (id: number) =>
    requisitar(`/api/estabelecimentos/${id}/restaurar`, FeatureEstabelecimentoSchema, {
      method: 'POST',
    }),

  consulta: (lat: number, lng: number, opcoes?: OpcoesLeitura) =>
    requisitar(
      `/api/consulta?${new URLSearchParams({ lat: String(lat), lng: String(lng) })}`,
      ConsultaSchema,
      opcoes,
    ),
  sobreposicoes: (opcoes?: OpcoesLeitura) =>
    requisitar('/api/sobreposicoes', ColecaoSobreposicoesSchema, opcoes),
  municipio: (opcoes?: OpcoesLeitura) => requisitar('/api/municipio', MunicipioSchema, opcoes),

  operacao: (a: number, b: number, op: Operacao, opcoes?: OpcoesLeitura) =>
    requisitar(
      `/api/conjuntos/operacao?${new URLSearchParams({ a: String(a), b: String(b), op })}`,
      ResultadoOperacaoSchema,
      opcoes,
    ),
  relacoes: (a: number, b: number, opcoes?: OpcoesLeitura) =>
    requisitar(
      `/api/conjuntos/relacoes?${new URLSearchParams({ a: String(a), b: String(b) })}`,
      RelacoesSchema,
      opcoes,
    ),
  produto: (opcoes?: OpcoesLeitura) => requisitar('/api/conjuntos/produto', ProdutoSchema, opcoes),
  partes: (opcoes?: OpcoesLeitura) => requisitar('/api/conjuntos/partes', PartesSchema, opcoes),
  trechos: (opcoes?: OpcoesLeitura) => requisitar('/api/teoria/trechos', TrechosSchema, opcoes),
  metadados: (opcoes?: OpcoesLeitura) => requisitar('/api/metadados', MetadadosSchema, opcoes),
};
