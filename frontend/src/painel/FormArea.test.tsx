import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { FeatureArea } from '../api/esquemas';
import type { Posicao } from '../mapa/anel';
import type { RascunhoArea } from '../mapa/estado';
import { AREAS } from '../mocks/dados';
import { servidorMock } from '../mocks/servidor';
import { renderizar } from '../testes/renderizar';
import { FormArea } from './FormArea';

const p = (lng: number, lat: number): Posicao => ({ lat, lng });
const TRIANGULO = [p(-45.97, -23.31), p(-45.96, -23.31), p(-45.96, -23.3)];

/** O formulário com o rascunho num estado local, no lugar do redutor da página. */
function Banca({
  inicial,
  centros = [],
  aoSalvar = () => {},
}: {
  inicial: RascunhoArea;
  centros?: Posicao[];
  aoSalvar?: (area: FeatureArea) => void;
}) {
  const [rascunho, setRascunho] = useState(inicial);
  const [fila] = useState(() => [...centros]);
  return (
    <FormArea
      rascunho={rascunho}
      recusa={null}
      aoNomear={(nome) => setRascunho((r) => ({ ...r, nome }))}
      aoMarcarNoCentro={() => {
        const centro = fila.shift();
        if (centro) setRascunho((r) => ({ ...r, vertices: [...r.vertices, centro] }));
      }}
      aoFechar={() => setRascunho((r) => ({ ...r, fechado: r.vertices.length >= 3 }))}
      aoDesfazer={() => setRascunho((r) => ({ ...r, vertices: r.vertices.slice(0, -1) }))}
      aoRecomecar={() => setRascunho((r) => ({ ...r, vertices: [], fechado: false }))}
      aoDesenharPeloTeclado={() => {}}
      aoSalvar={aoSalvar}
    />
  );
}

describe('FormArea', () => {
  it('o botão desabilitado diz o que falta para salvar', async () => {
    renderizar(<Banca inicial={{ vertices: TRIANGULO.slice(0, 2), fechado: false, nome: '' }} />);
    expect(screen.getByText(/2 vértices marcados/)).toBeInTheDocument();
    const salvar = screen.getByRole('button', { name: 'Salvar área' });
    expect(salvar).toBeDisabled();
    expect(salvar).toHaveAccessibleDescription(
      'Para salvar, falta marcar ao menos três vértices e fechar o polígono e dar um nome à área.',
    );
    expect(screen.getByLabelText('Nome da área')).toHaveAttribute('aria-required', 'true');
    await userEvent.type(screen.getByLabelText('Nome da área'), 'Vila nova');
    expect(salvar).toHaveAccessibleDescription(
      'Para salvar, falta marcar ao menos três vértices e fechar o polígono.',
    );
  });

  it('desenha sem mouse: marca no centro, fecha e leva o foco ao nome', async () => {
    renderizar(<Banca inicial={{ vertices: [], fechado: false, nome: '' }} centros={TRIANGULO} />);
    const marcar = screen.getByRole('button', { name: 'Marcar vértice no centro' });
    const fechar = screen.getByRole('button', { name: 'Fechar polígono' });
    expect(fechar).toBeDisabled();
    for (let i = 0; i < 3; i++) await userEvent.click(marcar);
    expect(screen.getByText(/^3 vértices marcados/)).toBeInTheDocument();
    await userEvent.click(fechar);
    expect(screen.getByText('Polígono fechado com 3 vértices.')).toBeInTheDocument();
    expect(screen.getByLabelText('Nome da área')).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Desfazer vértice' })).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Nome da área'), 'Vila nova');
    expect(screen.getByRole('button', { name: 'Salvar área' })).toBeEnabled();
  });

  it('mede a linha enquanto desenha, e a área e o perímetro depois de fechar', () => {
    const { unmount } = renderizar(
      <Banca inicial={{ vertices: TRIANGULO.slice(0, 2), fechado: false, nome: '' }} />,
    );
    // Duas marcas, 0,01° de longitude na latitude de Jacareí: cerca de 1 km.
    expect(screen.getByText('Comprimento').nextSibling).toHaveTextContent(/^1,02\skm$/);
    expect(screen.queryByText('Área ao fechar')).not.toBeInTheDocument();
    unmount();

    renderizar(<Banca inicial={{ vertices: TRIANGULO, fechado: true, nome: '' }} />);
    expect(screen.getByText('Área').nextSibling).toHaveTextContent(/^56,\d\sha$/);
    expect(screen.getByText('Perímetro').nextSibling).toHaveTextContent(/km$/);
  });

  it('salva o contorno fechado e avisa a classe com que a área nasceu', async () => {
    const criada = {
      ...AREAS.features[4]!,
      properties: { ...AREAS.features[4]!.properties, id: 9, nome: 'Vila nova' },
    };
    let corpo: unknown = null;
    servidorMock.use(
      http.post('/api/areas', async ({ request }) => {
        corpo = await request.json();
        return HttpResponse.json(criada, { status: 201 });
      }),
    );
    const aoSalvar = vi.fn();
    renderizar(
      <Banca inicial={{ vertices: TRIANGULO, fechado: true, nome: '' }} aoSalvar={aoSalvar} />,
    );
    await userEvent.type(screen.getByLabelText('Nome da área'), 'Vila nova');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar área' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Área salva: “Vila nova”. Sem locais dentro, ela fica sem classificação.',
    );
    expect(aoSalvar).toHaveBeenCalledOnce();
    // O contorno vai fechado no primeiro vértice, como o GeoJSON pede.
    expect(corpo).toEqual({
      nome: 'Vila nova',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-45.97, -23.31],
            [-45.96, -23.31],
            [-45.96, -23.3],
            [-45.97, -23.31],
          ],
        ],
      },
    });
  });

  it('mostra a recusa do servidor junto do desenho', async () => {
    servidorMock.use(
      http.post('/api/areas', () =>
        HttpResponse.json(
          {
            erro: 'Já existe uma área com exatamente esses limites: Centro.',
            campo: 'geometry',
            detalhes: [],
          },
          { status: 422 },
        ),
      ),
    );
    renderizar(<Banca inicial={{ vertices: TRIANGULO, fechado: true, nome: '' }} />);
    await userEvent.type(screen.getByLabelText('Nome da área'), 'Cópia');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar área' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Já existe uma área com exatamente esses limites',
    );
  });
});
