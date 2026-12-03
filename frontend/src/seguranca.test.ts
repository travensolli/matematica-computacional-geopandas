import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import indexHtml from '../index.html?raw';
import nginxConf from '../nginx.conf?raw';
import './api/esquemas';
import { FUNDOS } from './mapa/fundos';

/*
 * Guarda da política de segurança de conteúdo (CSP) do nginx de produção. A CSP é escrita à mão
 * em nginx.conf e quebra em silêncio: um script de tema editado no index.html, ou um mapa base
 * novo, só falham no navegador, com a página sem tema ou o mapa sem fundo.
 */

function diretivas(): Map<string, string[]> {
  const csp = /add_header Content-Security-Policy "([^"]+)"/.exec(nginxConf)?.[1];
  if (!csp) throw new Error('nginx.conf sem Content-Security-Policy');
  return new Map(
    csp
      .split(';')
      .map((parte) => parte.trim().split(/\s+/))
      .filter((partes) => partes[0])
      .map(([nome, ...valores]) => [nome!, valores]),
  );
}

async function sha256(texto: string): Promise<string> {
  const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return btoa(String.fromCharCode(...new Uint8Array(resumo)));
}

describe('CSP do nginx', () => {
  it('autoriza pelo hash cada script embutido no index.html', async () => {
    const embutidos = [...indexHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!);
    expect(embutidos.length).toBeGreaterThan(0);
    const scriptSrc = diretivas().get('script-src') ?? [];
    for (const script of embutidos) {
      expect(scriptSrc).toContain(`'sha256-${await sha256(script)}'`);
    }
    expect(scriptSrc).not.toContain("'unsafe-inline'");
  });

  it('não precisa de eval: o zod valida sem compilar funções', () => {
    expect(diretivas().get('script-src')).not.toContain("'unsafe-eval'");
    expect(z.config().jitless).toBe(true);
  });

  it('libera as imagens dos servidores de blocos de cada mapa base', () => {
    const imgSrc = diretivas().get('img-src') ?? [];
    for (const fundo of FUNDOS) {
      expect(imgSrc).toContain(new URL(fundo.url.replace(/\{\w\}/g, '0')).origin);
    }
  });

  it('não deixa elementos <style> nem objetos embutidos', () => {
    const csp = diretivas();
    expect(csp.get('style-src-elem')).toEqual(["'self'"]);
    expect(csp.get('object-src')).toEqual(["'none'"]);
    expect(csp.get('frame-ancestors')).toEqual(["'none'"]);
  });

  it('manda o Referer de origem, que a política do OpenStreetMap exige', () => {
    expect(nginxConf).toMatch(/add_header Referrer-Policy "strict-origin-when-cross-origin"/);
  });

  it('declara os cabeçalhos só no server, porque add_header num location descarta os de cima', () => {
    const primeiroLocation = nginxConf.search(/^\s*location\b/m);
    expect(nginxConf.slice(primeiroLocation)).not.toMatch(/^\s*add_header\b/m);
  });
});
