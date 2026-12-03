import { describe, expect, it } from 'vitest';
import { ColecaoAreasSchema, type FeatureArea } from '../api/esquemas';
import { AREAS } from '../mocks/dados';
import { areasEmCsv, areasEmGeoJson, emWkt, nomeDoArquivo } from './exportar';

const areas = ColecaoAreasSchema.parse(AREAS).features;

describe('exportar as áreas (5.7)', () => {
  it('GeoJSON: a coleção com as propriedades do cadastro, sem o ponto do rótulo', () => {
    const colecao = JSON.parse(areasEmGeoJson(areas)) as {
      type: string;
      features: Array<{ properties: Record<string, unknown>; geometry: unknown }>;
    };
    expect(colecao.type).toBe('FeatureCollection');
    expect(colecao.features).toHaveLength(areas.length);
    const primeira = colecao.features[0]!;
    expect(primeira.properties).toMatchObject({
      id: areas[0]!.properties.id,
      nome: areas[0]!.properties.nome,
      classes: areas[0]!.properties.classes,
    });
    expect(primeira.properties).not.toHaveProperty('ponto_do_rotulo');
    expect(primeira.geometry).toEqual(areas[0]!.geometry);
  });

  it('CSV: ponto e vírgula, vírgula decimal, marca de UTF-8 e a geometria em WKT', () => {
    const csv = areasEmCsv(areas);
    expect(csv.startsWith('﻿')).toBe(true);
    const [cabecalho, primeira] = csv.slice(1).split('\r\n');
    expect(cabecalho).toBe(
      'id;nome;classes;escolas;industrias;residencias;area_m2;perimetro_m;dentro_do_municipio;fonte;criado_em;geometria_wkt',
    );
    const celulas = primeira!.split(';');
    expect(celulas[1]).toBe(areas[0]!.properties.nome);
    expect(celulas[11]).toMatch(/^POLYGON \(\(-45\.\d+ -23\.\d+, /);
    expect(csv.trimEnd().split('\r\n')).toHaveLength(areas.length + 1);
  });

  it('CSV: números em português e textos com separador entre aspas', () => {
    const area: FeatureArea = {
      ...areas[0]!,
      properties: {
        ...areas[0]!.properties,
        nome: 'Vila "Nova"; norte',
        classes: ['escolar', 'industrial'],
        area_m2: 12345.6,
        dentro_do_municipio: true,
      },
    };
    const linha = areasEmCsv([area]).split('\r\n')[1]!;
    expect(linha).toContain(';"Vila ""Nova""; norte";escolar, industrial;');
    expect(linha).toContain(';12345,6;');
    expect(linha).toContain(';sim;');
  });

  it('CSV: um texto que a planilha leria como fórmula vai como texto (OWASP)', () => {
    const comNome = (nome: string, area_m2 = 10) =>
      areasEmCsv([{ ...areas[0]!, properties: { ...areas[0]!.properties, nome, area_m2 } }]).split(
        '\r\n',
      )[1]!;
    expect(comNome('=1+1')).toContain(";'=1+1;");
    expect(comNome('+5')).toContain(";'+5;");
    expect(comNome('-5')).toContain(";'-5;");
    expect(comNome('@SOMA(A1)')).toContain(";'@SOMA(A1);");
    expect(comNome('\tx')).toContain(";'\tx;");
    expect(comNome('=HYPERLINK("http://exemplo.invalido";"clique")')).toContain(
      `;"'=HYPERLINK(""http://exemplo.invalido"";""clique"")";`,
    );
    // Números negativos são números, não fórmulas: ficam como estão.
    expect(comNome('Centro', -2.5)).toContain(';Centro;');
    expect(comNome('Centro', -2.5)).toContain(';-2,5;');
  });

  it('WKT de multipolígono', () => {
    expect(
      emWkt({
        type: 'MultiPolygon',
        coordinates: [
          [
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 0],
            ],
          ],
          [
            [
              [2, 2],
              [3, 2],
              [3, 3],
              [2, 2],
            ],
          ],
        ],
      }),
    ).toBe('MULTIPOLYGON (((0 0, 1 0, 1 1, 0 0)), ((2 2, 3 2, 3 3, 2 2)))');
  });

  it('o nome do arquivo leva a data', () => {
    expect(nomeDoArquivo('csv', new Date(2026, 11, 3))).toBe('areas-jacarei-2026-12-03.csv');
  });
});
