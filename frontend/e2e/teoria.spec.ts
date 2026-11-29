import { expect, test } from '@playwright/test';

test('a tabela de P(T) vem da regra do backend', async ({ page }) => {
  await page.goto('/#partes');
  const tabela = page.getByRole('table');
  await expect(tabela.getByRole('row')).toHaveCount(9);
  await expect(tabela).toContainText('{escola, residência}');
});

test('o código exibido é o do backend', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Código executado no backend').first().click();
  await expect(page.getByText(/def pertence\(/)).toBeVisible();
  await expect(
    page.getByText('zoneamento/geo/conjuntos.py, linha', { exact: false }).first(),
  ).toBeVisible();
});

test('a teoria leva ao laboratório com o exemplo de subconjunto', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Comparar duas áreas' }).click();
  await expect(page).toHaveURL(/\/operacoes\?a=1&b=2&op=interseccao/);
  await expect(
    page.getByText('A = Entorno da Fatec Jacareí; B = Raio de 1 km da Fatec'),
  ).toBeVisible();
  const relacoes = page.getByRole('region', { name: 'Relações entre A e B' });
  await expect(relacoes.getByRole('listitem').nth(1)).toHaveText(/A ⊆ B\s*sim\s*e próprio: A ⊂ B/);
});
