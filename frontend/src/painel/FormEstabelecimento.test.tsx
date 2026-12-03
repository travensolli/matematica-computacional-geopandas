import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useAreas } from '../api/consultas';
import { ColecaoEstabelecimentosSchema, type FeatureEstabelecimento } from '../api/esquemas';
import type { Posicao } from '../mapa/anel';
import type { RascunhoLocal } from '../mapa/estado';
import { AREAS, ESTABELECIMENTOS } from '../mocks/dados';
import { servidorMock } from '../mocks/servidor';
import { renderizar } from '../testes/renderizar';
import { FormEstabelecimento } from './FormEstabelecimento';

/** Mantém a consulta de áreas ativa, como a lista faz na página. */
function ObservaAreas() {
  useAreas();
  return null;
}

const fatec = ColecaoEstabelecimentosSchema.parse(ESTABELECIMENTOS).features[0]!;

/** O formulário com o rascunho num estado local, como a página faz com o redutor. */
function Banca({
  inicial,
  editando = null,
  centro = null,
  aoSalvar = () => {},
  aoCancelar = () => {},
}: {
  inicial: RascunhoLocal;
  editando?: FeatureEstabelecimento | null;
  centro?: Posicao | null;
  aoSalvar?: (local: FeatureEstabelecimento) => void;
  aoCancelar?: () => void;
}) {
  const [rascunho, setRascunho] = useState(inicial);
  return (
    <>
      <FormEstabelecimento
        rascunho={rascunho}
        editando={editando}
        aoPosicionar={(posicao) => setRascunho((r) => ({ ...r, posicao }))}
        aoMudarTipo={(tipo) => setRascunho((r) => ({ ...r, tipo }))}
        aoNomear={(nome) => setRascunho((r) => ({ ...r, nome }))}
        centroDoMapa={() => centro}
        aoSalvar={aoSalvar}
        aoCancelar={aoCancelar}
      />
      <p>
        Marcador: {rascunho.posicao ? `${rascunho.posicao.lat}; ${rascunho.posicao.lng}` : 'nenhum'}
      </p>
    </>
  );
}

describe('FormEstabelecimento', () => {
  it('salva a escola e conta qual área mudou de classe', async () => {
    let salvo = false;
    servidorMock.use(
      http.post('/api/estabelecimentos', () => {
        salvo = true;
        return HttpResponse.json(ESTABELECIMENTOS.features[0], { status: 201 });
      }),
      http.get('/api/areas', () => {
        if (!salvo) return HttpResponse.json(AREAS);
        const features = AREAS.features.map((f) =>
          f.properties.id === 4
            ? { ...f, properties: { ...f.properties, classes: ['escolar'] } }
            : f,
        );
        return HttpResponse.json({ ...AREAS, features });
      }),
    );
    const aoSalvar = vi.fn();
    renderizar(
      <>
        <ObservaAreas />
        <Banca
          inicial={{ posicao: { lat: -23.31, lng: -45.925 }, tipo: 'escola', nome: '' }}
          aoSalvar={aoSalvar}
        />
      </>,
    );
    expect(screen.getByLabelText('Latitude')).toHaveValue('-23,31000');
    expect(screen.getByLabelText('Longitude')).toHaveValue('-45,92500');
    await screen.findByRole('radio', { name: 'Escola' });
    await new Promise((r) => setTimeout(r, 50));
    await userEvent.type(screen.getByRole('textbox', { name: 'Nome' }), 'EE Nova');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar local' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Escola salva: “EE Nova”. Vila residencial passou de residencial para escolar.',
    );
    expect(aoSalvar).toHaveBeenCalledWith(expect.objectContaining({ type: 'Feature' }));
  });

  it('o botão desabilitado diz o que falta para salvar', async () => {
    renderizar(<Banca inicial={{ posicao: null, tipo: 'industria', nome: '' }} />);
    const salvar = screen.getByRole('button', { name: 'Salvar local' });
    expect(salvar).toBeDisabled();
    expect(salvar).toHaveAccessibleDescription(
      'Para salvar, falta marcar a localização e dar um nome ao local.',
    );
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveAttribute('aria-required', 'true');
    await userEvent.type(screen.getByRole('textbox', { name: 'Nome' }), 'Metalúrgica');
    expect(salvar).toHaveAccessibleDescription('Para salvar, falta marcar a localização.');
  });

  it('marca o local sem mouse: digitando as coordenadas ou pelo centro do mapa', async () => {
    renderizar(
      <Banca
        inicial={{ posicao: null, tipo: 'escola', nome: '' }}
        centro={{ lat: -23.3, lng: -45.95 }}
      />,
    );
    expect(screen.getByRole('group', { name: 'Localização' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Latitude'), '-23,29');
    expect(screen.getByText('Marcador: nenhum')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Longitude'), '-45,96');
    // Válida, a posição digitada vai para o marcador na hora.
    expect(screen.getByText('Marcador: -23.29; -45.96')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Usar o centro do mapa' }));
    expect(screen.getByText('Marcador: -23.3; -45.95')).toBeInTheDocument();
    expect(screen.getByLabelText('Latitude')).toHaveValue('-23,30000');
    expect(screen.getByLabelText('Longitude')).toHaveValue('-45,95000');
  });

  it('explica a coordenada inválida ao sair do campo e tira o marcador', async () => {
    renderizar(
      <Banca inicial={{ posicao: { lat: -23.3, lng: -45.95 }, tipo: 'escola', nome: '' }} />,
    );
    const latitude = screen.getByLabelText('Latitude');
    await userEvent.clear(latitude);
    await userEvent.type(latitude, '95');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await userEvent.tab();
    expect(screen.getByRole('alert')).toHaveTextContent('Informe a latitude entre −90 e 90.');
    expect(latitude).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Marcador: nenhum')).toBeInTheDocument();
  });

  it('na edição, diz qual local muda, leva o foco ao título e deixa cancelar', async () => {
    const aoCancelar = vi.fn();
    renderizar(
      <Banca
        inicial={{
          posicao: { lat: -23.29521, lng: -45.96692 },
          tipo: 'escola',
          nome: 'Fatec Jacareí',
        }}
        editando={fatec}
        aoCancelar={aoCancelar}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Editar “Fatec Jacareí”' })).toHaveFocus();
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveValue('Fatec Jacareí');
    expect(screen.queryByRole('button', { name: 'Salvar local' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar edição' }));
    expect(aoCancelar).toHaveBeenCalledOnce();
  });

  it('no cadastro, não tem título de edição', () => {
    renderizar(<Banca inicial={{ posicao: null, tipo: 'escola', nome: '' }} />);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});
