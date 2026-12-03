import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LinkTeoria } from '../painel/LinkTeoria';
import { renderizar } from '../testes/renderizar';
import { LinhaDaLegenda } from './LegendaDoMapa';

describe('LinhaDaLegenda, com o atalho para a Teoria (5.6)', () => {
  it('o link fica fora do rótulo do interruptor e não liga nem desliga a camada', async () => {
    const aoMudar = vi.fn();
    renderizar(
      <ul>
        <LinhaDaLegenda
          amostra={null}
          rotulo="Limite do município (U)"
          detalhe="o universo U: o conjunto de referência"
          ligada
          aoMudar={aoMudar}
          ajuda={<LinkTeoria ancora="universo" conceito="Universo" />}
        />
      </ul>,
    );
    const caixa = screen.getByRole('checkbox');
    // O nome é o da linha, sem o texto do link.
    expect(caixa).toHaveAccessibleName(
      /^Limite do município \(U\)\s*o universo U: o conjunto de referência$/,
    );
    const link = screen.getByRole('link', { name: 'Universo na Teoria' });
    expect(link).toHaveAttribute('href', '/#universo');
    await userEvent.click(link);
    expect(aoMudar).not.toHaveBeenCalled();
  });

  it('também na linha sem interruptor', () => {
    renderizar(
      <ul>
        <LinhaDaLegenda
          amostra={null}
          rotulo="Limite do município (U)"
          ajuda={<LinkTeoria ancora="universo" conceito="Universo" />}
        />
      </ul>,
    );
    expect(screen.getByRole('link', { name: 'Universo na Teoria' })).toBeInTheDocument();
    expect(screen.getByRole('listitem')).toHaveTextContent('Limite do município (U)');
  });
});
