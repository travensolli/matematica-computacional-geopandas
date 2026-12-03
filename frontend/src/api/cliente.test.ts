import { delay, http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AREAS } from '../mocks/dados';
import { servidorMock } from '../mocks/servidor';
import { api, deveRepetir, ErroApi, ErroTempoEsgotado, TEMPO_LIMITE_MS } from './cliente';

describe('cliente da API', () => {
  it('valida e devolve a coleção de áreas', async () => {
    const colecao = await api.areas();
    expect(colecao.features).toHaveLength(5);
    expect(colecao.features[2]?.properties.classes).toEqual(['escolar', 'industrial']);
    const [lng, lat] = colecao.features[0]!.properties.ponto_do_rotulo;
    expect(lng).toBeCloseTo(-45.965);
    expect(lat).toBeCloseTo(-23.305);
  });

  it('recusa uma área sem o ponto do rótulo como par [lng, lat]', async () => {
    const [primeira] = AREAS.features;
    servidorMock.use(
      http.get('/api/areas', () =>
        HttpResponse.json({
          ...AREAS,
          features: [
            { ...primeira, properties: { ...primeira?.properties, ponto_do_rotulo: [1] } },
          ],
        }),
      ),
    );
    await expect(api.areas()).rejects.toBeInstanceOf(ErroApi);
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

  it('em desenvolvimento, lembra de rodar o backend quando o servidor não responde', async () => {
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

  it('restaura da lixeira com o mesmo id, ou traz a recusa do servidor', async () => {
    const area = await api.restaurarArea(3);
    expect(area.properties).toMatchObject({ id: 3, nome: 'Corredor misto' });
    const local = await api.restaurarEstabelecimento(2);
    expect(local.properties).toMatchObject({ id: 2, nome: 'Metalúrgica' });
    await expect(api.restaurarArea(99)).rejects.toMatchObject({
      message: 'Área 99 não está na lixeira.',
      status: 404,
    });
  });
});

describe('mensagens no site publicado', () => {
  beforeEach(() => {
    vi.stubEnv('DEV', false);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('sem conexão, pede para verificar a conexão, sem falar de backend', async () => {
    servidorMock.use(http.get('/api/areas', () => HttpResponse.error()));
    await expect(api.areas()).rejects.toMatchObject({
      message: 'Não foi possível falar com o servidor. Verifique a sua conexão e tente de novo.',
      status: 0,
    });
  });

  it('erro sem a mensagem do backend vira um texto com o código', async () => {
    servidorMock.use(
      http.get('/api/areas', () => new HttpResponse('<h1>Bad Gateway</h1>', { status: 502 })),
      http.get('/api/municipio', () => new HttpResponse(null, { status: 404 })),
    );
    await expect(api.areas()).rejects.toMatchObject({
      message:
        'O servidor teve um problema e não atendeu ao pedido (erro 502). Tente de novo em instantes.',
    });
    await expect(api.municipio()).rejects.toMatchObject({
      message: 'O servidor não aceitou o pedido (erro 404).',
    });
  });

  it('resposta fora do contrato pede para recarregar a página', async () => {
    servidorMock.use(http.get('/api/areas', () => HttpResponse.json({ type: 'outra coisa' })));
    await expect(api.areas()).rejects.toMatchObject({
      message:
        'A resposta do servidor veio num formato que esta página não reconhece. Recarregue a ' +
        'página para buscar a versão mais nova.',
    });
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
