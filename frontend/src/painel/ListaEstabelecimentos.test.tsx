import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { ColecaoEstabelecimentosSchema, type FeatureEstabelecimento } from '../api/esquemas';
import { ESTABELECIMENTOS } from '../mocks/dados';
import { servidorMock } from '../mocks/servidor';
import { renderizar } from '../testes/renderizar';
import { ListaEstabelecimentos } from './ListaEstabelecimentos';

const lista = ColecaoEstabelecimentosSchema.parse(ESTABELECIMENTOS).features;

const TIPOS_DE_EXEMPLO = ['escola', 'industria', 'residencia'] as const;

/** Quarenta locais: 14 escolas, 13 indústrias e 13 residências. */
function muitos(): FeatureEstabelecimento[] {
  return Array.from({ length: 40 }, (_, i) => ({
    type: 'Feature',
    properties: {
      id: i + 1,
      nome: `Local ${i + 1}`,
      tipo: TIPOS_DE_EXEMPLO[i % 3]!,
      fonte: null,
      criado_em: null,
    },
    geometry: { type: 'Point', coordinates: [-45.96, -23.3] },
  }));
}

function renderizarLista(
  estabelecimentos: FeatureEstabelecimento[],
  destacado: number | null = null,
) {
  return renderizar(
    <ListaEstabelecimentos
      estabelecimentos={estabelecimentos}
      destacado={destacado}
      aoMostrar={() => {}}
      aoEditar={() => {}}
    />,
  );
}

const itens = () =>
  within(screen.getByRole('list', { name: 'Locais cadastrados' })).getAllByRole('listitem');

const nomes = () => itens().map((item) => item.querySelector('.font-semibold')?.textContent);

describe('ListaEstabelecimentos: a lista navegável (5.1)', () => {
  it('mostra os locais sem precisar digitar, de 25 em 25, com a contagem', async () => {
    renderizarLista(muitos());
    expect(itens()).toHaveLength(25);
    expect(screen.getByText('40 locais; mostrando 25')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar mais 15' }));
    expect(itens()).toHaveLength(40);
    expect(screen.getByText('40 locais')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Mostrar mais/ })).toBeNull();
  });

  it('filtra por tipo, com a contagem de cada um, e volta à primeira página', async () => {
    renderizarLista(muitos());
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar mais 15' }));
    const tipos = screen.getByRole('radiogroup', { name: 'Filtrar locais por tipo' });
    expect(within(tipos).getByRole('radio', { name: 'Todos (40)' })).toBeChecked();
    await userEvent.click(within(tipos).getByRole('radio', { name: 'Indústrias (13)' }));
    expect(itens()).toHaveLength(13);
    expect(screen.getByText('13 locais de 40')).toBeInTheDocument();
    expect(itens().every((item) => item.textContent?.includes('Indústria'))).toBe(true);
    await userEvent.click(within(tipos).getByRole('radio', { name: 'Todos (40)' }));
    expect(itens()).toHaveLength(25);
  });

  it('junta o filtro por tipo e a busca pelo nome', async () => {
    renderizarLista(muitos());
    await userEvent.click(screen.getByRole('radio', { name: 'Escolas (14)' }));
    await userEvent.type(screen.getByLabelText('Buscar pelo nome'), 'local 1');
    // Das escolas (Local 1, 4, 7, 10, …), as que começam por "Local 1".
    expect(nomes()).toEqual(['Local 1', 'Local 10', 'Local 13', 'Local 16', 'Local 19']);
    await userEvent.type(screen.getByLabelText('Buscar pelo nome'), 'x');
    expect(screen.getByText('Nenhum local com esse nome.')).toBeInTheDocument();
  });

  it('mantém o local destacado na lista, mesmo fora da página', () => {
    renderizarLista(muitos(), 39);
    expect(itens()).toHaveLength(26);
    expect(itens()[0]).toHaveAttribute('aria-current', 'true');
    expect(nomes()[0]).toBe('Local 39');
  });

  it('mostra o nome inteiro, sem cortar com reticências', () => {
    renderizarLista(lista);
    expect(screen.getByText('Fatec Jacareí')).not.toHaveClass('truncate');
  });

  it('vazia, leva ao próximo passo', async () => {
    let chamou = false;
    renderizar(
      <ListaEstabelecimentos
        estabelecimentos={[]}
        destacado={null}
        aoMostrar={() => {}}
        aoEditar={() => {}}
        aoNovoLocal={() => {
          chamou = true;
        }}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Marcar o primeiro local' }));
    expect(chamou).toBe(true);
  });
});

describe('ListaEstabelecimentos', () => {
  it('mostra o erro da exclusão dentro do diálogo e o limpa ao fechar', async () => {
    servidorMock.use(
      http.delete('/api/estabelecimentos/1', () =>
        HttpResponse.json(
          { erro: 'Registro 1 não encontrado.', campo: null, detalhes: [] },
          { status: 404 },
        ),
      ),
    );
    renderizar(
      <ListaEstabelecimentos
        estabelecimentos={lista}
        destacado={null}
        aoMostrar={() => {}}
        aoEditar={() => {}}
      />,
    );
    await userEvent.type(screen.getByLabelText('Buscar pelo nome'), 'fatec');
    await userEvent.click(screen.getByRole('button', { name: 'Excluir Fatec Jacareí' }));
    const dialogo = screen.getByRole('dialog', { name: 'Excluir “Fatec Jacareí”?' });
    await userEvent.click(within(dialogo).getByRole('button', { name: /^Excluir/ }));
    expect(await within(dialogo).findByRole('alert')).toHaveTextContent(
      'Registro 1 não encontrado.',
    );

    await userEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Excluir Fatec Jacareí' }));
    expect(within(screen.getByRole('dialog')).queryByRole('alert')).not.toBeInTheDocument();
  });
});
