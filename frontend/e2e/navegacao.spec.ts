import { expect, test } from '@playwright/test';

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
