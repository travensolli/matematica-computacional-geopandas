import { test as base, expect } from '@playwright/test';

/* Bloco de 1 px, ampliado pelo Leaflet ao tamanho do bloco. */
const BLOCO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

const ehLocal = (url: URL) => url.hostname === '127.0.0.1' || url.hostname === 'localhost';

/**
 * Os testes não saem da máquina: toda imagem de fora (os blocos do mapa base) recebe um bloco
 * simulado, e qualquer outro pedido externo é recusado. A política de uso dos servidores de blocos
 * proíbe robôs que forçam a renderização, e o resultado deixa de depender da internet.
 * `blocos` guarda os endereços pedidos, para conferir de onde viria o mapa base.
 */
export const test = base.extend<{ blocos: string[] }>({
  blocos: [
    async ({ context }, use) => {
      const pedidos: string[] = [];
      await context.route(
        (url) => !ehLocal(url),
        (rota) => {
          const pedido = rota.request();
          if (pedido.resourceType() !== 'image') return rota.abort();
          pedidos.push(pedido.url());
          return rota.fulfill({ status: 200, contentType: 'image/png', body: BLOCO });
        },
      );
      await use(pedidos);
    },
    { auto: true },
  ],
});

export { expect };

/** Etiqueta dos testes que gravam no cadastro: o projeto celular não os roda. */
export const ALTERA_CADASTRO = { tag: '@altera-cadastro' };
