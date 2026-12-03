import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderizar } from '../testes/renderizar';
import { CONCEITOS } from './conceitos';
import { GLOSSARIO, type IdConceito } from './glossario';
import { Termo } from './Termo';

describe('glossário', () => {
  it('cada termo aponta para um conceito que existe na Teoria e se define numa frase', () => {
    const ids = new Set<string>(CONCEITOS.map((c) => c.id));
    for (const entrada of Object.values(GLOSSARIO)) {
      expect(ids).toContain(entrada.conceito satisfies IdConceito);
      expect(entrada.definicao).toMatch(/^[A-ZÀ-Ú].*\.$/);
    }
  });
});

describe('Termo', () => {
  it('na Teoria, leva ao conceito na mesma página e descreve o termo pela definição', () => {
    renderizar(
      <p>
        Todo <Termo id="subconjunto" /> de U.
      </p>,
      { rota: '/' },
    );
    const link = screen.getByRole('link', { name: 'subconjunto' });
    expect(link).toHaveAttribute('href', '#subconjunto');
    expect(link).not.toHaveAttribute('target');
    expect(link).toHaveAccessibleDescription(
      'A é subconjunto de B quando todo elemento de A também está em B.',
    );
  });

  it('nas outras telas, abre a Teoria numa nova aba e avisa', () => {
    renderizar(<Termo id="interseccao">A ∩ B</Termo>, { rota: '/mapa' });
    const link = screen.getByRole('link', { name: 'A ∩ B (abre a Teoria em nova aba)' });
    expect(link).toHaveAttribute('href', '/#interseccao');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener');
  });

  it('o foco mostra a dica com o termo, a notação e a definição', async () => {
    renderizar(<Termo id="uniao" />, { rota: '/' });
    screen.getByRole('link', { name: 'união' }).focus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'União (A ∪ B)O conjunto do que está em A, em B ou nos dois.',
    );
  });
});
