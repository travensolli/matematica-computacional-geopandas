import { describe, expect, it } from 'vitest';
import { ColecaoAreasSchema, ColecaoEstabelecimentosSchema } from '../api/esquemas';
import { AREAS, ESTABELECIMENTOS } from '../mocks/dados';
import type { Posicao } from './anel';
import {
  type Acao,
  edicaoAlterada,
  estadoInicial,
  type EstadoMapa,
  modoAtivo,
  RECUSAS,
  rascunhoLocalAtivo,
  reduzirMapa,
} from './estado';
import type { RascunhoGuardado } from './rascunho-guardado';

const areas = ColecaoAreasSchema.parse(AREAS).features;
const locais = ColecaoEstabelecimentosSchema.parse(ESTABELECIMENTOS).features;
const [jardim, distrito] = areas as [(typeof areas)[0], (typeof areas)[0]];
const [fatec] = locais as [(typeof locais)[0]];

const p = (lng: number, lat: number): Posicao => ({ lat, lng });
const QUADRADO = [p(0, 0), p(1, 0), p(1, 1), p(0, 1)];

const aplicar = (acoes: Acao[], inicio: EstadoMapa = estadoInicial()) =>
  acoes.reduce(reduzirMapa, inicio);

const marcar = (...pontos: Posicao[]): Acao[] =>
  pontos.map((ponto) => ({ tipo: 'marcar-vertice', ponto }));

describe('redutor do Mapa: ferramentas e rascunhos', () => {
  it('começa em Consultar, sem rascunho', () => {
    const estado = estadoInicial();
    expect(modoAtivo(estado)).toBe('consultar');
    expect(estado.area.vertices).toEqual([]);
    expect(estado.local.posicao).toBeNull();
  });

  it('trocar de modo não apaga o desenho nem o local em curso (4.2.1)', () => {
    const estado = aplicar([
      { tipo: 'trocar-modo', modo: 'area' },
      ...marcar(p(0, 0), p(1, 0)),
      { tipo: 'nomear-area', nome: 'Vila nova' },
      { tipo: 'trocar-modo', modo: 'estabelecimento' },
      { tipo: 'posicionar-local', posicao: p(2, 2) },
      { tipo: 'trocar-modo', modo: 'consultar' },
      { tipo: 'trocar-modo', modo: 'area' },
    ]);
    expect(estado.area).toEqual({
      vertices: [p(0, 0), p(1, 0)],
      fechado: false,
      nome: 'Vila nova',
    });
    expect(estado.local.posicao).toEqual(p(2, 2));
  });

  it('fecha pelo comando e pelo clique no primeiro vértice', () => {
    const pelo = aplicar([...marcar(...QUADRADO), { tipo: 'fechar-poligono' }]);
    expect(pelo.area.fechado).toBe(true);
    const peloClique = aplicar(marcar(...QUADRADO, p(0, 0)));
    expect(peloClique.area).toMatchObject({ fechado: true, vertices: QUADRADO });
    // Fechado, o desenho não aceita mais vértices nem desfazer.
    const depois = aplicar([...marcar(p(5, 5)), { tipo: 'desfazer-vertice' }], peloClique);
    expect(depois.area.vertices).toEqual(QUADRADO);
  });

  it('recusa o vértice que cruzaria o contorno e diz por quê', () => {
    const estado = aplicar(marcar(p(0, 0), p(2, 0), p(2, 1), p(1, -1)));
    expect(estado.area.vertices).toHaveLength(3);
    expect(estado.recusa).toBe(RECUSAS.cruzaAoMarcar);
    // O próximo vértice válido limpa a recusa.
    expect(aplicar(marcar(p(0, 1)), estado).recusa).toBeNull();
  });

  it('recusa fechar com poucos vértices ou cruzando', () => {
    expect(aplicar([...marcar(p(0, 0), p(1, 0)), { tipo: 'fechar-poligono' }]).recusa).toBe(
      RECUSAS.poucosParaFechar,
    );
    // A linha aberta não se cruza, mas a aresta de volta ao primeiro cruza a segunda.
    const gravata = aplicar([
      ...marcar(p(0, 0), p(1, 2), p(2, 0), p(2, 1)),
      { tipo: 'fechar-poligono' },
    ]);
    expect(gravata.area.fechado).toBe(false);
    expect(gravata.recusa).toBe(RECUSAS.cruzaAoFechar);
  });

  it('ignora o mesmo ponto marcado duas vezes, como no duplo clique', () => {
    expect(aplicar(marcar(p(0, 0), p(0, 0))).area.vertices).toEqual([p(0, 0)]);
  });

  it('recomeçar com três vértices ou mais pede confirmação (4.2.3); com menos, não', () => {
    const dois = aplicar([...marcar(p(0, 0), p(1, 0)), { tipo: 'pedir-recomecar' }]);
    expect(dois.confirmacao).toBeNull();
    expect(dois.area.vertices).toEqual([]);

    const tres = aplicar([
      ...marcar(p(0, 0), p(1, 0), p(1, 1)),
      { tipo: 'nomear-area', nome: 'Vila' },
      { tipo: 'pedir-recomecar' },
    ]);
    expect(tres.confirmacao).toEqual({ tipo: 'recomecar' });
    expect(tres.area.vertices).toHaveLength(3);
    expect(reduzirMapa(tres, { tipo: 'desistir' }).area.vertices).toHaveLength(3);
    const confirmado = reduzirMapa(tres, { tipo: 'confirmar' });
    expect(confirmado.area).toEqual({ vertices: [], fechado: false, nome: 'Vila' });
    expect(confirmado.confirmacao).toBeNull();
  });

  it('a área salva zera o rascunho, nome inclusive', () => {
    const estado = aplicar([
      ...marcar(...QUADRADO),
      { tipo: 'fechar-poligono' },
      { tipo: 'nomear-area', nome: 'Vila' },
      { tipo: 'area-salva' },
    ]);
    expect(estado.area).toEqual({ vertices: [], fechado: false, nome: '' });
  });
});

