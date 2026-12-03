import { describe, expect, it } from 'vitest';
import { ColecaoAreasSchema } from '../api/esquemas';
import { AREAS } from '../mocks/dados';
import { type Acao, estadoInicial, reduzirMapa } from './estado';
import {
  CHAVE_RASCUNHO,
  descreverRascunho,
  guardarRascunho,
  lerRascunho,
  rascunhoDoEstado,
  textoDoRascunho,
} from './rascunho-guardado';

const [jardim] = ColecaoAreasSchema.parse(AREAS).features;

const comDesenho: Acao[] = [
  { tipo: 'trocar-modo', modo: 'area' },
  { tipo: 'marcar-vertice', ponto: { lat: 0, lng: 0 } },
  { tipo: 'marcar-vertice', ponto: { lat: 0, lng: 1 } },
  { tipo: 'nomear-area', nome: 'Vila nova' },
];
const aplicar = (acoes: Acao[]) => acoes.reduce(reduzirMapa, estadoInicial());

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
});
