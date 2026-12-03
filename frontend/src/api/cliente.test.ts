import { delay, http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { servidorMock } from '../mocks/servidor';
import { api, deveRepetir, ErroApi, ErroTempoEsgotado, TEMPO_LIMITE_MS } from './cliente';

describe('cliente da API', () => {
  it('valida e devolve a coleção de áreas', async () => {
    const colecao = await api.areas();
    expect(colecao.features).toHaveLength(5);
    expect(colecao.features[2]?.properties.classes).toEqual(['escolar', 'industrial']);
  });

  it('traz a mensagem e o campo de uma recusa do servidor', async () => {
    servidorMock.use(
      http.post('/api/areas', () =>
        HttpResponse.json(
          {
            erro: 'Polígono inválido: as arestas do polígono se cruzam.',
            campo: 'geometry',
            detalhes: [],
          },
          { status: 422 },
        ),
      ),
    );
    const promessa = api.criarArea({ nome: 'x', geometry: { type: 'Polygon', coordinates: [] } });
    await expect(promessa).rejects.toMatchObject({
      message: 'Polígono inválido: as arestas do polígono se cruzam.',
      status: 422,
      campo: 'geometry',
    });
  });

  it('explica quando o servidor não responde', async () => {
    servidorMock.use(http.get('/api/areas', () => HttpResponse.error()));
    await expect(api.areas()).rejects.toThrow('Confira se o backend está rodando');
  });

  it('recusa uma resposta fora do contrato', async () => {
    servidorMock.use(http.get('/api/areas', () => HttpResponse.json({ type: 'outra coisa' })));
    await expect(api.areas()).rejects.toBeInstanceOf(ErroApi);
  });

  it('aceita a resposta vazia de uma exclusão', async () => {
    servidorMock.use(http.delete('/api/areas/1', () => new HttpResponse(null, { status: 204 })));
    await expect(api.excluirArea(1)).resolves.toBeUndefined();
  });
});

describe('espera pela resposta', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /* O AbortSignal.timeout do Node não segue os relógios falsos do Vitest: o dublê entrega um
     sinal que o próprio teste esgota. */
  it('desiste quando o servidor não responde no tempo limite', async () => {
    const relogio = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(relogio.signal);
    servidorMock.use(http.get('/api/areas', () => delay('infinite')));

    const promessa = api.areas();
    expect(timeout).toHaveBeenCalledWith(TEMPO_LIMITE_MS);
    relogio.abort(new DOMException('Tempo esgotado.', 'TimeoutError'));
    await expect(promessa).rejects.toBeInstanceOf(ErroTempoEsgotado);
  });

  it('repassa o cancelamento de quem pediu, sem trocá-lo por um erro da API', async () => {
    servidorMock.use(http.get('/api/areas', () => delay('infinite')));
    const controle = new AbortController();
    const promessa = api.areas({ signal: controle.signal });
    controle.abort();
    const erro = await promessa.catch((e: unknown) => e);
    expect(erro).not.toBeInstanceOf(ErroApi);
    expect(erro).toMatchObject({ name: 'AbortError' });
  });
});

describe('deveRepetir', () => {
  it.each([
    ['falha de rede', new ErroApi('x', 0), true],
    ['erro do servidor', new ErroApi('x', 503), true],
    ['recusa de um campo', new ErroApi('x', 422, 'nome'), false],
    ['registro inexistente', new ErroApi('x', 404), false],
    ['resposta fora do contrato', new ErroApi('x', 200), false],
    ['tempo esgotado', new ErroTempoEsgotado(), false],
    ['erro de programação', new TypeError('x'), false],
  ])('%s, na primeira falha: %s', (_, erro, esperado) => {
    expect(deveRepetir(0, erro)).toBe(esperado);
  });

  it('repete uma vez só', () => {
    expect(deveRepetir(1, new ErroApi('x', 0))).toBe(false);
  });
});
