import type { FeatureArea, GeometriaArea } from '../api/esquemas';

/*
 * As áreas do cadastro em arquivo (5.7), montadas no navegador a partir do que a API já entregou:
 * GeoJSON para SIG (QGIS, geojson.io) e CSV para planilha. O CSV segue o costume das planilhas em
 * português: ponto e vírgula entre as colunas, vírgula decimal e a marca de UTF-8 no início, sem a
 * qual o Excel lê os acentos errado. A geometria vai junto em WKT, que o QGIS importa.
 */

/** As propriedades exportadas, na ordem das colunas do CSV. O ponto do rótulo é só de desenho. */
const COLUNAS = [
  'id',
  'nome',
  'classes',
  'escolas',
  'industrias',
  'residencias',
  'area_m2',
  'perimetro_m',
  'dentro_do_municipio',
  'fonte',
  'criado_em',
] as const;

type Coluna = (typeof COLUNAS)[number];

function propriedades(area: FeatureArea): Record<Coluna | 'estabelecimentos', unknown> {
  const p = area.properties;
  return {
    id: p.id,
    nome: p.nome,
    classes: p.classes,
    escolas: p.escolas,
    industrias: p.industrias,
    residencias: p.residencias,
    area_m2: p.area_m2,
    perimetro_m: p.perimetro_m,
    dentro_do_municipio: p.dentro_do_municipio,
    fonte: p.fonte,
    criado_em: p.criado_em,
    estabelecimentos: p.estabelecimentos,
  };
}

export function areasEmGeoJson(areas: readonly FeatureArea[]): string {
  const colecao = {
    type: 'FeatureCollection',
    features: areas.map((area) => ({
      type: 'Feature',
      properties: propriedades(area),
      geometry: area.geometry,
    })),
  };
  return `${JSON.stringify(colecao, null, 2)}\n`;
}

const anel = (pontos: number[][]) => `(${pontos.map(([x, y]) => `${x} ${y}`).join(', ')})`;
const poligono = (aneis: number[][][]) => `(${aneis.map(anel).join(', ')})`;

/** A geometria em WKT, com longitude e latitude em graus (WGS 84), como no GeoJSON. */
export function emWkt(geometria: GeometriaArea): string {
  return geometria.type === 'Polygon'
    ? `POLYGON ${poligono(geometria.coordinates)}`
    : `MULTIPOLYGON (${geometria.coordinates.map(poligono).join(', ')})`;
}

const NUMERO_CSV = new Intl.NumberFormat('pt-BR', {
  useGrouping: false,
  maximumFractionDigits: 3,
});

/**
 * Um texto que começa com =, +, -, @, tabulação ou retorno a planilha lê como fórmula. Os nomes
 * são digitados por qualquer pessoa, então ganham um apóstrofo na frente, como recomenda a OWASP
 * (CSV injection): a planilha mostra o texto, e não o resultado da fórmula. Números ficam fora:
 * -2,5 é um número negativo, não uma fórmula.
 */
const INICIO_DE_FORMULA = /^[=+\-@\t\r]/;

function celula(valor: unknown): string {
  const ehTexto = typeof valor === 'string' || Array.isArray(valor);
  const bruto =
    valor === null || valor === undefined
      ? ''
      : typeof valor === 'number'
        ? NUMERO_CSV.format(valor)
        : typeof valor === 'boolean'
          ? valor
            ? 'sim'
            : 'não'
          : Array.isArray(valor)
            ? valor.join(', ')
            : String(valor);
  const texto = ehTexto && INICIO_DE_FORMULA.test(bruto) ? `'${bruto}` : bruto;
  return /[;"\n\r]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}

const MARCA_UTF8 = '﻿';

export function areasEmCsv(areas: readonly FeatureArea[]): string {
  const cabecalho = [...COLUNAS, 'geometria_wkt'].join(';');
  const linhas = areas.map((area) => {
    const p = propriedades(area);
    return [...COLUNAS.map((coluna) => celula(p[coluna])), celula(emWkt(area.geometry))].join(';');
  });
  return `${MARCA_UTF8}${[cabecalho, ...linhas].join('\r\n')}\r\n`;
}

/** "areas-jacarei-2026-12-03.csv": a data no nome separa as cópias baixadas em dias diferentes. */
export function nomeDoArquivo(extensao: string, hoje = new Date()): string {
  const data = [
    hoje.getFullYear(),
    String(hoje.getMonth() + 1).padStart(2, '0'),
    String(hoje.getDate()).padStart(2, '0'),
  ].join('-');
  return `areas-jacarei-${data}.${extensao}`;
}

/** Entrega o texto como arquivo baixado, sem passar pelo servidor. */
export function baixarArquivo(nome: string, conteudo: string, tipo: string): void {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  // O download já começou; liberar na hora cancelaria em alguns navegadores.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
