/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/* Todo o código de estilo e de componentes, menos os testes e o próprio tokens.css. Lido do
   disco: com `css: false` no Vitest, um import ?raw de CSS chega vazio. O Vitest roda na pasta
   frontend. */
const RAIZ = join(process.cwd(), 'src');
const fontes = Object.fromEntries(
  readdirSync(RAIZ, { recursive: true, encoding: 'utf8' })
    .map((arquivo) => arquivo.replaceAll('\\', '/'))
    .filter((arquivo) => /\.(ts|tsx|css)$/.test(arquivo))
    .filter((arquivo) => !/\.test\.tsx?$/.test(arquivo) && arquivo !== 'estilos/tokens.css')
    .map((arquivo) => [arquivo, readFileSync(join(RAIZ, arquivo), 'utf8')]),
);

function soltos(padrao: RegExp) {
  return Object.entries(fontes).flatMap(([arquivo, texto]) =>
    [...texto.matchAll(padrao)].map((achado) => `${arquivo}: ${achado[0]}`),
  );
}

describe('camadas e durações vêm dos tokens', () => {
  it('a varredura inclui os componentes e o CSS global', () => {
    expect(Object.keys(fontes)).toEqual(
      expect.arrayContaining(['estilos/global.css', 'layout/PainelComMapa.tsx']),
    );
    expect(fontes['estilos/global.css']).toContain('.painel-com-mapa');
  });

  it('não há z-index com número solto', () => {
    expect(soltos(/(?<![\w-])z-\[?\d+|z-index:\s*\d/g)).toEqual([]);
  });

  it('não há duração de transição ou animação com número solto', () => {
    expect(soltos(/duration-\d+|(?<![\d.])\d+m?s(?= var| both| ease|;)/g)).toEqual([]);
  });
});
