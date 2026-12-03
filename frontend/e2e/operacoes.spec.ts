import { expect, test } from '@playwright/test';

test('o Parque da Cidade está contido no entorno da Fatec', async ({ page }) => {
  await page.goto('/operacoes?a=1&b=7&op=interseccao');
  await expect(page.getByRole('heading', { name: 'Intersecção: A ∩ B' })).toBeVisible();
  await expect(page.getByText('A = Entorno da Fatec Jacareí; B = Parque da Cidade')).toBeVisible();
  await expect(page.getByText('0,036 km²', { exact: true })).toBeVisible();
  const relacoes = page.getByRole('region', { name: 'Relações entre A e B' });
  await expect(relacoes.getByRole('listitem').nth(2)).toHaveText(/B ⊆ A\s*sim\s*e próprio: B ⊂ A/);
});

test('o resultado é anunciado ao leitor de tela', async ({ page }) => {
  await page.goto('/operacoes?a=1&b=7&op=interseccao');
  await expect(
    page.getByRole('status').filter({ hasText: 'Intersecção: 0,036 km², 0 locais dentro.' }),
  ).toHaveCount(1);
  await page.getByRole('radio', { name: 'União' }).click();
  await expect(page.getByRole('status').filter({ hasText: /^União: / })).toHaveCount(1);
});

test('trocar a operação e as áreas atualiza o endereço', async ({ page }) => {
  await page.goto('/operacoes?a=1&b=7&op=interseccao');
  await page.getByRole('radio', { name: 'União' }).click();
  await expect(page).toHaveURL(/op=uniao/);
  await expect(page.getByRole('heading', { name: 'União: A ∪ B' })).toBeVisible();
  await page.getByRole('button', { name: 'Trocar A e B' }).click();
  await expect(page).toHaveURL(/a=7&b=1/);
  await expect(page.getByText('A = Parque da Cidade; B = Entorno da Fatec Jacareí')).toBeVisible();
});

test('o produto cartesiano conta os pares', async ({ page }) => {
  await page.goto('/operacoes#produto');
  const produto = page.getByRole('region', { name: /Produto cartesiano/ });
  await expect(produto.getByText(/pares \(estabelecimento, área\)/)).toBeVisible();
  await expect(produto.getByRole('table')).toBeVisible();
});
