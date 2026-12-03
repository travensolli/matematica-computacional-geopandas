/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/* Paleta validada por medida (3.3.1). As cores vêm do tokens.css, lido do disco como em
   estilos/tokens.test.ts: com `css: false` no Vitest, um import ?raw de CSS chega vazio. O Vitest
   roda na pasta frontend. Sem dependências: as fórmulas estão aqui embaixo. */

type Rgb = readonly [number, number, number];
type Matriz = readonly [Rgb, Rgb, Rgb];
interface Cor {
  rgb: Rgb;
  alfa: number;
}

// ---------- leitura do tokens.css ----------

const CSS = readFileSync(join(process.cwd(), 'src', 'estilos', 'tokens.css'), 'utf8');

/** Declarações `--nome: valor;` de todos os blocos com esse seletor exato, na ordem do arquivo. */
function bloco(seletor: string): Record<string, string> {
  const escapado = seletor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const blocos = [...CSS.matchAll(new RegExp(`(?:^|\\n)\\s*${escapado}\\s*\\{([^}]*)\\}`, 'g'))];
  if (blocos.length === 0) throw new Error(`tokens.css não tem o bloco ${seletor}`);
  const semComentarios = blocos
    .map((b) => (b[1] ?? '').replace(/\/\*[\s\S]*?\*\//g, ''))
    .join('\n');
  return Object.fromEntries(
    [...semComentarios.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((d) => [
      d[1],
      (d[2] ?? '').trim(),
    ]),
  );
}

function lerCor(valor: string | undefined, nome: string): Cor {
  if (valor === undefined) throw new Error(`falta ${nome} no tokens.css`);
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(valor);
  if (hex?.[1]) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1];
    const canal = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255;
    return { rgb: [canal(0), canal(2), canal(4)], alfa: 1 };
  }
  const rgb = /^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*(?:\/\s*([\d.]+))?\s*\)$/.exec(valor);
  if (rgb) {
    const [r, g, b, a] = [rgb[1], rgb[2], rgb[3], rgb[4]].map(Number);
    return {
      rgb: [(r ?? 0) / 255, (g ?? 0) / 255, (b ?? 0) / 255],
      alfa: Number.isNaN(a) ? 1 : (a ?? 1),
    };
  }
  throw new Error(`${nome}: cor em formato não previsto (${valor})`);
}

const hex = (h: string): Rgb => lerCor(h, h).rgb;

// ---------- fórmulas ----------

const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gama = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const aplicar = (m: Matriz, v: Rgb): Rgb => [
  m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
  m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
  m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
];
const mapear = (v: Rgb, f: (x: number) => number): Rgb => [f(v[0]), f(v[1]), f(v[2])];

