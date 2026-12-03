import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Botao } from './Botao';

describe('Botao', () => {
  it('carregando, continua com o foco, anuncia que está ocupado e ignora o clique', async () => {
    const aoClicar = vi.fn();
    const { rerender } = render(<Botao onClick={aoClicar}>Salvar área</Botao>);
    const botao = screen.getByRole('button', { name: 'Salvar área' });
    botao.focus();
    rerender(
      <Botao onClick={aoClicar} carregando>
        Salvar área
      </Botao>,
    );
    // Com `disabled`, o navegador tiraria o foco do botão no meio do envio.
    expect(botao).toHaveFocus();
    expect(botao).toBeEnabled();
    expect(botao).toHaveAttribute('aria-disabled', 'true');
    expect(botao).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(botao);
    expect(aoClicar).not.toHaveBeenCalled();
  });

  it('carregando, não envia o formulário de novo', async () => {
    const aoEnviar = vi.fn((evento: SubmitEvent) => evento.preventDefault());
    render(
      <form onSubmit={(e) => aoEnviar(e.nativeEvent as SubmitEvent)}>
        <Botao type="submit" carregando>
          Salvar
        </Botao>
      </form>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(aoEnviar).not.toHaveBeenCalled();
  });
});
