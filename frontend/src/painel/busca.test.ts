import { describe, expect, it } from 'vitest';
import {
  ColecaoAreasSchema,
  ColecaoEstabelecimentosSchema,
  type FeatureEstabelecimento,
} from '../api/esquemas';
import { AREAS, ESTABELECIMENTOS } from '../mocks/dados';
import { buscarNoCadastro, type ResultadoBusca } from './busca';

const areas = ColecaoAreasSchema.parse(AREAS).features;
const locais = ColecaoEstabelecimentosSchema.parse(ESTABELECIMENTOS).features;

const nomes = (resultados: ResultadoBusca[]) =>
  resultados.map((r) => (r.tipo === 'area' ? r.area.properties.nome : r.local.properties.nome));

describe('buscarNoCadastro (5.5)', () => {
  it('acha áreas e locais pelo nome, sem acento e sem maiúscula', () => {
    const { resultados, total } = buscarNoCadastro('METALURG', areas, locais);
    expect(total).toBe(1);
    expect(resultados[0]).toMatchObject({ tipo: 'local' });
    expect(nomes(resultados)).toEqual(['Metalúrgica']);
  });

  it('põe antes os nomes que começam pelo termo', () => {
    const local = (id: number, nome: string): FeatureEstabelecimento => ({
      ...locais[0]!,
      properties: { ...locais[0]!.properties, id, nome },
    });
    const lista = [local(10, 'Vila Escola'), local(11, 'Escola Zeta'), local(12, 'Escola Alfa')];
    expect(nomes(buscarNoCadastro('escola', [], lista).resultados)).toEqual([
      'Escola Alfa',
      'Escola Zeta',
      'Vila Escola',
    ]);
  });

  it('corta no limite e informa o total', () => {
    const busca = buscarNoCadastro('a', areas, locais, 2);
    expect(busca.resultados).toHaveLength(2);
    expect(busca.total).toBeGreaterThan(2);
  });

  it('sem termo, não acha nada', () => {
    expect(buscarNoCadastro('  ', areas, locais)).toEqual({ resultados: [], total: 0 });
  });
});
