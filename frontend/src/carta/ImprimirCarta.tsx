import { Printer } from 'lucide-react';
import { useMap } from 'react-leaflet';
import { useNavigate } from 'react-router';
import { Botao } from '../componentes/Botao';
import { enderecoDaCarta } from './parametros';

/**
 * "Imprimir carta" (3.7.2): abre a carta com a vista atual do mapa e chama a impressão do
 * navegador assim que os blocos carregam. Fica na legenda, dentro do mapa, de onde lê a vista.
 */
export function ImprimirCarta() {
  const mapa = useMap();
  const navegar = useNavigate();
  return (
    <Botao
      variante="discreta"
      tamanho="pequeno"
      icone={Printer}
      onClick={() => {
        const vista = mapa.getBounds();
        navegar(
          enderecoDaCarta([vista.getWest(), vista.getSouth(), vista.getEast(), vista.getNorth()], {
            imprimir: true,
          }),
        );
      }}
    >
      Imprimir carta
    </Botao>
  );
}