describe('redutor do Mapa: edição de local', () => {
  it('a edição tem rascunho próprio e não mexe no cadastro novo', () => {
    const estado = aplicar([
      { tipo: 'trocar-modo', modo: 'estabelecimento' },
      { tipo: 'posicionar-local', posicao: p(9, 9) },
      { tipo: 'editar-local', local: fatec },
      { tipo: 'nomear-local', nome: 'Fatec' },
    ]);
    expect(modoAtivo(estado)).toBe('edicao');
    expect(rascunhoLocalAtivo(estado)).toMatchObject({ nome: 'Fatec', tipo: 'escola' });
    expect(estado.local.posicao).toEqual(p(9, 9));
    expect(edicaoAlterada(estado)).toBe(true);

    const cancelada = reduzirMapa(estado, { tipo: 'cancelar-edicao' });
    expect(modoAtivo(cancelada)).toBe('estabelecimento');
    expect(rascunhoLocalAtivo(cancelada).posicao).toEqual(p(9, 9));
  });

  it('salva a edição, volta ao modo e destaca o local', () => {
    const estado = aplicar([
      { tipo: 'editar-local', local: fatec },
      { tipo: 'local-salvo', id: 1 },
    ]);
    expect(modoAtivo(estado)).toBe('consultar');
    expect(estado.localDestacado).toBe(1);
  });

  it('o local novo salvo zera o rascunho e guarda o tipo', () => {
    const estado = aplicar([
      { tipo: 'trocar-modo', modo: 'estabelecimento' },
      { tipo: 'mudar-tipo-local', tipoLocal: 'industria' },
      { tipo: 'posicionar-local', posicao: p(1, 1) },
      { tipo: 'nomear-local', nome: 'Metalúrgica' },
      { tipo: 'local-salvo', id: 9 },
    ]);
    expect(estado.local).toEqual({ posicao: null, tipo: 'industria', nome: '' });
  });
});

