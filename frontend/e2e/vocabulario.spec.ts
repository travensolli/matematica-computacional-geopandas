import type { Page } from '@playwright/test';
import { abrirMapa, ROTA_POLO } from './auxiliares';
import { expect, test } from './base';

/*
 * Guarda do vocabulário (item 3.1.6 do plano): a interface diz "local", e "estabelecimento" ficou
 * só nos identificadores e nas rotas, até o PRJ.17. Fora de <pre> e <code>, onde a Teoria mostra o
 * código do backend, o termo não aparece nem no texto nem nos nomes acessíveis. O teste unitário
 * src/vocabulario.test.ts procura o mesmo nos fontes, inclusive nos textos que só aparecem por um
 * instante, como o esqueleto de carregamento.
 */
const TERMO = /estabelecimento/i;

/**
 * Onde o termo ainda pode aparecer: o que é código e a legenda do painel, que ainda diz
 * "Estabelecimentos" e dá lugar à legenda sobre o mapa no item 3.4 do plano. É a mesma pendência
 * da lista PENDENTES de src/vocabulario.test.ts: quando a legenda do painel sair de lá, sai daqui.
 */
const FORA_DA_GUARDA = 'pre, code, script, style, section[aria-labelledby="titulo-legenda"]';

/**
 * O que a página diz a quem vê e a quem ouve: os nós de texto fora de código, inclusive os ocultos
 * na tela (texto só para leitor de tela, <details> fechado), os atributos que dão nome ou dica e o
 * texto dos elementos apontados por aria-labelledby e aria-describedby.
 */
function textosDaPagina(pagina: Page): Promise<string[]> {
  return pagina.evaluate((foraDaGuarda) => {
    const textos: string[] = [];
    const andar = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let no = andar.nextNode(); no; no = andar.nextNode()) {
      if (no.parentElement?.closest(foraDaGuarda)) continue;
      const texto = no.textContent?.trim();
      if (texto) textos.push(texto);
    }
    const ATRIBUTOS = ['aria-label', 'aria-description', 'placeholder', 'title', 'alt'];
    for (const elemento of document.querySelectorAll('*')) {
      if (elemento.closest(foraDaGuarda)) continue;
      for (const atributo of ATRIBUTOS) {
        const valor = elemento.getAttribute(atributo)?.trim();
        if (valor) textos.push(valor);
      }
      for (const atributo of ['aria-labelledby', 'aria-describedby']) {
        for (const id of elemento.getAttribute(atributo)?.split(/\s+/) ?? []) {
          const alvo = id ? document.getElementById(id) : null;
          const valor = alvo?.textContent?.trim();
          if (valor) textos.push(valor);
        }
      }
    }
    return textos;
  }, FORA_DA_GUARDA);
}

async function semOTermo(pagina: Page) {
  const achados = (await textosDaPagina(pagina)).filter((texto) => TERMO.test(texto));
  expect(achados, `"estabelecimento" em ${pagina.url()}`).toEqual([]);
}

test('a Teoria não diz "estabelecimento" fora do código', async ({ page }) => {
  await page.goto('/');
  // Espera o que vem do backend: os números do produto e o código dos conceitos.
  await expect(
    page.getByText(/(fica|ficam) fora de todas as áreas|em ao menos uma área/),
  ).toBeVisible();
  await page.getByText('Código executado no backend').first().click();
  await expect(page.locator('pre code').first()).toBeVisible();
  await semOTermo(page);
});

test('o mapa não diz "estabelecimento" na consulta', async ({ page }) => {
  await abrirMapa(page, ROTA_POLO);
  await expect(page.getByRole('heading', { name: 'Área escolar e industrial' })).toBeVisible();
  await expect(page.getByLabel('Buscar pelo nome')).toBeVisible();
  await semOTermo(page);
});

test('o mapa não diz "estabelecimento" nos modos de cadastro', async ({ page, isMobile }) => {
  // No celular, escolher um modo recolhe o painel para mostrar o mapa; o texto é o mesmo.
  test.skip(isMobile, 'os textos dos modos são os mesmos no computador');
  await abrirMapa(page);
  for (const modo of ['Nova área', 'Novo local']) {
    await page.getByRole('radio', { name: modo }).click();
    await expect(page.getByRole('radio', { name: modo })).toBeChecked();
    await semOTermo(page);
  }
});

test('as operações não dizem "estabelecimento"', async ({ page }) => {
  await page.goto('/operacoes?a=1&b=7&op=interseccao');
  await expect(page.getByRole('heading', { name: 'Intersecção: A ∩ B' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: /Produto cartesiano/ }).getByRole('table'),
  ).toBeVisible();
  await semOTermo(page);
});
