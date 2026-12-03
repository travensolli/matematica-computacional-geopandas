import { describe, expect, it } from 'vitest';
import { enderecoDaCarta, escreverLimites, lerLimites, textoSemHtml } from './parametros';

describe('limites da carta na URL', () => {
  it('lê oeste, sul, leste e norte', () => {
    expect(lerLimites('-46.02,-23.34,-45.9,-23.25')).toEqual([-46.02, -23.34, -45.9, -23.25]);
  });

  it.each([
    null,
    '',
    '-46,-23,-45',
    '-46,-23,-45,-23,1',
    '-46,,-45,-22',
    'a,b,c,d',
    '-45,-23,-46,-22', // oeste depois do leste
    '-46,-22,-45,-23', // sul acima do norte
    '-46,-91,-45,-22',
    '-181,-23,-45,-22',
  ])('recusa %j', (texto) => {
    expect(lerLimites(texto)).toBeNull();
  });

  it('escreve com cinco casas e volta igual', () => {
    const texto = escreverLimites([-46.0212345, -23.3412345, -45.9, -23.25]);
    expect(texto).toBe('-46.02123,-23.34123,-45.9,-23.25');
    expect(lerLimites(texto)).toEqual([-46.02123, -23.34123, -45.9, -23.25]);
  });

  it('monta o endereço com a vista e a impressão', () => {
    expect(enderecoDaCarta()).toBe('/carta');
    expect(enderecoDaCarta([-46, -23.5, -45.5, -23], { imprimir: true })).toBe(
      '/carta?limites=-46%2C-23.5%2C-45.5%2C-23&imprimir=1',
    );
  });
});

describe('notas da carta', () => {
  it('tira o HTML da atribuição do mapa base', () => {
    expect(
      textoSemHtml(
        'Carta &copy; colaboradores do <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      ),
    ).toBe('Carta © colaboradores do OpenStreetMap');
  });
});