describe('redutor do Mapa: redesenho', () => {
  const redesenhando = aplicar([{ tipo: 'redesenhar', area: jardim }]);

  it('abre com o contorno da área, sem o vértice repetido do fim', () => {
    expect(modoAtivo(redesenhando)).toBe('redesenho');
    expect(redesenhando.redesenho).toMatchObject({ atual: 0, alterado: false });
    expect(redesenhando.redesenho?.vertices).toHaveLength(4);
  });

  it('navega pelos vértices em volta, nos dois sentidos', () => {
    expect(
      reduzirMapa(redesenhando, { tipo: 'ir-para-vertice', indice: -1 }).redesenho?.atual,
    ).toBe(3);
    expect(reduzirMapa(redesenhando, { tipo: 'ir-para-vertice', indice: 4 }).redesenho?.atual).toBe(
      0,
    );
  });

  it('move, insere e remove vértices, e marca a forma como alterada', () => {
    const [primeiro, segundo] = redesenhando.redesenho!.vertices as [Posicao, Posicao];
    const inserido = reduzirMapa(redesenhando, { tipo: 'inserir-vertice' });
    expect(inserido.redesenho?.vertices).toHaveLength(5);
    expect(inserido.redesenho?.atual).toBe(1);
    expect(inserido.redesenho?.vertices[1]).toEqual({
      lat: (primeiro.lat + segundo.lat) / 2,
      lng: (primeiro.lng + segundo.lng) / 2,
    });
    expect(inserido.redesenho?.alterado).toBe(true);

    const movido = reduzirMapa(inserido, { tipo: 'mover-vertice', ponto: p(-45.965, -23.315) });
    expect(movido.redesenho?.vertices[1]).toEqual(p(-45.965, -23.315));

    const removido = reduzirMapa(movido, { tipo: 'remover-vertice' });
    expect(removido.redesenho?.vertices).toHaveLength(4);
    expect(removido.redesenho?.atual).toBe(0);
  });

  it('recusa mover para onde o contorno cruzaria e remover abaixo de três', () => {
    // O canto de baixo à esquerda, levado para fora do lado direito: a aresta de volta o cruza.
    const cruzado = reduzirMapa(redesenhando, {
      tipo: 'mover-vertice',
      ponto: p(-45.955, -23.305),
    });
    expect(cruzado.recusa).toBe(RECUSAS.cruzaAoMover);
    expect(cruzado.redesenho?.vertices).toEqual(redesenhando.redesenho?.vertices);

    const tres = reduzirMapa(redesenhando, { tipo: 'remover-vertice' });
    expect(reduzirMapa(tres, { tipo: 'remover-vertice' }).recusa).toBe(RECUSAS.poucosParaRemover);
  });

  it('cancelar sem mudança sai; com mudança, pede confirmação (4.2.3)', () => {
    expect(modoAtivo(reduzirMapa(redesenhando, { tipo: 'pedir-cancelar-redesenho' }))).toBe(
      'consultar',
    );
    const alterado = reduzirMapa(redesenhando, { tipo: 'inserir-vertice' });
    const pedido = reduzirMapa(alterado, { tipo: 'pedir-cancelar-redesenho' });
    expect(pedido.confirmacao).toEqual({ tipo: 'cancelar-redesenho' });
    expect(modoAtivo(pedido)).toBe('redesenho');
    expect(modoAtivo(reduzirMapa(pedido, { tipo: 'confirmar' }))).toBe('consultar');
  });

  it('começar outra edição por cima de uma alterada pede confirmação (4.2.3)', () => {
    const alterado = reduzirMapa(redesenhando, { tipo: 'inserir-vertice' });
    const pedido = reduzirMapa(alterado, { tipo: 'redesenhar', area: distrito });
    expect(pedido.confirmacao).toEqual({
      tipo: 'trocar-edicao',
      depois: { tipo: 'redesenhar', area: distrito },
    });
    expect(reduzirMapa(pedido, { tipo: 'desistir' }).redesenho?.vertices).toHaveLength(5);
    const trocado = reduzirMapa(pedido, { tipo: 'confirmar' });
    expect(trocado.ferramenta).toMatchObject({ tipo: 'redesenho', area: distrito });
    expect(trocado.redesenho?.alterado).toBe(false);

    // Sem mudança, a troca é direta.
    const direto = reduzirMapa(redesenhando, { tipo: 'editar-local', local: fatec });
    expect(direto.confirmacao).toBeNull();
    expect(modoAtivo(direto)).toBe('edicao');
  });

  it('trocar de ferramenta com o redesenho ou o local alterado pede confirmação (4.2.3)', () => {
    const alterado = reduzirMapa(redesenhando, { tipo: 'inserir-vertice' });
    const pedido = reduzirMapa(alterado, { tipo: 'trocar-modo', modo: 'estabelecimento' });
    expect(pedido.confirmacao).toEqual({ tipo: 'trocar-modo', modo: 'estabelecimento' });
    expect(modoAtivo(pedido)).toBe('redesenho');
    expect(reduzirMapa(pedido, { tipo: 'desistir' }).redesenho?.vertices).toHaveLength(5);
    const trocado = reduzirMapa(pedido, { tipo: 'confirmar' });
    expect(modoAtivo(trocado)).toBe('estabelecimento');
    expect(trocado.redesenho).toBeNull();

    const localAlterado = aplicar([
      { tipo: 'editar-local', local: fatec },
      { tipo: 'nomear-local', nome: 'Outro nome' },
      { tipo: 'trocar-modo', modo: 'area' },
    ]);
    expect(localAlterado.confirmacao).toEqual({ tipo: 'trocar-modo', modo: 'area' });
    expect(modoAtivo(reduzirMapa(localAlterado, { tipo: 'confirmar' }))).toBe('area');

    // Sem mudança, a troca é direta.
    const direto = reduzirMapa(redesenhando, { tipo: 'trocar-modo', modo: 'area' });
    expect(direto.confirmacao).toBeNull();
    expect(modoAtivo(direto)).toBe('area');
  });

  it('o arraste das alças entra no estado', () => {
    const vertices = [p(0, 0), p(1, 0), p(1, 1)];
    const estado = reduzirMapa(redesenhando, { tipo: 'forma-arrastada', vertices });
    expect(estado.redesenho).toMatchObject({ vertices, alterado: true });
  });
});

