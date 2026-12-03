import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

describe('TrechoCodigo com o código', () => {
  const trecho = (codigo: string) => ({ nome: 'f', arquivo: 'zoneamento/x.py', linha: 1, codigo });
  const NOTA = /^No código, o tipo de local ainda se chama/;

  it('explica o nome antigo sob o trecho que o usa', async () => {
    render(
      <TrechoCodigo
        nomes={['f']}
        trechos={[trecho('t = frozenset(TipoEstabelecimento(x) for x in tipos)\n')]}
        carregando={false}
        erro={false}
      />,
    );
    await userEvent.click(screen.getByText('Código executado no backend'));
    const nota = screen.getByText(NOTA);
    expect(nota).toHaveTextContent(
      'No código, o tipo de local ainda se chama TipoEstabelecimento, porque os locais tinham ' +
        'outro nome no começo do projeto.',
    );
    // O nome antigo fica em código, fora da prosa.
    expect(nota.querySelector('code')).toHaveTextContent('TipoEstabelecimento');
  });

  it('não põe a nota onde o nome não aparece', async () => {
    render(
      <TrechoCodigo
        nomes={['f']}
        trechos={[trecho('def f():\n    return 1\n')]}
        carregando={false}
        erro={false}
      />,
    );
    await userEvent.click(screen.getByText('Código executado no backend'));
    expect(screen.queryByText(NOTA)).not.toBeInTheDocument();
  });
});
