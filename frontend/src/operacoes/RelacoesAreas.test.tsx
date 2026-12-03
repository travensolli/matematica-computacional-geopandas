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

  it('cada relação, inclusive a do detalhe, diz como se lê', () => {
    render(
      <RelacoesAreas
        relacoes={{
          a: { id: 1, nome: 'Raio' },
          b: { id: 2, nome: 'Entorno' },
          iguais: false,
          a_subconjunto_b: true,
          a_subconjunto_proprio_b: true,
          b_subconjunto_a: false,
          b_subconjunto_proprio_a: false,
          disjuntos: false,
        }}
        carregando={false}
        erro={null}
        aoTentarDeNovo={() => {}}
      />,
    );
    expect(screen.getByText('A = B')).toHaveAccessibleDescription(/A é igual a B/);
    expect(screen.getByText('A ⊂ B')).toHaveAccessibleDescription(/subconjunto próprio de B/);
    expect(screen.getByText('A ∩ B = ∅')).toHaveAccessibleDescription(/conjunto vazio/);
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent(/^A = B\s*não$/);
  });

  it('mostra o esqueleto enquanto compara', () => {
    render(<RelacoesAreas carregando erro={null} aoTentarDeNovo={() => {}} />);
    expect(screen.getByRole('status', { name: 'Comparando as áreas' })).toBeInTheDocument();
  });
});
