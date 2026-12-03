import type { Locator, Page } from '@playwright/test';
import { expect, test } from './base';
import { abrirMapa, esperarParado, ROTA_POLO } from './auxiliares';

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

const TAMANHOS = [
  { tela: 'celular pequeno', width: 320, height: 568, forma: 'folha' },
  { tela: 'celular deitado', width: 844, height: 390, forma: 'lado' },
  { tela: 'tablet em pé', width: 768, height: 1024, forma: 'lado' },
  { tela: 'zoom de 400%', width: 320, height: 256, forma: 'pilha' },
] as const;

for (const rota of ['/mapa', '/operacoes']) {
  for (const { tela, width, height, forma } of TAMANHOS) {
    test(`em ${rota}, ${tela} (${width} × ${height}) fica na forma ${forma}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(rota);
      await expect(page.locator('.painel-com-mapa')).toHaveAttribute('data-forma', forma);
      const mapa = page.locator('.leaflet-container');
      const titulo = page.getByRole('heading', { level: 1 });
      await expect(titulo).toBeInViewport();
      if (forma === 'pilha') {
        // A página rola na mesma ordem do DOM: o painel vem antes do mapa.
        const painel = (await page.locator('.pcm-painel').boundingBox())!;
        expect(painel.y + painel.height).toBeLessThanOrEqual((await mapa.boundingBox())!.y + 1);
      } else {
        // Mapa e título na tela ao abrir, e a página sem rolagem: cada região rola por dentro.
        await expect(mapa).toBeInViewport({ ratio: 1 });
        const sobra = await page.evaluate(
          () => document.documentElement.scrollHeight - window.innerHeight,
        );
        expect(sobra).toBe(0);
      }
    });
  }
}

test.describe('a folha, no celular em pé', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a área escolhida na lista, com o painel em tela cheia, aparece no mapa', async ({
    page,
  }) => {
    await abrirMapa(page);
    const telaCheia = page.getByRole('button', { name: 'Painel em tela cheia' });
    await telaCheia.click();
    await expect(page.locator('.leaflet-container')).toBeHidden();

    await page.getByRole('button', { name: /^Viveiro Municipal/ }).click();
    await expect(telaCheia).toHaveAttribute('aria-pressed', 'false');
    const destacada = page.locator('.leaflet-overlay-pane path[stroke-width="4"]');
    await expect(destacada).toHaveCount(1);
    await esperarParado(destacada);
    const mapa = (await page.locator('.leaflet-container').boundingBox())!;
    const area = (await destacada.boundingBox())!;
    expect(area.x).toBeGreaterThanOrEqual(mapa.x);
    expect(area.y).toBeGreaterThanOrEqual(mapa.y);
    expect(area.x + area.width).toBeLessThanOrEqual(mapa.x + mapa.width);
    expect(area.y + area.height).toBeLessThanOrEqual(mapa.y + mapa.height);
  });

  test('recolhida, a folha mostra o resultado da consulta na barra', async ({ page }) => {
    await page.goto(ROTA_POLO);
    const barra = page.getByRole('button', { name: /^Painel do mapa/ });
    await expect(page.getByRole('heading', { name: /industrial/ })).toBeVisible();
    await barra.click();
    await expect(barra).toHaveAttribute('aria-expanded', 'false');
    await expect(barra).toHaveAccessibleName(/^Painel do mapa .*escolar e industrial/i);
    await expect(page.getByRole('heading', { level: 1 })).toBeHidden();
  });

  test('a barra arrasta a folha entre as paradas', async ({ page }) => {
    await abrirMapa(page);
    const barra = page.getByRole('button', { name: /^Painel do mapa/ });
    const telaCheia = page.getByRole('button', { name: 'Painel em tela cheia' });
    const arrastarAte = async (y: number) => {
      const caixa = (await barra.boundingBox())!;
      await page.mouse.move(caixa.x + 30, caixa.y + caixa.height / 2);
      await page.mouse.down();
      await page.mouse.move(caixa.x + 30, y, { steps: 8 });
      await page.mouse.up();
    };

    await arrastarAte(830);
    await expect(barra).toHaveAttribute('aria-expanded', 'false');
    await arrastarAte(70);
    await expect(telaCheia).toHaveAttribute('aria-pressed', 'true');
    await arrastarAte(450);
    await expect(telaCheia).toHaveAttribute('aria-pressed', 'false');
    await expect(barra).toHaveAttribute('aria-expanded', 'true');
    // O mapa voltou ao tamanho da metade: os blocos cobrem até a borda de baixo dele.
    const mapa = (await page.locator('.leaflet-container').boundingBox())!;
    await expect.poll(() => blocoCobre(page, mapa.x + 10, mapa.y + mapa.height - 5)).toBe(true);
  });

  test('no toque, um campo de texto em foco leva o painel à tela cheia', async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'Só no toque: com mouse, o teclado virtual não cobre a folha.');
    await abrirMapa(page);
    await page.getByLabel('Buscar pelo nome').tap();
    await expect(page.getByRole('button', { name: 'Painel em tela cheia' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

test('os atalhos levam do painel ao mapa e de volta, sem mexer no histórico', async ({ page }) => {
  await abrirMapa(page);
  const endereco = page.url();
  await page.getByRole('link', { name: 'Ir para o mapa' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.leaflet-container')).toBeFocused();
  await page.getByRole('link', { name: 'Voltar ao painel' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('complementary', { name: 'Painel do mapa' })).toBeFocused();
  expect(page.url()).toBe(endereco);
});

test('a 320 px, nenhum segmento corta o rótulo, e as operações dizem o nome', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const semCorte = (grupo: Locator) =>
    grupo.evaluate((el) =>
      [...el.querySelectorAll('[role="radio"], [role="radio"] *')].every(
        (filho) => filho.scrollWidth <= filho.clientWidth + 1,
      ),
    );

  await abrirMapa(page);
  expect(await semCorte(page.getByRole('radiogroup', { name: 'O que fazer no mapa' }))).toBe(true);

  await page.goto('/operacoes');
  const operacao = page.getByRole('radiogroup', { name: 'Operação' });
  expect(await semCorte(operacao)).toBe(true);
  for (const nome of ['União', 'Intersecção', 'Diferença simétrica']) {
    await expect(operacao.getByRole('radio', { name: nome, exact: true })).toContainText(nome);
  }
});

test.describe('com cores forçadas, como no alto contraste do Windows', () => {
  test.use({ forcedColors: 'active' });

  test('o segmento escolhido e a tela atual continuam marcados', async ({ page }) => {
    await abrirMapa(page);
    const fundo = (alvo: Locator, pseudo?: string) =>
      alvo.evaluate((el, p) => getComputedStyle(el, p).backgroundColor, pseudo ?? null);
    const grupo = page.getByRole('radiogroup', { name: 'O que fazer no mapa' });
    expect(await fundo(grupo.getByRole('radio', { name: 'Consultar' }))).not.toBe(
      await fundo(grupo),
    );
    const atual = page.getByRole('navigation', { name: 'Principal' }).getByRole('link', {
      name: 'Mapa',
    });
    expect(await fundo(atual, '::after')).not.toBe(await fundo(page.getByRole('banner')));
  });
});

test('o título da Teoria cresce aos poucos com a largura, sem salto', async ({ page }) => {
  const tamanho = async (largura: number) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto('/');
    return page
      .getByRole('heading', { level: 1 })
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  };
  const estreito = await tamanho(320);
  const medio = await tamanho(520);
  const largo = await tamanho(1366);
  expect(medio).toBeGreaterThan(estreito);
  expect(largo).toBeGreaterThan(medio);
});

test('botões e segmentos respondem ao toque enquanto pressionados', async ({ page }) => {
  await abrirMapa(page);
  /* Solta o botão do mouse longe do controle: sem clique, nada muda na tela entre uma medida e
     outra. */
  const soltarLonge = async () => {
    const cabecalho = (await page.getByRole('banner').boundingBox())!;
    await page.mouse.move(cabecalho.x + cabecalho.width / 2, cabecalho.y + 4);
    await page.mouse.up();
  };

  await page.getByText('Consultar por coordenadas').click();
  const botao = page.getByRole('button', { name: 'Usar o centro do mapa' });
  await botao.hover();
  await page.mouse.down();
  await expect.poll(() => botao.evaluate((el) => getComputedStyle(el).scale)).not.toBe('none');
  await soltarLonge();

  // No toque não há hover: o que muda ao pressionar é o que o dedo vê.
  const segmento = page.getByRole('radio', { name: 'Nova área' });
  const fundo = () => segmento.evaluate((el) => getComputedStyle(el).backgroundColor);
  await segmento.hover();
  const soPorCima = await fundo();
  await page.mouse.down();
  // A cor muda com transição: espera ela sair do valor de antes.
  await expect.poll(fundo).not.toBe(soPorCima);
  await soltarLonge();
  await expect(segmento).toHaveAttribute('aria-checked', 'false');
});
