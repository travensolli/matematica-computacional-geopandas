import { expect, test } from './base';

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

test('a teoria leva ao laboratório numa nova aba, com o exemplo de subconjunto', async ({
  page,
}) => {
  await page.goto('/#subconjunto');
  const [aba] = await Promise.all([
    page.context().waitForEvent('page'),
    page.getByRole('link', { name: 'Comparar duas áreas (abre em nova aba)' }).click(),
  ]);
  // A Teoria fica onde estava, na aba de origem.
  await expect(page).toHaveURL(/\/#subconjunto$/);
  page = aba;
  await expect(page).toHaveURL(/\/operacoes\?a=1&b=2&op=interseccao/);
  await expect(
    page.getByText('A = Entorno da Fatec Jacareí; B = Raio de 1 km da Fatec'),
  ).toBeVisible();
  const relacoes = page.getByRole('region', { name: 'Relações entre A e B' });
  await expect(relacoes.getByRole('listitem').nth(1)).toHaveText(/A ⊆ B\s*sim\s*e próprio: A ⊂ B/);
});

test('passar o mouse numa fórmula mostra como ela se lê', async ({ page, isMobile }) => {
  await page.goto('/');
  const formula = page.locator('math').filter({ hasText: 'E(a)={e∈E|e∈a}' });
  const leitura = 'E de a é o conjunto dos elementos e de E tais que e pertence a a.';
  const dica = page.getByRole('tooltip');
  if (isMobile) {
    // No toque, tocar na fórmula mostra a leitura; tocar fora a esconde.
    await formula.tap();
  } else {
    await formula.hover();
  }
  await expect(dica).toContainText('Como se lê');
  await expect(dica).toContainText(leitura);
  await expect(dica).toBeInViewport();
  // A leitura também é a descrição acessível, para quem usa leitor de tela.
  await expect(page.locator('.dica-gatilho').filter({ has: formula })).toHaveAccessibleDescription(
    leitura,
  );
  await page.keyboard.press('Escape');
  await expect(dica).toHaveCount(0);
});

test('com o teclado, o foco numa fórmula mostra como ela se lê', async ({ page }) => {
  await page.goto('/');
  const gatilho = page.locator('.dica-gatilho').filter({ hasText: 'T(a)={tipo(e)|e∈E(a)}' });
  await gatilho.focus();
  await expect(page.getByRole('tooltip')).toContainText(
    'T de a é o conjunto dos tipos de e, para cada e que pertence a E de a.',
  );
  // O Tab leva o foco à próxima notação, "T(a)" no texto: a dica da fórmula fecha, e a da
  // notação abre no lugar.
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('tooltip').filter({ hasText: 'T de a é o conjunto dos tipos' }),
  ).toHaveCount(0);
  await expect(page.getByRole('tooltip')).toContainText('T de a: os tipos dos locais da área a.');
});
