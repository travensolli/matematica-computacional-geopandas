import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type NovaArea, type NovoEstabelecimento } from './cliente';
import type { Operacao } from './esquemas';

/* Chaves das consultas. Cadastrar ou excluir qualquer coisa invalida tudo o que depende do
   cadastro: a classificação das áreas, as sobreposições, a consulta de ponto e os conjuntos. */
export const chaves = {
  areas: ['areas'] as const,
  estabelecimentos: ['estabelecimentos'] as const,
  sobreposicoes: ['sobreposicoes'] as const,
  municipio: ['municipio'] as const,
  consulta: (lat: number, lng: number) => ['consulta', lat, lng] as const,
  operacao: (a: number, b: number, op: Operacao) => ['conjuntos', 'operacao', a, b, op] as const,
  relacoes: (a: number, b: number) => ['conjuntos', 'relacoes', a, b] as const,
  produto: ['conjuntos', 'produto'] as const,
  partes: ['partes'] as const,
  trechos: ['trechos'] as const,
  metadados: ['metadados'] as const,
};

const DEPENDENTES_DO_CADASTRO = [
  chaves.areas,
  chaves.estabelecimentos,
  chaves.sobreposicoes,
  ['consulta'],
  ['conjuntos'],
];

/* Toda leitura repassa o sinal do TanStack Query: a requisição que ninguém mais espera (o ponto
   trocou, a tela fechou) é cancelada, em vez de ocupar a rede e o servidor. */

export const useAreas = () =>
  useQuery({ queryKey: chaves.areas, queryFn: ({ signal }) => api.areas({ signal }) });

export const useEstabelecimentos = () =>
  useQuery({
    queryKey: chaves.estabelecimentos,
    queryFn: ({ signal }) => api.estabelecimentos({ signal }),
  });

export const useSobreposicoes = () =>
  useQuery({
    queryKey: chaves.sobreposicoes,
    queryFn: ({ signal }) => api.sobreposicoes({ signal }),
  });

export const useMunicipio = () =>
  useQuery({
    queryKey: chaves.municipio,
    queryFn: ({ signal }) => api.municipio({ signal }),
    staleTime: Infinity,
  });

export function useConsultaPonto(ponto: { lat: number; lng: number } | null) {
  return useQuery({
    queryKey: chaves.consulta(ponto?.lat ?? 0, ponto?.lng ?? 0),
    queryFn: ponto ? ({ signal }) => api.consulta(ponto.lat, ponto.lng, { signal }) : skipToken,
  });
}

export function useOperacao(a: number | null, b: number | null, op: Operacao) {
  return useQuery({
    queryKey: chaves.operacao(a ?? 0, b ?? 0, op),
    queryFn:
      a !== null && b !== null ? ({ signal }) => api.operacao(a, b, op, { signal }) : skipToken,
  });
}

export function useRelacoes(a: number | null, b: number | null) {
  return useQuery({
    queryKey: chaves.relacoes(a ?? 0, b ?? 0),
    queryFn: a !== null && b !== null ? ({ signal }) => api.relacoes(a, b, { signal }) : skipToken,
  });
}

export const useProduto = () =>
  useQuery({ queryKey: chaves.produto, queryFn: ({ signal }) => api.produto({ signal }) });

export const usePartes = () =>
  useQuery({
    queryKey: chaves.partes,
    queryFn: ({ signal }) => api.partes({ signal }),
    staleTime: Infinity,
  });

export const useTrechos = () =>
  useQuery({
    queryKey: chaves.trechos,
    queryFn: ({ signal }) => api.trechos({ signal }),
    staleTime: Infinity,
  });

/** Fonte, data, escala e licença das camadas: descrevem a semente e só mudam com uma versão nova. */
export const useMetadados = () =>
  useQuery({
    queryKey: chaves.metadados,
    queryFn: ({ signal }) => api.metadados({ signal }),
    staleTime: Infinity,
  });

function useInvalidarCadastro() {
  const cliente = useQueryClient();
  return () =>
    Promise.all(DEPENDENTES_DO_CADASTRO.map((queryKey) => cliente.invalidateQueries({ queryKey })));
}

export function useCriarArea() {
  const invalidar = useInvalidarCadastro();
  return useMutation({
    mutationFn: (dados: NovaArea) => api.criarArea(dados),
    onSuccess: invalidar,
  });
}

export function useEditarArea() {
  const invalidar = useInvalidarCadastro();
  return useMutation({
    mutationFn: ({ id, dados }: { id: number; dados: Partial<NovaArea> }) =>
      api.editarArea(id, dados),
    onSuccess: invalidar,
  });
}

export function useExcluirArea() {
  const invalidar = useInvalidarCadastro();
  return useMutation({ mutationFn: (id: number) => api.excluirArea(id), onSuccess: invalidar });
}

/** Desfaz a exclusão de uma área: o servidor a devolve da lixeira com o mesmo id. */
export function useRestaurarArea() {
  const invalidar = useInvalidarCadastro();
  return useMutation({ mutationFn: (id: number) => api.restaurarArea(id), onSuccess: invalidar });
}

export function useCriarEstabelecimento() {
  const invalidar = useInvalidarCadastro();
  return useMutation({
    mutationFn: (dados: NovoEstabelecimento) => api.criarEstabelecimento(dados),
    onSuccess: invalidar,
  });
}

export function useEditarEstabelecimento() {
  const invalidar = useInvalidarCadastro();
  return useMutation({
    mutationFn: ({ id, dados }: { id: number; dados: Partial<NovoEstabelecimento> }) =>
      api.editarEstabelecimento(id, dados),
    onSuccess: invalidar,
  });
}

export function useExcluirEstabelecimento() {
  const invalidar = useInvalidarCadastro();
  return useMutation({
    mutationFn: (id: number) => api.excluirEstabelecimento(id),
    onSuccess: invalidar,
  });
}

export function useRestaurarEstabelecimento() {
  const invalidar = useInvalidarCadastro();
  return useMutation({
    mutationFn: (id: number) => api.restaurarEstabelecimento(id),
    onSuccess: invalidar,
  });
}
