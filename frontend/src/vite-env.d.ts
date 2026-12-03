/* Variáveis de ambiente lidas pelo frontend. Só as com prefixo VITE_ chegam ao navegador, e o
   Vite as troca pelo valor no build: nada secreto aqui. */
interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_FUNDO_CARTA_URL?: string;
  readonly VITE_FUNDO_TOPOGRAFICA_URL?: string;
  readonly VITE_FUNDO_SATELITE_URL?: string;
  readonly VITE_FUNDO_NEUTRO_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
