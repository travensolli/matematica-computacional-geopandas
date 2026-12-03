import { describe, expect, it } from 'vitest';
import type { FeatureArea } from '../api/esquemas';
import { ordemDeDesenho } from './estilos';
import { pontoDoRotulo } from './geometria';
import { estadoDoGrupo, todosIguais } from './camadas';
import { formatarGms, formatarPar } from './formato-coordenadas';
import { margensDoMapa } from './enquadramento';
import { faixaDoZoom } from './generalizacao';
import { servidorFora } from './falha-de-blocos';
import { fundoPorId, FUNDOS } from './fundos';
import { passoDaGraticula, rotuloDaGraticula, valoresDaGraticula } from './calculo-graticula';

describe('coordenadas', () => {
  it('em graus decimais, no formato dos campos de consulta', () => {
    expect(formatarPar(-23.295, -45.966, false)).toBe('-23,29500; -45,96600');
  });

  it('em graus, minutos e segundos, com o hemisfério em português', () => {
    expect(formatarGms(-23.295, 'lat')).toBe('23°17′42,0″ S');
    expect(formatarGms(-45.966, 'lng')).toBe('45°57′57,6″ O');
    expect(formatarGms(10.5, 'lng')).toBe('10°30′00,0″ L');
  });

  it('o arredondamento leva 59,96″ ao minuto seguinte', () => {
    expect(formatarGms(-(23 + 17 / 60 + 59.96 / 3600), 'lat')).toBe('23°18′00,0″ S');
  });
});

describe('gratícula', () => {
  it('o passo deixa poucas linhas na vista, em minutos redondos', () => {
    // Numa vista de 0,12°, 1′ daria 7 linhas; 2′ dá 3.
    expect(passoDaGraticula(0.12) * 60).toBe(2);
    expect(passoDaGraticula(3) * 60).toBe(30);
    expect(passoDaGraticula(0.01) * 3600).toBe(15);
  });

  it('as linhas são os múltiplos do passo dentro da vista', () => {
    const valores = valoresDaGraticula(-23.32, -23.27, 1 / 60);
    expect(valores).toHaveLength(3);
    expect(valores[0]).toBeCloseTo(-23 - 19 / 60, 9);
  });

  it('o rótulo diz graus e minutos, e segundos só quando há', () => {
    expect(rotuloDaGraticula(-45 - 58 / 60, 'lng')).toBe('45°58′ O');
    expect(rotuloDaGraticula(-23 - 18.5 / 60, 'lat')).toBe('23°18′30″ S');
    expect(rotuloDaGraticula(0, 'lat')).toBe('0°00′');
  });
});

describe('enquadramento', () => {
  const mapa = { left: 0, top: 0, right: 1000, bottom: 600 };

  it('sem legenda, a margem é igual nos quatro lados', () => {
    expect(margensDoMapa(mapa, null, 24)).toEqual({
      paddingTopLeft: [24, 24],
      paddingBottomRight: [24, 24],
    });
  });

  it('com a legenda aberta à direita, a margem direita a desconta', () => {
    const legenda = { left: 700, top: 10, right: 990, bottom: 400 };
    expect(margensDoMapa(mapa, legenda, 24).paddingBottomRight).toEqual([324, 24]);
  });

  it('uma legenda que cobre mais da metade do mapa não é descontada', () => {
    const legenda = { left: 300, top: 10, right: 990, bottom: 400 };
    expect(margensDoMapa(mapa, legenda, 24).paddingBottomRight).toEqual([24, 24]);
  });
});

describe('camadas', () => {
  it('o grupo diz se todos, nenhum ou parte dos itens estão ligados', () => {
    expect(estadoDoGrupo({ a: true, b: true })).toBe('todos');
    expect(estadoDoGrupo({ a: false, b: false })).toBe('nenhum');
    expect(estadoDoGrupo({ a: true, b: false })).toBe('parte');
    expect(todosIguais({ a: true, b: false }, false)).toEqual({ a: false, b: false });
  });
});

describe('mapas base', () => {
  it('a Carta é o padrão, e um id desconhecido cai nela', () => {
    expect(FUNDOS[0]?.id).toBe('carta');
    expect(fundoPorId('nao-existe').id).toBe('carta');
  });

  it('a Topográfica nunca escurece, e o satélite é sempre escuro', () => {
    expect(fundoPorId('topografica').tom).toEqual({ claro: 'claro', escuro: 'claro' });
    expect(fundoPorId('satelite').tom).toEqual({ claro: 'escuro', escuro: 'escuro' });
  });

  it('todo fundo cita a fonte na atribuição', () => {
    for (const fundo of FUNDOS) expect(fundo.atribuicao).toMatch(/OpenStreetMap|Esri/);
  });

  it('o servidor só é dado como fora com três erros e nenhum bloco carregado', () => {
    expect(servidorFora({ erros: 3, carregados: 0 })).toBe(true);
    expect(servidorFora({ erros: 2, carregados: 0 })).toBe(false);
    expect(servidorFora({ erros: 9, carregados: 1 })).toBe(false);
  });
});

describe('generalização por escala', () => {
  it('os locais só ganham ícone quando a vista já não pega a cidade inteira', () => {
    expect([9, 12, 13, 14, 15, 16, 17, 19].map(faixaDoZoom)).toEqual([
      'regiao',
      'regiao',
      'cidade',
      'cidade',
      'bairro',
      'bairro',
      'rua',
      'rua',
    ]);
  });
});

function area(id: number, area_m2: number, ponto: [number, number] = [-45.96, -23.3]) {
  return {
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: [] },
    properties: { id, nome: `Área ${id}`, area_m2, ponto_do_rotulo: ponto },
  } as unknown as FeatureArea;
}

describe('ordem de desenho e ponto do rótulo', () => {
  it('desenha da maior para a menor, com o id no empate, como o backend supõe', () => {
    const ids = ordemDeDesenho([
      area(1, 1_251_866),
      area(2, 3_138_297),
      area(7, 36_226),
      area(3, 36_226),
    ]).map((a) => a.properties.id);
    expect(ids).toEqual([2, 1, 3, 7]);
  });

  it('o ponto do rótulo vem em [lng, lat] e vai para o Leaflet em [lat, lng]', () => {
    expect(pontoDoRotulo(area(1, 1, [-45.9697378, -23.2971612]))).toEqual([
      -23.2971612, -45.9697378,
    ]);
  });
});
