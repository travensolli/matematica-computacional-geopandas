"""Gravação durável de arquivos: temporário com nome único, `fsync` e `os.replace`.

Uma gravação interrompida (queda de energia, processo morto) deixa o arquivo antigo inteiro ou o
novo inteiro, nunca a metade de um. A cópia `.bak` guarda a versão anterior de cada camada, para
o caso de o arquivo em uso aparecer corrompido mesmo assim (disco cheio, edição à mão).
"""

import os
import secrets
import shutil
import sys
from collections.abc import Callable
from pathlib import Path

#: Sufixo da cópia da versão anterior: `areas.geojson.bak`.
SUFIXO_COPIA = ".bak"


def copia_de(destino: Path) -> Path:
    """Onde fica a cópia da versão anterior de `destino`."""
    return destino.with_name(destino.name + SUFIXO_COPIA)


def _temporario(destino: Path) -> Path:
    """Nome único ao lado do destino, no mesmo disco, para o `os.replace` ser atômico."""
    return destino.with_name(f".{destino.name}.{secrets.token_hex(6)}.tmp")


def sincronizar(caminho: Path) -> None:
    """Força o conteúdo do arquivo para o disco.

    No Windows, o `fsync` precisa de um descritor aberto para escrita.
    """
    descritor = os.open(caminho, os.O_RDWR)
    try:
        os.fsync(descritor)
    finally:
        os.close(descritor)


if sys.platform == "win32":

    def sincronizar_diretorio(diretorio: Path) -> None:
        """No Windows, não há como abrir um diretório para o `fsync`: o NTFS grava o nome."""

else:

    def sincronizar_diretorio(diretorio: Path) -> None:
        """Grava a entrada do diretório (o nome novo do arquivo), como pede o POSIX."""
        descritor = os.open(diretorio, os.O_RDONLY)
        try:
            os.fsync(descritor)
        finally:
            os.close(descritor)


def substituir(destino: Path, escrever: Callable[[Path], object], *, com_copia: bool) -> None:
    """Grava `destino` por meio de `escrever(temporario)`, sem deixar meio arquivo no disco.

    Com `com_copia`, a versão anterior de `destino` vai antes para `destino.bak`, também de forma
    durável. Se algo falhar, os temporários somem e `destino` fica como estava.
    """
    temporario = _temporario(destino)
    copia_temporaria = _temporario(copia_de(destino))
    try:
        escrever(temporario)
        sincronizar(temporario)
        if com_copia and destino.exists():
            shutil.copyfile(destino, copia_temporaria)
            sincronizar(copia_temporaria)
            os.replace(copia_temporaria, copia_de(destino))
        os.replace(temporario, destino)
        sincronizar_diretorio(destino.parent)
    finally:
        temporario.unlink(missing_ok=True)
        copia_temporaria.unlink(missing_ok=True)


def substituir_texto(destino: Path, texto: str) -> None:
    """Grava um arquivo de texto UTF-8 de forma durável, sem cópia da versão anterior."""
    substituir(
        destino,
        lambda caminho: caminho.write_text(texto, encoding="utf-8", newline="\n"),
        com_copia=False,
    )


def copiar(origem: Path, destino: Path, *, com_copia: bool) -> None:
    """Copia `origem` sobre `destino` de forma durável."""
    substituir(destino, lambda caminho: shutil.copyfile(origem, caminho), com_copia=com_copia)