describe('redutor do Mapa: exclusão e rascunho guardado', () => {
  it('a exclusão da área em redesenho encerra o redesenho', () => {
    const estado = aplicar([
      { tipo: 'redesenhar', area: jardim },
      { tipo: 'excluido', exclusao: { tipo: 'area', id: 1, nome: 'Jardim', detalhe: '' } },
    ]);
    expect(modoAtivo(estado)).toBe('consultar');
    expect(estado.exclusao).toMatchObject({ id: 1 });
    expect(reduzirMapa(estado, { tipo: 'dispensar-exclusao' }).exclusao).toBeNull();
  });

  it('a exclusão do local destacado tira o destaque', () => {
    const estado = aplicar([
      { tipo: 'destacar-local', id: 1 },
      { tipo: 'excluido', exclusao: { tipo: 'local', id: 1, nome: 'Fatec', detalhe: '' } },
    ]);
    expect(estado.localDestacado).toBeNull();
  });

  const guardado: RascunhoGuardado = {
    versao: 1,
    modo: 'area',
    area: { vertices: [p(0, 0), p(1, 0)], fechado: false, nome: 'Vila' },
    local: { posicao: p(5, 5), tipo: 'industria', nome: '' },
    redesenho: null,
    edicao: null,
  };

  it('retoma o rascunho oferecido no modo em que estava', () => {
    const estado = reduzirMapa(estadoInicial(guardado), { tipo: 'retomar', area: null });
    expect(estado.oferta).toBeNull();
    expect(modoAtivo(estado)).toBe('area');
    expect(estado.area).toEqual(guardado.area);
    expect(estado.local).toEqual(guardado.local);
  });

  it('não sobrescreve o que já foi feito nesta visita', () => {
    const estado = aplicar(
      [...marcar(p(7, 7)), { tipo: 'retomar', area: null }],
      estadoInicial(guardado),
    );
    expect(estado.area.vertices).toEqual([p(7, 7)]);
    expect(estado.local).toEqual(guardado.local);
  });

  it('retoma o redesenho guardado, se a área ainda existe', () => {
    const vertices = [p(-45.97, -23.31), p(-45.96, -23.31), p(-45.96, -23.3)];
    const oferta = { ...guardado, redesenho: { id: 1, nome: 'Jardim', vertices } };
    const estado = reduzirMapa(estadoInicial(oferta), { tipo: 'retomar', area: jardim });
    expect(modoAtivo(estado)).toBe('redesenho');
    expect(estado.redesenho).toMatchObject({ vertices, alterado: true });
  });

  it('retoma a edição guardada de um local, se ele ainda existe (4.2.2)', () => {
    const edicao = { posicao: p(1, 1), tipo: 'escola' as const, nome: 'Fatec II' };
    const oferta = {
      ...guardado,
      edicao: { id: fatec.properties.id, nome: 'Fatec', local: edicao },
    };
    const estado = reduzirMapa(estadoInicial(oferta), {
      tipo: 'retomar',
      area: null,
      local: fatec,
    });
    expect(modoAtivo(estado)).toBe('edicao');
    expect(rascunhoLocalAtivo(estado)).toEqual(edicao);
    expect(edicaoAlterada(estado)).toBe(true);
    expect(estado.localDestacado).toBe(fatec.properties.id);
    // Sem o local (excluído nesse meio tempo), o resto do rascunho volta assim mesmo.
    const semLocal = reduzirMapa(estadoInicial(oferta), { tipo: 'retomar', area: null });
    expect(modoAtivo(semLocal)).toBe('area');
  });

  it('descartar a oferta não muda os rascunhos', () => {
    const estado = reduzirMapa(estadoInicial(guardado), { tipo: 'descartar-oferta' });
    expect(estado.oferta).toBeNull();
    expect(estado.area.vertices).toEqual([]);
  });
});