/** Luminância relativa da WCAG 2. */
function luminancia(c: Rgb): number {
  const [r, g, b] = mapear(c, linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste da WCAG 2, de 1 a 21. */
function contraste(a: Rgb, b: Rgb): number {
  const [x, y] = [luminancia(a), luminancia(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Cor com alfa sobre um fundo opaco, composta em sRGB como faz o navegador. */
const sobre = (cor: Cor, fundo: Rgb): Rgb => [
  cor.rgb[0] * cor.alfa + fundo[0] * (1 - cor.alfa),
  cor.rgb[1] * cor.alfa + fundo[1] * (1 - cor.alfa),
  cor.rgb[2] * cor.alfa + fundo[2] * (1 - cor.alfa),
];

/* Machado, Oliveira e Fernandes (2009), severidade 1,0, aplicada em RGB linear. */
const MACHADO = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
} as const satisfies Record<string, Matriz>;
type Visao = 'normal' | keyof typeof MACHADO;
const VISOES: readonly Visao[] = ['normal', 'protanopia', 'deuteranopia', 'tritanopia'];

function simular(c: Rgb, visao: Visao): Rgb {
  if (visao === 'normal') return c;
  const r = aplicar(MACHADO[visao], mapear(c, linear));
  return mapear(r, (x) => gama(Math.min(1, Math.max(0, x))));
}

const SRGB_XYZ: Matriz = [
  [0.4124564, 0.3575761, 0.1804375],
  [0.2126729, 0.7151522, 0.072175],
  [0.0193339, 0.119192, 0.9503041],
];

/** CIELAB, iluminante D65. */
function lab(c: Rgb): Rgb {
  const [x, y, z] = aplicar(SRGB_XYZ, mapear(c, linear));
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const [fx, fy, fz] = [f(x / 0.95047), f(y), f(z / 1.08883)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** Diferença de cor CIEDE2000 entre duas cores sRGB. */
const ciede2000 = (c1: Rgb, c2: Rgb) => deltaE2000(lab(c1), lab(c2));

/** CIEDE2000 entre duas cores CIELAB (Sharma, Wu e Dalal 2005). */
function deltaE2000([L1, a1, b1]: Rgb, [L2, a2, b2]: Rgb): number {
  const grau = Math.PI / 180;
  const Cm = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  const [a1p, a2p] = [(1 + G) * a1, (1 + G) * a2];
  const [C1p, C2p] = [Math.hypot(a1p, b1), Math.hypot(a2p, b2)];
  const matiz = (b: number, a: number) =>
    b === 0 && a === 0 ? 0 : (((Math.atan2(b, a) / grau) % 360) + 360) % 360;
  const [h1p, h2p] = [matiz(b1, a1p), matiz(b2, a2p)];
  const cromaticas = C1p * C2p !== 0;
  let dhp = cromaticas ? h2p - h1p : 0;
  if (dhp > 180) dhp -= 360;
  else if (dhp < -180) dhp += 360;
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * grau);
  const Lpm = (L1 + L2) / 2;
  const Cpm = (C1p + C2p) / 2;
  let hpm = h1p + h2p;
  if (cromaticas) {
    if (Math.abs(h1p - h2p) <= 180) hpm = (h1p + h2p) / 2;
    else hpm = h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2;
  }
  const T =
    1 -
    0.17 * Math.cos((hpm - 30) * grau) +
    0.24 * Math.cos(2 * hpm * grau) +
    0.32 * Math.cos((3 * hpm + 6) * grau) -
    0.2 * Math.cos((4 * hpm - 63) * grau);
  const dTheta = 30 * Math.exp(-(((hpm - 275) / 25) ** 2));
  const RC = 2 * Math.sqrt(Cpm ** 7 / (Cpm ** 7 + 25 ** 7));
  const SL = 1 + (0.015 * (Lpm - 50) ** 2) / Math.sqrt(20 + (Lpm - 50) ** 2);
  const SC = 1 + 0.045 * Cpm;
  const SH = 1 + 0.015 * Cpm * T;
  const RT = -Math.sin(2 * dTheta * grau) * RC;
  return Math.sqrt(
    (dLp / SL) ** 2 + (dCp / SC) ** 2 + (dHp / SH) ** 2 + RT * (dCp / SC) * (dHp / SH),
  );
}

/** Matiz OKLCH em graus, para conferir a convenção de uso do solo. */
function matizOklch(c: Rgb): number {
  const [r, g, b] = mapear(c, linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
}

/** Pior distância de um par entre as quatro visões. */
const piorDistancia = (a: Rgb, b: Rgb) =>
  Math.min(...VISOES.map((v) => ciede2000(simular(a, v), simular(b, v))));
const pares = <T>(xs: readonly T[]) =>
  xs.flatMap((a, i) => xs.slice(i + 1).map((b) => [a, b] as const));

// ---------- referências ----------

/* Cor de referência de cada fundo: média, em luz linear, de 3x3 blocos de zoom 14 sobre o centro
   de Jacareí (x 6099-6101, y 9282-9284), depois do filtro de cada fundo (3.2.4). São medidas de
   serviços de fora, não tokens; refazer se o filtro mudar.
   - Carta atenuada: OpenStreetMap padrão (média crua #e8e7de) com saturate(0.6) e opacidade 0,7
     sobre o --papel.
   - Topográfica: OpenTopoMap sem filtro; o relevo sombreado e a mata a deixam mais escura.
   - Fundo neutro: Esri World Light Gray Base, sem filtro (o fundo do bloco é o cinza 240).
   - Carta escurecida: OSM com invert(1) hue-rotate(180deg) saturate(0.6) contrast(0.85)
     brightness(0.95).
   - Satélite escurecido: Esri World Imagery com brightness(0.7). Sem filtro, a média urbana é
     #767159 (luminância 0,16), um meio-tom em que nem cor clara nem escura chega a 3:1.
   - Fundo neutro escurecido: o mesmo cinza com invert(1) contrast(0.9) brightness(1.1). */
const FUNDOS = {
  claro: { 'Carta atenuada': '#eaeae6', Topográfica: '#d3d1c9', 'Fundo neutro': '#f0f0f0' },
  escuro: {
    'Carta escurecida': '#2e2d29',
    'Satélite escurecido': '#524f3e',
    'Fundo neutro escurecido': '#1d1d1d',
  },
} as const;
const SATELITE_SEM_FILTRO = '#767159';

/* Limiar de separação: ΔE2000 ≥ 10 no pior caso entre visão normal, protanopia, deuteranopia e
   tritanopia. A diferença mínima perceptível é ~1 em áreas grandes; num traço de 2 px ela
   cresce várias vezes (Stone, Szafir e Setlur 2014), e 10 deixa margem para isso. */
const DISTANCIA_MINIMA = 10;
const CONTRASTE_GRAFICO = 3; // WCAG 1.4.11
const CONTRASTE_TEXTO = 4.5; // WCAG 1.4.3

// ---------- mapa ----------

const TONS = ['claro', 'escuro'] as const;
const CONTORNOS = [
  '--mapa-escolar',
  '--mapa-industrial',
  '--mapa-residencial-traco',
  '--mapa-sem-classe',
  '--mapa-tinta',
] as const;
const MARCADORES = ['--mapa-escolar', '--mapa-industrial', '--mapa-residencial'] as const;
const LINHAS = [...CONTORNOS, '--mapa-universo', '--mapa-resultado'] as const;

describe.each(TONS)('cores do mapa sobre fundo %s', (tom) => {
  const tokens = bloco(`[data-fundo-tom='${tom}']`);
  const cor = (nome: string) => lerCor(tokens[nome], nome);
  const fundos = Object.entries(FUNDOS[tom]).map(([nome, h]) => [nome, hex(h)] as const);

  it.each(LINHAS)('%s tem 3:1 contra a referência de cada fundo', (nome) => {
    for (const [fundo, rgb] of fundos)
      expect(contraste(cor(nome).rgb, rgb), `${nome} sobre ${fundo}`).toBeGreaterThanOrEqual(
        CONTRASTE_GRAFICO,
      );
  });

  it.each(LINHAS)('%s tem 3:1 sobre o véu, dentro da área', (nome) => {
    for (const [fundo, rgb] of fundos)
      expect(
        contraste(cor(nome).rgb, sobre(cor('--mapa-veu'), rgb)),
        `${nome} sobre o véu em ${fundo}`,
      ).toBeGreaterThanOrEqual(CONTRASTE_GRAFICO);
  });

  it.each(LINHAS)('%s tem 3:1 contra o halo', (nome) => {
    expect(contraste(cor(nome).rgb, cor('--mapa-halo').rgb)).toBeGreaterThanOrEqual(
      CONTRASTE_GRAFICO,
    );
  });

  it('o ícone do marcador tem 3:1 contra o círculo', () => {
    for (const fundo of ['--mapa-escolar', '--mapa-industrial'])
      expect(contraste(cor('--mapa-icone').rgb, cor(fundo).rgb), fundo).toBeGreaterThanOrEqual(
        CONTRASTE_GRAFICO,
      );
    expect(
      contraste(cor('--mapa-icone-residencia').rgb, cor('--mapa-residencial').rgb),
    ).toBeGreaterThanOrEqual(CONTRASTE_GRAFICO);
  });

  it.each([
    ['contornos', CONTORNOS],
    ['marcadores', MARCADORES],
  ] as const)('as classes se separam nos %s, nas três simulações', (_, chaves) => {
    for (const [a, b] of pares(chaves))
      expect(piorDistancia(cor(a).rgb, cor(b).rgb), `${a} × ${b}`).toBeGreaterThanOrEqual(
        DISTANCIA_MINIMA,
      );
  });

  it('segue a convenção: azul, magenta mais claro que o azul, amarelo', () => {
    const [escolar, industrial, residencial] = MARCADORES.map((n) => cor(n).rgb);
    if (!escolar || !industrial || !residencial) throw new Error('faltam cores');
    expect(matizOklch(escolar)).toBeGreaterThanOrEqual(235);
    expect(matizOklch(escolar)).toBeLessThanOrEqual(265);
    expect(matizOklch(industrial)).toBeGreaterThanOrEqual(300);
    expect(matizOklch(industrial)).toBeLessThanOrEqual(350);
    expect(matizOklch(residencial)).toBeGreaterThanOrEqual(75);
    expect(matizOklch(residencial)).toBeLessThanOrEqual(100);
    expect(luminancia(industrial)).toBeGreaterThan(luminancia(escolar) * 1.25);
  });
});

it('o halo escuro separa o contorno até do satélite sem filtro', () => {
  const halo = lerCor(bloco("[data-fundo-tom='escuro']")['--mapa-halo'], '--mapa-halo');
  expect(contraste(halo.rgb, hex(SATELITE_SEM_FILTRO))).toBeGreaterThanOrEqual(CONTRASTE_GRAFICO);
});

// ---------- interface ----------

const TEMAS = [
  ['claro', bloco(':root')],
  ['escuro', { ...bloco(':root'), ...bloco('.tema-escuro') }],
] as const;
const CLASSES_INTERFACE = [
  '--escolar',
  '--industrial',
  '--residencial-traco',
  '--sem-classe',
] as const;

describe.each(TEMAS)('tokens de classe no tema %s', (_, tokens) => {
  const cor = (nome: string) => lerCor(tokens[nome], nome).rgb;

  it.each(CLASSES_INTERFACE)('%s tem 3:1 contra a superfície e o papel', (nome) => {
    for (const fundo of ['--superficie', '--papel'])
      expect(contraste(cor(nome), cor(fundo)), fundo).toBeGreaterThanOrEqual(CONTRASTE_GRAFICO);
  });

  it('as letras A e B da figura da Teoria passam em AA sobre a superfície', () => {
    for (const nome of ['--escolar', '--industrial'])
      expect(contraste(cor(nome), cor('--superficie')), nome).toBeGreaterThanOrEqual(
        CONTRASTE_TEXTO,
      );
  });

  it('a seleção de texto (tinta sobre --escolar-suave) passa em AA', () => {
    expect(contraste(cor('--tinta'), cor('--escolar-suave'))).toBeGreaterThanOrEqual(
      CONTRASTE_TEXTO,
    );
  });

  it('as amostras das classes se separam nas três simulações', () => {
    for (const [a, b] of pares([...CLASSES_INTERFACE, '--tinta']))
      expect(piorDistancia(cor(a), cor(b)), `${a} × ${b}`).toBeGreaterThanOrEqual(DISTANCIA_MINIMA);
    expect(piorDistancia(cor('--escolar'), cor('--residencial'))).toBeGreaterThanOrEqual(
      DISTANCIA_MINIMA,
    );
    expect(piorDistancia(cor('--industrial'), cor('--residencial'))).toBeGreaterThanOrEqual(
      DISTANCIA_MINIMA,
    );
  });
});

// ---------- as próprias fórmulas ----------

describe('fórmulas', () => {
  it('contraste da WCAG nos extremos e num caso conhecido', () => {
    expect(contraste(hex('#000000'), hex('#ffffff'))).toBeCloseTo(21, 5);
    expect(contraste(hex('#777777'), hex('#ffffff'))).toBeCloseTo(4.48, 2);
  });

  it.each([
    // três pares da tabela de teste de Sharma, Wu e Dalal (2005)
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 2.5, 0], [73, 25, -18], 27.1492],
    [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
  ] as const)('CIEDE2000 de %j e %j é %s', (a, b, esperado) => {
    expect(deltaE2000(a, b)).toBeCloseTo(esperado, 4);
  });

  it('a simulação deixa o cinza como está e apaga o vermelho na protanopia', () => {
    for (const v of VISOES) {
      const [r, g, b] = simular(hex('#808080'), v);
      expect(Math.abs(r - g) + Math.abs(g - b)).toBeLessThan(0.02);
    }
    expect(luminancia(simular(hex('#ff0000'), 'protanopia'))).toBeLessThan(
      luminancia(hex('#ff0000')),
    );
  });
});
