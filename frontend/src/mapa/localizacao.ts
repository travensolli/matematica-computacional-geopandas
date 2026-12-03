import { formatarComprimento } from '../utilitarios/formatar';

/*
 * "Onde estou": a posição do aparelho pela Geolocation API do navegador, sem serviço externo. O
 * navegador pede a permissão; a recusa e as outras falhas viram uma frase que diz o que fazer.
 */

export type FalhaLocalizacao = 'negada' | 'indisponivel' | 'demorou' | 'sem-suporte' | 'inseguro';

export const MENSAGEM_DA_FALHA: Record<FalhaLocalizacao, string> = {
  negada:
    'A localização não foi liberada. Para usar “Onde estou”, permita a localização deste site nas configurações do navegador.',
  indisponivel:
    'Não foi possível descobrir onde você está. Confira se a localização do aparelho está ligada.',
  demorou: 'A localização demorou demais para chegar. Tente de novo.',
  'sem-suporte': 'Este navegador não informa a localização.',
  inseguro:
    'O navegador só informa a localização em endereços seguros (https ou localhost). Abra o sistema por um deles.',
};

/** O código do GeolocationPositionError: 1 recusada, 2 indisponível, 3 tempo esgotado. */
export function falhaDoCodigo(codigo: number): FalhaLocalizacao {
  if (codigo === 1) return 'negada';
  if (codigo === 3) return 'demorou';
  return 'indisponivel';
}

export interface Localizacao {
  lat: number;
  lng: number;
  /** Raio do círculo de 68 % de confiança, em metros. */
  precisao: number;
}

/** Até 15 s de espera; uma posição de até 1 min atrás serve. */
const OPCOES: PositionOptions = { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 };

export class ErroDeLocalizacao extends Error {
  constructor(readonly falha: FalhaLocalizacao) {
    super(MENSAGEM_DA_FALHA[falha]);
    this.name = 'ErroDeLocalizacao';
  }
}

export function localizar(): Promise<Localizacao> {
  return new Promise((resolver, rejeitar) => {
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      rejeitar(new ErroDeLocalizacao('inseguro'));
      return;
    }
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      rejeitar(new ErroDeLocalizacao('sem-suporte'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolver({ lat: coords.latitude, lng: coords.longitude, precisao: coords.accuracy }),
      (erro) => rejeitar(new ErroDeLocalizacao(falhaDoCodigo(erro.code))),
      OPCOES,
    );
  });
}

/** O aviso depois de achar a posição; fora do município, diz que as áreas ficam em Jacareí. */
export function avisoDaLocalizacao(localizacao: Localizacao, dentroDoMunicipio: boolean): string {
  const precisao = `com precisão de ${formatarComprimento(localizacao.precisao)}`;
  return dentroDoMunicipio
    ? `O mapa foi até você, ${precisao}.`
    : `O mapa foi até você, ${precisao}. Você está fora de Jacareí, onde ficam as áreas.`;
}
