import type { Page } from '@playwright/test';
import { expect, test } from './base';
import { abrirMapa } from './auxiliares';

/* O layout das telas com mapa: o que muda de tamanho, o que fica na tela e em que ordem. */

/** Algum bloco do mapa base já carregado cobre o ponto (em pixels da janela)? */
const blocoCobre = (pagina: Page, x: number, y: number) =>
  pagina.locator('.leaflet-tile-loaded').evaluateAll(
    (blocos, [px, py]) =>
      blocos.some((bloco) => {
        const r = bloco.getBoundingClientRect();
        return px! >= r.left && px! < r.right && py! >= r.top && py! < r.bottom;
      }),
    [x, y],
  );

for (const rota of ['/mapa', '/operacoes']) {
  test(`em ${rota}, o mapa acompanha o contêiner que cresce sem a janela mudar`, async ({
    page,
  }) => {
    if (rota === '/mapa') await abrirMapa(page);
    else await page.goto(rota);
    await expect(page.locator('.leaflet-tile-loaded').first()).toBeAttached();

    // O contêiner passa a ocupar a janela inteira; a janela continua do mesmo tamanho.
    await page.locator('.leaflet-container').evaluate((mapa) => {
      Object.assign(mapa.style, { position: 'fixed', inset: '0', zIndex: '5000' });
    });
    const { width, height } = page.viewportSize()!;
    await expect.poll(() => blocoCobre(page, width - 10, height - 10)).toBe(true);
  });
}
