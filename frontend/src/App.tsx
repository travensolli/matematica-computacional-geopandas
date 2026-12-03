import { lazy, Suspense, type ReactNode } from 'react';
import { Route, Routes } from 'react-router';
import { Esqueleto } from './componentes/Estados';
import { LimiteDeErro } from './componentes/LimiteDeErro';
import { Layout } from './layout/Layout';
import { PaginaNaoEncontrada } from './paginas/NaoEncontrada';
import { PaginaTeoria } from './paginas/Teoria';

/* O Leaflet só é baixado quando alguém abre uma tela com mapa. */
const PaginaMapa = lazy(() => import('./paginas/Mapa'));
const PaginaOperacoes = lazy(() => import('./paginas/Operacoes'));
const PaginaCarta = lazy(() => import('./paginas/Carta'));

function Carregando() {
  return (
    <Esqueleto rotulo="Carregando a tela" linhas={4} className="mx-auto w-full max-w-3xl p-6" />
  );
}

/* Cada tela tem o seu limite de erro: a falha de uma, inclusive ao baixar o código dela, não
   apaga o cabeçalho, e a navegação continua levando às outras. */
function Tela({ children }: { children: ReactNode }) {
  return (
    <LimiteDeErro titulo="Esta tela não abriu.">
      <Suspense fallback={<Carregando />}>{children}</Suspense>
    </LimiteDeErro>
  );
}

export function App() {
  return (
    <Routes>
      {/* A carta é uma folha para imprimir: sem o cabeçalho nem a navegação da interface. */}
      <Route
        path="carta"
        element={
          <Tela>
            <PaginaCarta />
          </Tela>
        }
      />
      <Route element={<Layout />}>
        <Route
          index
          element={
            <Tela>
              <PaginaTeoria />
            </Tela>
          }
        />
        <Route
          path="mapa"
          element={
            <Tela>
              <PaginaMapa />
            </Tela>
          }
        />
        <Route
          path="operacoes"
          element={
            <Tela>
              <PaginaOperacoes />
            </Tela>
          }
        />
        <Route path="*" element={<PaginaNaoEncontrada />} />
      </Route>
    </Routes>
  );
}
