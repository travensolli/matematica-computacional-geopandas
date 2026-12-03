import { afterEach, describe, expect, it } from 'vitest';
import html from '../../index.html?raw';
import { aplicarTema, COR_DO_NAVEGADOR } from './tema';

describe('cor da barra do navegador', () => {
  afterEach(() => {
    document.head.innerHTML = '';
    document.documentElement.classList.remove('tema-escuro');
    localStorage.clear();
  });

  it('acompanha o tema aplicado', () => {
    document.head.innerHTML = '<meta name="theme-color" content="#ffffff" />';
    const meta = document.querySelector('meta[name="theme-color"]')!;
    aplicarTema('escuro');
    expect(meta).toHaveAttribute('content', COR_DO_NAVEGADOR.escuro);
    aplicarTema('claro');
    expect(meta).toHaveAttribute('content', COR_DO_NAVEGADOR.claro);
  });

  it('usa as mesmas cores do script de index.html, que pinta antes do React', () => {
    expect(html).toContain(`<meta name="theme-color" content="${COR_DO_NAVEGADOR.claro}" />`);
    expect(html).toContain(`setAttribute('content', '${COR_DO_NAVEGADOR.escuro}')`);
  });
});
