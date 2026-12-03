import { act, screen, waitFor } from '@testing-library/react';
import { useLocation } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { escolherFundo, useFundoDoMapa } from '../mapa/fundos';
import { renderizar } from '../testes/renderizar';
import { useFundoNaUrl } from './fundo-na-url';

function Tela() {
  useFundoNaUrl();
  const [fundo] = useFundoDoMapa();
  const { search } = useLocation();
  return (
    <>
      <output aria-label="Fundo">{fundo.id}</output>
      <output aria-label="Endereço">{search}</output>
    </>
  );
}

const fundo = () => screen.getByRole('status', { name: 'Fundo' });
const endereco = () => screen.getByRole('status', { name: 'Endereço' });

describe('useFundoNaUrl (5.3)', () => {
  afterEach(() => {
    act(() => escolherFundo('carta'));
    localStorage.clear();
  });

  it('o fundo do endereço vence o lembrado e fica lembrado', async () => {
    act(() => escolherFundo('topografica'));
    renderizar(<Tela />, { rota: '/mapa?lat=-23.3&lng=-45.96&fundo=satelite' });
    await waitFor(() => expect(fundo()).toHaveTextContent('satelite'));
    expect(endereco()).toHaveTextContent('?lat=-23.3&lng=-45.96&fundo=satelite');
    expect(localStorage.getItem('fundo-do-mapa')).toBe('satelite');
  });

  it('cada troca vai para o endereço, e o padrão não aparece nele', async () => {
    renderizar(<Tela />, { rota: '/mapa?area=2' });
    expect(endereco()).toHaveTextContent('?area=2');
    act(() => escolherFundo('neutro'));
    await waitFor(() => expect(endereco()).toHaveTextContent('?area=2&fundo=neutro'));
    act(() => escolherFundo('carta'));
    await waitFor(() => expect(endereco()).toHaveTextContent(/^\?area=2$/));
  });

  it('o fundo lembrado de outra tela entra no endereço', async () => {
    act(() => escolherFundo('satelite'));
    renderizar(<Tela />, { rota: '/operacoes?a=1&b=2' });
    await waitFor(() => expect(endereco()).toHaveTextContent('?a=1&b=2&fundo=satelite'));
  });

  it('um fundo que não existe no endereço é trocado pelo lembrado', async () => {
    renderizar(<Tela />, { rota: '/mapa?fundo=aquarela' });
    await waitFor(() => expect(endereco()).toHaveTextContent(/^$/));
    expect(fundo()).toHaveTextContent('carta');
  });
});
