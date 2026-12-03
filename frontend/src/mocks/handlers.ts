import { http, HttpResponse } from 'msw';
import {
  AREAS,
  CONSULTA_SOBREPOSICAO,
  ESTABELECIMENTOS,
  METADADOS,
  MUNICIPIO,
  OPERACAO_INTERSECCAO,
  PARTES,
  PRODUTO,
  RELACOES,
  SOBREPOSICOES,
  TRECHOS,
} from './dados';

/* A lixeira do servidor: devolve o registro excluído com o mesmo id, ou 404 se ele não está lá. */
function restaurar<T extends { properties: { id: number } }>(lista: readonly T[], rotulo: string) {
  return ({ params }: { params: Record<string, string | readonly string[] | undefined> }) => {
    const id = Number(params.id);
    const registro = lista.find((r) => r.properties.id === id);
    return registro
      ? HttpResponse.json(registro)
      : HttpResponse.json(
          { erro: `${rotulo} ${id} não está na lixeira.`, campo: null, detalhes: [] },
          { status: 404 },
        );
  };
}

export const handlers = [
  http.get('/api/saude', () =>
    HttpResponse.json({ status: 'ok', areas: 5, estabelecimentos: 2, municipio: true }),
  ),
  http.get('/api/areas', () => HttpResponse.json(AREAS)),
  http.get('/api/estabelecimentos', () => HttpResponse.json(ESTABELECIMENTOS)),
  http.get('/api/sobreposicoes', () => HttpResponse.json(SOBREPOSICOES)),
  http.get('/api/municipio', () => HttpResponse.json(MUNICIPIO)),
  http.get('/api/consulta', () => HttpResponse.json(CONSULTA_SOBREPOSICAO)),
  http.get('/api/conjuntos/partes', () => HttpResponse.json(PARTES)),
  http.get('/api/conjuntos/produto', () => HttpResponse.json(PRODUTO)),
  http.get('/api/teoria/trechos', () => HttpResponse.json(TRECHOS)),
  http.get('/api/conjuntos/operacao', ({ request }) => {
    const op = new URL(request.url).searchParams.get('op') ?? 'interseccao';
    return HttpResponse.json({ ...OPERACAO_INTERSECCAO, operacao: op });
  }),
  http.get('/api/conjuntos/relacoes', () => HttpResponse.json(RELACOES)),
  http.get('/api/metadados', () => HttpResponse.json(METADADOS)),
  http.delete('/api/areas/:id', () => new HttpResponse(null, { status: 204 })),
  http.delete('/api/estabelecimentos/:id', () => new HttpResponse(null, { status: 204 })),
  http.post('/api/areas/:id/restaurar', restaurar(AREAS.features, 'Área')),
  http.post('/api/estabelecimentos/:id/restaurar', restaurar(ESTABELECIMENTOS.features, 'Local')),
];
