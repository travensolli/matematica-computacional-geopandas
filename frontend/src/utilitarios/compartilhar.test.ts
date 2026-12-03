import { afterEach, describe, expect, it, vi } from 'vitest';
import { compartilharLink } from './compartilhar';

const URL_DA_CONSULTA = 'http://localhost/mapa?lat=-23.3&lng=-45.96';

function simularToque(toque: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (consulta: string) =>
      ({ media: consulta, matches: toque && consulta === '(pointer: coarse)' }) as MediaQueryList,
  );
}

function simularAreaDeTransferencia(escrever: (texto: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn(escrever) },
  });
}

function simularFolha(compartilhar: ((dados: ShareData) => Promise<void>) | undefined) {
  Object.defineProperty(navigator, 'share', {
    configurable: true,
    value: compartilhar ? vi.fn(compartilhar) : undefined,
  });
}

describe('compartilharLink', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    simularFolha(undefined);
  });

  it('no computador, copia o link', async () => {
    simularToque(false);
    simularFolha(() => Promise.resolve());
    simularAreaDeTransferencia(() => Promise.resolve());
    expect(await compartilharLink('Consulta', URL_DA_CONSULTA)).toBe('copiado');
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(URL_DA_CONSULTA);
    expect(navigator.share).not.toHaveBeenCalled();
  });

  it('no celular, abre a folha de compartilhar do sistema', async () => {
    simularToque(true);
    simularFolha(() => Promise.resolve());
    simularAreaDeTransferencia(() => Promise.resolve());
    expect(await compartilharLink('Consulta', URL_DA_CONSULTA)).toBe('compartilhado');
    expect(navigator.share).toHaveBeenCalledWith({ title: 'Consulta', url: URL_DA_CONSULTA });
    expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
  });

  it('fechar a folha não é falha nem copia', async () => {
    simularToque(true);
    simularFolha(() => Promise.reject(new DOMException('fechou', 'AbortError')));
    simularAreaDeTransferencia(() => Promise.resolve());
    expect(await compartilharLink('Consulta', URL_DA_CONSULTA)).toBe('cancelado');
    expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
  });

  it('no celular sem Web Share, copia', async () => {
    simularToque(true);
    simularAreaDeTransferencia(() => Promise.resolve());
    expect(await compartilharLink('Consulta', URL_DA_CONSULTA)).toBe('copiado');
  });

  it('diz quando a cópia foi recusada', async () => {
    simularToque(false);
    simularAreaDeTransferencia(() => Promise.reject(new DOMException('não', 'NotAllowedError')));
    expect(await compartilharLink('Consulta', URL_DA_CONSULTA)).toBe('falhou');
  });
});
