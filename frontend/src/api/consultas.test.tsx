import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { CONSULTA_SOBREPOSICAO } from '../mocks/dados';
import { servidorMock } from '../mocks/servidor';
import { criarClienteTeste } from '../testes/renderizar';
import { useConsultaPonto } from './consultas';

function envoltorio() {
  const cliente = criarClienteTeste();
  return function Envoltorio({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
  };
}

describe('useConsultaPonto', () => {
  it('cancela a consulta de um ponto que ficou para trás', async () => {
    const canceladas: string[] = [];
    servidorMock.use(
      http.get('/api/consulta', async ({ request }) => {
        const lat = new URL(request.url).searchParams.get('lat') ?? '';
        request.signal.addEventListener('abort', () => canceladas.push(lat));
        await delay(lat === '1' ? 'infinite' : 0);
        return HttpResponse.json(CONSULTA_SOBREPOSICAO);
      }),
    );
    const { result, rerender } = renderHook(({ ponto }) => useConsultaPonto(ponto), {
      wrapper: envoltorio(),
      initialProps: { ponto: { lat: 1, lng: 1 } },
    });
    await waitFor(() => expect(result.current.fetchStatus).toBe('fetching'));

    rerender({ ponto: { lat: 2, lng: 2 } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(canceladas).toEqual(['1']);
  });

  it('não pergunta nada ao servidor sem um ponto', () => {
    const { result } = renderHook(() => useConsultaPonto(null), { wrapper: envoltorio() });
    expect(result.current.fetchStatus).toBe('idle');
  });
});
