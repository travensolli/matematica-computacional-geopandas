import { describe, expect, it } from 'vitest';
import { ColecaoAreasSchema, ColecaoEstabelecimentosSchema } from '../api/esquemas';
import { AREAS, ESTABELECIMENTOS } from '../mocks/dados';
import { type Acao, estadoInicial, type EstadoMapa, reduzirMapa } from './estado';
import {
  CHAVE_RASCUNHO,
  descreverRascunho,
  guardarRascunho,
  lerRascunho,
  rascunhoDoEstado,
  rascunhoParaGuardar,
  textoDoRascunho,
} from './rascunho-guardado';

const [jardim] = ColecaoAreasSchema.parse(AREAS).features;
const [fatec] = ColecaoEstabelecimentosSchema.parse(ESTABELECIMENTOS).features;

const comDesenho: Acao[] = [
  { tipo: 'trocar-modo', modo: 'area' },
  { tipo: 'marcar-vertice', ponto: { lat: 0, lng: 0 } },
  { tipo: 'marcar-vertice', ponto: { lat: 0, lng: 1 } },
  { tipo: 'nomear-area', nome: 'Vila nova' },
];
const aplicar = (acoes: Acao[], inicio: EstadoMapa = estadoInicial()) =>
  acoes.reduce(reduzirMapa, inicio);

describe('rascunho guardado na sessão', () => {
  it('sem trabalho em curso, não há o que guardar', () => {
    expect(rascunhoDoEstado(estadoInicial())).toBeNull();
    // Um redesenho aberto e ainda sem mudança também não.
    const aberto = reduzirMapa(estadoInicial(), { tipo: 'redesenhar', area: jardim! });
    expect(rascunhoDoEstado(aberto)).toBeNull();
  });

  it('guarda, lê de volta e apaga', () => {
    const estado = aplicar(comDesenho);
    const rascunho = rascunhoDoEstado(estado)!;
    expect(rascunho).toMatchObject({ modo: 'area', area: { nome: 'Vila nova' } });

    guardarRascunho(sessionStorage, textoDoRascunho(rascunho));
    expect(lerRascunho(sessionStorage)).toEqual(rascunho);
    guardarRascunho(sessionStorage, null);
    expect(sessionStorage.getItem(CHAVE_RASCUNHO)).toBeNull();
  });

  it('guarda o redesenho alterado com o id e o nome da área', () => {
    const estado = aplicar([{ tipo: 'redesenhar', area: jardim! }, { tipo: 'inserir-vertice' }]);
    expect(rascunhoDoEstado(estado)?.redesenho).toMatchObject({
      id: 1,
      nome: 'Jardim Santa Maria',
    });
  });

  it('ignora o que não passa pelo esquema, sem quebrar a tela', () => {
    sessionStorage.setItem(CHAVE_RASCUNHO, '{não é json');
    expect(lerRascunho(sessionStorage)).toBeNull();
    sessionStorage.setItem(CHAVE_RASCUNHO, JSON.stringify({ versao: 2 }));
    expect(lerRascunho(sessionStorage)).toBeNull();
    expect(lerRascunho(null)).toBeNull();
  });

  it('descreve o rascunho em uma frase', () => {
    const estado = aplicar([
      ...comDesenho,
      { tipo: 'trocar-modo', modo: 'estabelecimento' },
      { tipo: 'mudar-tipo-local', tipoLocal: 'industria' },
      { tipo: 'nomear-local', nome: 'Metalúrgica' },
    ]);
    expect(descreverRascunho(rascunhoDoEstado(estado)!)).toBe(
      'um desenho com 2 vértices, “Vila nova” e indústria “Metalúrgica”',
    );
  });

  it('guarda a edição alterada de um local, com o id e o nome de antes (4.2.2)', () => {
    const aberta = aplicar([{ tipo: 'editar-local', local: fatec! }]);
    expect(rascunhoDoEstado(aberta)).toBeNull();
    const alterada = reduzirMapa(aberta, { tipo: 'nomear-local', nome: 'Fatec Jacareí II' });
    const rascunho = rascunhoDoEstado(alterada)!;
    expect(rascunho.edicao).toEqual({
      id: fatec!.properties.id,
      nome: fatec!.properties.nome,
      local: { ...alterada.edicao },
    });
    expect(descreverRascunho(rascunho)).toBe(`a edição de “${fatec!.properties.nome}”`);
    guardarRascunho(sessionStorage, textoDoRascunho(rascunho));
    expect(lerRascunho(sessionStorage)).toEqual(rascunho);
  });

  it('lê o rascunho guardado antes da edição de local, sem ela', () => {
    const antigo = { ...rascunhoDoEstado(aplicar(comDesenho))!, edicao: undefined };
    sessionStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(antigo));
    expect(lerRascunho(sessionStorage)?.edicao).toBeNull();
  });
});

describe('o que guardar enquanto a oferta espera (4.2.2)', () => {
  const oferta = rascunhoDoEstado(aplicar(comDesenho))!;

  it('sem trabalho novo, guarda a oferta como está', () => {
    expect(rascunhoParaGuardar(estadoInicial(oferta))).toEqual(oferta);
  });

  it('o trabalho novo entra, e a oferta fica nas fatias vazias', () => {
    const estado = aplicar(
      [
        { tipo: 'trocar-modo', modo: 'estabelecimento' },
        { tipo: 'posicionar-local', posicao: { lat: 3, lng: 3 } },
      ],
      estadoInicial(oferta),
    );
    const guardado = rascunhoParaGuardar(estado)!;
    expect(guardado.modo).toBe('estabelecimento');
    expect(guardado.area).toEqual(oferta.area);
    expect(guardado.local.posicao).toEqual({ lat: 3, lng: 3 });
  });

  it('a área desenhada agora vence a da oferta', () => {
    const estado = aplicar(
      [
        { tipo: 'trocar-modo', modo: 'area' },
        { tipo: 'marcar-vertice', ponto: { lat: 5, lng: 5 } },
      ],
      estadoInicial(oferta),
    );
    expect(rascunhoParaGuardar(estado)?.area.vertices).toEqual([{ lat: 5, lng: 5 }]);
  });

  it('respondida a oferta, guarda só o estado', () => {
    const estado = reduzirMapa(estadoInicial(oferta), { tipo: 'descartar-oferta' });
    expect(rascunhoParaGuardar(estado)).toBeNull();
  });
});
