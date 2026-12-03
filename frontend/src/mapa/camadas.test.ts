import { describe, expect, it } from 'vitest';
import { CAMADAS_INICIAIS, estadoDoGrupo } from './camadas';

describe('camadas iniciais', () => {
  it('as residências do Overture Maps abrem desligadas; escolas e indústrias, ligadas', () => {
    expect(CAMADAS_INICIAIS.tipos).toEqual({ escola: true, industria: true, residencia: false });
    // O grupo "Locais" da legenda abre em parte ligado.
    expect(estadoDoGrupo(CAMADAS_INICIAIS.tipos)).toBe('parte');
  });
});
