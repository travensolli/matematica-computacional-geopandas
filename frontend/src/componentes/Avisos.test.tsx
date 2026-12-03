import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProvedorAvisos } from './Avisos';
import { duracaoDoAviso } from './avisos-contexto';
import { type TipoAviso, useAvisar } from './avisos-contexto';

function Gatilho({ mensagem, tipo }: { mensagem: string; tipo?: TipoAviso }) {
  const avisar = useAvisar();
  return (
    <button type="button" onClick={() => avisar(mensagem, tipo)}>
      Avisar
    </button>
  );
}

function renderizarComRaiz(mensagem: string, tipo?: TipoAviso) {
  // A raiz da aplicação, como no index.html: o diálogo a deixa inerte quando abre.
  const raiz = document.body.appendChild(document.createElement('div'));
  raiz.id = 'raiz';
  render(
    <ProvedorAvisos>
      <Gatilho mensagem={mensagem} tipo={tipo} />
    </ProvedorAvisos>,
    { container: raiz },
  );
  return raiz;
}

describe('ProvedorAvisos', () => {
  let usuario: ReturnType<typeof userEvent.setup>;

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
  });

  afterEach(() => {
    vi.useRealTimers();
    document.getElementById('raiz')?.remove();
  });

  it('fica fora da raiz da aplicação, que o diálogo deixa inerte', async () => {
    const raiz = renderizarComRaiz('Não foi possível excluir a área.', 'erro');
    await usuario.click(screen.getByRole('button', { name: 'Avisar' }));
    const alerta = screen.getByRole('alert');
    expect(alerta).toHaveTextContent('Não foi possível excluir a área.');
    expect(raiz).not.toContainElement(alerta);
  });

  it('mantém o erro até alguém fechar', async () => {
    renderizarComRaiz('Não foi possível excluir a área.', 'erro');
    await usuario.click(screen.getByRole('button', { name: 'Avisar' }));
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: 'Fechar aviso' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('dá ao sucesso o tempo de leitura e espera enquanto o ponteiro está sobre ele', async () => {
    const mensagem = 'Área salva: “Jardim Santa Maria”, classificada como residencial.';
    renderizarComRaiz(mensagem);
    await usuario.click(screen.getByRole('button', { name: 'Avisar' }));
    const aviso = screen.getByRole('status');
    await usuario.hover(aviso);
    act(() => vi.advanceTimersByTime(duracaoDoAviso(mensagem) * 3));
    expect(aviso).toBeInTheDocument();
    await usuario.unhover(aviso);
    act(() => vi.advanceTimersByTime(duracaoDoAviso(mensagem)));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('calcula a duração pelo tamanho do texto, com piso e teto', () => {
    expect(duracaoDoAviso('Salvo.')).toBeGreaterThanOrEqual(4000);
    expect(duracaoDoAviso('x'.repeat(100))).toBeGreaterThan(duracaoDoAviso('x'.repeat(20)));
    expect(duracaoDoAviso('x'.repeat(5000))).toBeLessThanOrEqual(15_000);
  });
});
