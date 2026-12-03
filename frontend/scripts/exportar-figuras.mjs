// Exporta as figuras do README a partir do app rodando.
//
//   pnpm dev                                   # ou docker compose up
//   BASE=http://127.0.0.1:5173 pnpm figuras    # BASE é o endereço da interface
//
// A figura da reclassificação cadastra uma escola no Residencial Fogaça e a exclui no fim.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE ?? 'http://127.0.0.1:5173';
const SAIDA = fileURLToPath(new URL('../../docs/figuras/', import.meta.url));
const DESKTOP = { width: 1366, height: 768 };

async function abrir(navegador, caminho, { tema = 'claro', viewport = DESKTOP } = {}) {
  const pagina = await navegador.newPage({ viewport, locale: 'pt-BR', deviceScaleFactor: 1 });
  await pagina.addInitScript((t) => localStorage.setItem('tema', t), tema);
  await pagina.goto(BASE + caminho, { waitUntil: 'networkidle' });
  await pagina.waitForTimeout(1200);
  return pagina;
}

async function salvar(pagina, nome, recorte) {
  await pagina.screenshot({ path: `${SAIDA}${nome}.png`, clip: recorte });
  console.log(`docs/figuras/${nome}.png`);
  await pagina.close();
}

await mkdir(SAIDA, { recursive: true });
const navegador = await chromium.launch();

await salvar(await abrir(navegador, '/'), 'teoria', { x: 0, y: 0, width: 1366, height: 1060 });
await salvar(await abrir(navegador, '/mapa'), 'mapa-jacarei');
await salvar(await abrir(navegador, '/mapa?lat=-23.285&lng=-45.98'), 'consulta-polo');
await salvar(await abrir(navegador, '/operacoes?a=1&b=7&op=interseccao'), 'operacoes-interseccao');
await salvar(await abrir(navegador, '/mapa', { tema: 'escuro' }), 'mapa-escuro');
await salvar(
  await abrir(navegador, '/mapa?lat=-23.285&lng=-45.98', { viewport: { width: 390, height: 844 } }),
  'celular-consulta',
);

// A carta impressa: a folha A4 na tela, em PNG, e o PDF vetorial que a impressão do navegador
// gera, com a mesma vista.
const carta = await abrir(navegador, '/carta', { viewport: { width: 1180, height: 860 } });
await carta.locator('.carta-folha').screenshot({ path: `${SAIDA}carta.png` });
console.log('docs/figuras/carta.png');
await carta.emulateMedia({ media: 'print' });
await carta.pdf({ path: `${SAIDA}carta.pdf`, preferCSSPageSize: true, printBackground: true });
console.log('docs/figuras/carta.pdf');
await carta.close();

// Reclassificação: uma escola dentro do Residencial Fogaça, que passa a ser escolar.
const pagina = await abrir(navegador, '/mapa');
await pagina.getByRole('checkbox', { name: 'Locais', exact: true }).uncheck();
await pagina.getByRole('button', { name: /^Residencial Fogaça/ }).click();
await pagina.waitForTimeout(1200);
await pagina.getByRole('radio', { name: 'Novo local' }).click();
const fogaca = pagina.locator('path.area-5');
const caixa = await fogaca.boundingBox();
// Ponto interno conhecido do polígono (−23,3189; −45,9861) nos limites do way/769926686.
const x = caixa.x + ((-45.9861 + 45.9905) / 0.008) * caixa.width;
const y = caixa.y + ((-23.3168 + 23.3189) / 0.0043) * caixa.height;
await pagina.mouse.click(x, y);
await pagina.getByRole('textbox', { name: 'Nome', exact: true }).fill('Escola nova (figura)');
await pagina.getByRole('button', { name: 'Salvar local' }).click();
await pagina.getByRole('status').filter({ hasText: 'Residencial Fogaça passou' }).waitFor();
await pagina.getByRole('checkbox', { name: 'Locais', exact: true }).check();
await pagina.waitForTimeout(800);
await pagina.screenshot({ path: `${SAIDA}reclassificacao.png` });
console.log('docs/figuras/reclassificacao.png');
await pagina.getByLabel('Buscar pelo nome').fill('Escola nova (figura)');
await pagina.getByRole('button', { name: 'Excluir Escola nova (figura)' }).click();
await pagina.getByRole('dialog').getByRole('button', { name: 'Excluir local' }).click();
await pagina
  .getByRole('status')
  .filter({ hasText: 'passou de escolar para residencial' })
  .waitFor();
await pagina.close();

await navegador.close();
