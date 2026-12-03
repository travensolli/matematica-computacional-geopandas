import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  avisoDaLocalizacao,
  ErroDeLocalizacao,
  falhaDoCodigo,
  localizar,
  MENSAGEM_DA_FALHA,
} from './localizacao';

function simularGeolocalizacao(getCurrentPosition: Geolocation['getCurrentPosition']) {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: vi.fn(getCurrentPosition) },
  });
}

describe('localizar (5.4)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('devolve a posição e a precisão do aparelho', async () => {
    simularGeolocalizacao((sucesso) =>
      sucesso({
        coords: { latitude: -23.3, longitude: -45.96, accuracy: 25 },
      } as GeolocationPosition),
    );
    await expect(localizar()).resolves.toEqual({ lat: -23.3, lng: -45.96, precisao: 25 });
  });

  it('a permissão negada vira uma frase que diz como liberar', async () => {
    simularGeolocalizacao((_sucesso, falha) =>
      falha?.({ code: 1, message: 'User denied' } as GeolocationPositionError),
    );
    const erro = await localizar().catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroDeLocalizacao);
    expect((erro as ErroDeLocalizacao).falha).toBe('negada');
    expect((erro as Error).message).toMatch(/permita a localização deste site/);
  });

  it('num endereço inseguro, nem pergunta ao navegador', async () => {
    Object.defineProperty(window, 'isSecureContext', { configurable: true, value: false });
    simularGeolocalizacao(() => {});
    await expect(localizar()).rejects.toThrow(MENSAGEM_DA_FALHA.inseguro);
    expect(navigator.geolocation.getCurrentPosition).not.toHaveBeenCalled();
    Reflect.deleteProperty(window, 'isSecureContext');
  });

  it('traduz os códigos de falha da Geolocation API', () => {
    expect(falhaDoCodigo(1)).toBe('negada');
    expect(falhaDoCodigo(2)).toBe('indisponivel');
    expect(falhaDoCodigo(3)).toBe('demorou');
  });

  it('o aviso diz a precisão e quando a pessoa está fora de Jacareí', () => {
    const aqui = { lat: -23.3, lng: -45.96, precisao: 1234 };
    expect(avisoDaLocalizacao(aqui, true)).toBe('O mapa foi até você, com precisão de 1,23 km.');
    expect(avisoDaLocalizacao(aqui, false)).toMatch(/Você está fora de Jacareí/);
  });
});
