import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const PORTA_API = 5399;
const PORTA_WEB = 5398;
const BASE = `http://127.0.0.1:${PORTA_WEB}`;
/* O Flask roda no ambiente do backend, pelo uv; FLASK troca o comando, se preciso. */
const FLASK = process.env.FLASK ?? 'uv run flask';
/* Os workers carregam esta configuração de novo e herdam o ambiente: pela variável, todos usam o
   mesmo diretório temporário. */
const DADOS = (process.env.ZONEAMENTO_DADOS_E2E ??= mkdtempSync(join(tmpdir(), 'zoneamento-e2e-')));

/* Sobe o backend e a interface de verdade, com a semente de Jacareí num diretório temporário
   novo a cada execução: os testes conferem o que a demonstração vai mostrar. */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['html', { open: 'never' }], ['list']] : [['list']],
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: BASE,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'pt-BR',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } },
    },
    /* No celular, tudo o que não grava no cadastro: os dois projetos dividem o mesmo backend, e
       gravar duas vezes a mesma coisa faria um tropeçar no outro. */
    {
      name: 'celular',
      use: { ...devices['Pixel 5'], viewport: { width: 390, height: 844 } },
      grepInvert: /@altera-cadastro/,
    },
  ],
  webServer: [
    {
      command: `${FLASK} --app zoneamento run --port ${PORTA_API}`,
      cwd: '../backend',
      env: { ZONEAMENTO_DADOS: DADOS },
      url: `http://127.0.0.1:${PORTA_API}/api/saude`,
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'ignore',
    },
    {
      command: `pnpm exec vite --host 127.0.0.1 --port ${PORTA_WEB} --strictPort`,
      env: { VITE_PROXY_API: `http://127.0.0.1:${PORTA_API}` },
      url: BASE,
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'ignore',
    },
  ],
});
