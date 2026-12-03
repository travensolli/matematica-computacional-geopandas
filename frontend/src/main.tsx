import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource/libertinus-math';
import './estilos/global.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { deveRepetir } from './api/cliente';
import { App } from './App';
import { ProvedorAvisos } from './componentes/Avisos';
import { DefinicoesHachuras } from './componentes/Hachuras';

const clienteConsultas = new QueryClient({
  defaultOptions: {
    queries: { retry: deveRepetir, staleTime: 30_000, refetchOnWindowFocus: false },
  },
});

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Elemento #raiz não encontrado');

createRoot(raiz).render(
  <StrictMode>
    <QueryClientProvider client={clienteConsultas}>
      <BrowserRouter>
        <ProvedorAvisos>
          <DefinicoesHachuras />
          <App />
        </ProvedorAvisos>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
