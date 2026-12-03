import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './base';
import { ROTA_POLO } from './auxiliares';

const ROTAS = ['/', '/mapa', ROTA_POLO, '/operacoes?a=3&b=4&op=uniao', '/carta'];

for (const rota of ROTAS) {
  test(`sem violações sérias de acessibilidade em ${rota}`, async ({ page }) => {
    await page.goto(rota);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    const resultado = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    const graves = resultado.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    );
    expect(
      graves.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
    ).toEqual([]);
  });
}
