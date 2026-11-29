import { defineConfig, devices } from '@playwright/test';

const PORTA_API = 5399;
const PORTA_WEB = 5398;
const BASE = `http://127.0.0.1:${PORTA_WEB}`;
/* No CI o Flask vem do Python do sistema; na máquina, do venv do backend. */
const FLASK = process.env.FLASK ?? '.venv/bin/flask';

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
    {
      name: 'celular',
      use: { ...devices['Pixel 5'], viewport: { width: 390, height: 844 } },
      testMatch: /(acessibilidade|navegacao|consulta)\.spec\.ts/,
    },
  ],
  webServer: [
    {
      command: `sh -c 'ZONEAMENTO_DADOS=$(mktemp -d) ${FLASK} --app zoneamento run --port ${PORTA_API}'`,
      cwd: '../backend',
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
