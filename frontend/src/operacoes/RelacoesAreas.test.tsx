import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ErroApi } from '../api/cliente';
import { RelacoesAreas } from './RelacoesAreas';

describe('RelacoesAreas', () => {
  it('troca o esqueleto pelo erro quando a comparação falha', async () => {
    const aoTentarDeNovo = vi.fn();
    render(
      <RelacoesAreas
        carregando={false}
        erro={new ErroApi('Erro interno no servidor. Tente de novo em instantes.', 500)}
        aoTentarDeNovo={aoTentarDeNovo}
      />,
    );
    expect(screen.queryByRole('status', { name: 'Comparando as áreas' })).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Erro interno no servidor.');
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(aoTentarDeNovo).toHaveBeenCalledOnce();
  });

  it('mostra o esqueleto enquanto compara', () => {
    render(<RelacoesAreas carregando erro={null} aoTentarDeNovo={() => {}} />);
    expect(screen.getByRole('status', { name: 'Comparando as áreas' })).toBeInTheDocument();
  });
});
