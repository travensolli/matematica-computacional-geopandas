import { expect, test } from './base';

test('a navegação principal leva às três telas', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Teoria – Conjuntos no mapa');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Cada área do mapa é um conjunto.',
  );

  const navegacao = page.getByRole('navigation', { name: 'Principal' });
  await navegacao.getByRole('link', { name: 'Mapa' }).click();
  await expect(page).toHaveTitle('Mapa – Conjuntos no mapa');
  await expect(page.getByRole('heading', { level: 1, name: 'Mapa de Jacareí' })).toBeVisible();

  await navegacao.getByRole('link', { name: 'Operações' }).click();
  await expect(page).toHaveTitle('Operações – Conjuntos no mapa');
  await expect(navegacao.getByRole('link', { name: 'Operações' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

test('o primeiro Tab leva ao atalho para o conteúdo', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const atalho = page.getByRole('link', { name: 'Ir para o conteúdo' });
  await expect(atalho).toBeFocused();
  await expect(atalho).toBeVisible();
});

test('um endereço que não existe tem uma página própria', async ({ page }) => {
  await page.goto('/nao-existe');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Este endereço não pertence ao conjunto de páginas.',
  );
  await page.getByRole('link', { name: 'Ir para a Teoria' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('a barra do navegador acompanha o tema, também ao recarregar', async ({ page }) => {
  await page.goto('/');
  const cor = page.locator('meta[name="theme-color"]');
  await expect(cor).toHaveAttribute('content', '#ffffff');
  await page.getByRole('button', { name: 'Tema: automático' }).click();
  await page.getByRole('radio', { name: 'Escuro' }).check();
  await expect(cor).toHaveAttribute('content', '#16222e');
  await page.reload();
  await expect(cor).toHaveAttribute('content', '#16222e');
});

test('a página vai até a borda do aparelho', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    'content',
    /viewport-fit=cover/,
  );
});

test('a 320 px, o cabeçalho cabe na tela, sem rolagem para o lado', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  for (const rota of ['/', '/mapa', '/operacoes']) {
    await page.goto(rota);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sobra, rota).toBe(0);
    const navegacao = page.getByRole('navigation', { name: 'Principal' });
    for (const nome of ['Teoria', 'Mapa', 'Operações']) {
      await expect(navegacao.getByRole('link', { name: nome })).toBeInViewport({ ratio: 1 });
    }
    await expect(page.getByRole('button', { name: /^Tema:/ })).toBeInViewport({ ratio: 1 });
  }
});
