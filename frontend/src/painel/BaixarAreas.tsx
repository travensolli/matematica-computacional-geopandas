import { Download } from 'lucide-react';
import type { FeatureArea } from '../api/esquemas';
import { Botao } from '../componentes/Botao';
import { areasEmCsv, areasEmGeoJson, baixarArquivo, nomeDoArquivo } from '../utilitarios/exportar';

/** Baixar todas as áreas do cadastro, em GeoJSON para SIG e em CSV para planilha. */
export function BaixarAreas({ areas }: { areas: readonly FeatureArea[] }) {
  return (
    <div role="group" aria-label="Baixar as áreas" className="flex flex-wrap items-center gap-1.5">
      <span aria-hidden="true" className="text-sm text-tinta-suave">
        Baixar as áreas:
      </span>
      <Botao
        variante="neutra"
        tamanho="pequeno"
        icone={Download}
        aria-label="Baixar as áreas em GeoJSON"
        onClick={() =>
          baixarArquivo(nomeDoArquivo('geojson'), areasEmGeoJson(areas), 'application/geo+json')
        }
      >
        GeoJSON
      </Botao>
      <Botao
        variante="neutra"
        tamanho="pequeno"
        icone={Download}
        aria-label="Baixar as áreas em CSV"
        onClick={() =>
          baixarArquivo(nomeDoArquivo('csv'), areasEmCsv(areas), 'text/csv;charset=utf-8')
        }
      >
        CSV
      </Botao>
    </div>
  );
}
