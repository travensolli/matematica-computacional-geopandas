import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NavegadorVertices } from './NavegadorVertices';

function montar(total: number, atual = 2) {
  const props = {
    aoIrPara: vi.fn(),
    aoMoverParaCentro: vi.fn(),
    aoInserirDepois: vi.fn(),
    aoRemover: vi.fn(),
  };
  render(<NavegadorVertices atual={atual} total={total} {...props} />);
  return props;
}

describe('NavegadorVertices', () => {
  it('diz o vértice escolhido e pede cada ação', async () => {
    const props = montar(36);
    expect(screen.getByRole('group', { name: 'Vértice 3 de 36' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Anterior' }));
    expect(props.aoIrPara).toHaveBeenLastCalledWith(1);
    await userEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    expect(props.aoIrPara).toHaveBeenLastCalledWith(3);
    await userEvent.click(screen.getByRole('button', { name: 'Mover para o centro' }));
    await userEvent.click(screen.getByRole('button', { name: 'Inserir depois' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remover' }));
    expect(props.aoMoverParaCentro).toHaveBeenCalledOnce();
    expect(props.aoInserirDepois).toHaveBeenCalledOnce();
    expect(props.aoRemover).toHaveBeenCalledOnce();
  });

  it.each([6, 81])('são cinco paradas de Tab com %i vértices', async (total) => {
    montar(total);
    const paradas: string[] = [];
    for (let i = 0; i < 5; i++) {
      await userEvent.tab();
      paradas.push(document.activeElement?.textContent ?? '');
    }
    expect(paradas).toEqual([
      'Anterior',
      'Próximo',
      'Mover para o centro',
      'Inserir depois',
      'Remover',
    ]);
    await userEvent.tab();
    expect(document.body).toHaveFocus();
  });

  it('com três vértices, "Remover" continua focável e diz por que não age', () => {
    montar(3, 0);
    const remover = screen.getByRole('button', { name: 'Remover' });
    expect(remover).toHaveAttribute('aria-disabled', 'true');
    expect(remover).toHaveAccessibleDescription(/um polígono precisa de ao menos três/);
  });
});
