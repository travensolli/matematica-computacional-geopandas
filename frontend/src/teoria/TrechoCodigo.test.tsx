import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TrechoCodigo } from './TrechoCodigo';

describe('TrechoCodigo sem o servidor', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('no site publicado, diz o que fazer sem falar de backend', () => {
    vi.stubEnv('DEV', false);
    render(<TrechoCodigo nomes={['classificar']} carregando={false} erro />);
    expect(
      screen.getByText(
        'O código é lido do servidor, que não respondeu agora. Recarregue a página para tentar de novo.',
      ),
    ).toBeInTheDocument();
  });

  it('em desenvolvimento, lembra de rodar o backend', () => {
    render(<TrechoCodigo nomes={['classificar']} carregando={false} erro />);
    expect(screen.getByText(/Rode o backend para ver os trechos\.$/)).toBeInTheDocument();
  });
});
