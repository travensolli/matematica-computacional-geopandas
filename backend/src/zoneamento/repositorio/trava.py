"""Trava de arquivo no diretório de dados: um processo de cada vez abre o cadastro.

As camadas vivem na memória de quem as abriu. Se dois processos abrissem o mesmo diretório, a
gravação de um desfaria a do outro em silêncio, como o `flask semear --reset` rodado com o
servidor no ar. A trava é do sistema operacional (`fcntl.flock` em POSIX, `msvcrt.locking` no
Windows) e some sozinha quando o processo termina, mesmo morto à força: não sobra trava velha.

Dentro do mesmo processo, um registro de diretórios travados faz a segunda abertura falhar do
mesmo jeito nos dois sistemas (o `flock` do Linux também recusaria; o `lockf` não).
"""

import os
import sys
import threading
import time
from pathlib import Path

from zoneamento.servicos.porta import RepositorioIndisponivel

#: Nome do arquivo de trava, dentro do diretório de dados.
ARQUIVO_TRAVA = ".trava"
#: Intervalo entre as tentativas enquanto se espera a trava, em segundos.
INTERVALO = 0.1

_registro = threading.Lock()
_travados: set[str] = set()


if sys.platform == "win32":
    import msvcrt

    def _travar(descritor: int) -> None:
        os.lseek(descritor, 0, os.SEEK_SET)
        msvcrt.locking(descritor, msvcrt.LK_NBLCK, 1)

    def _destravar(descritor: int) -> None:
        os.lseek(descritor, 0, os.SEEK_SET)
        msvcrt.locking(descritor, msvcrt.LK_UNLCK, 1)

else:
    import fcntl

    def _travar(descritor: int) -> None:
        fcntl.flock(descritor, fcntl.LOCK_EX | fcntl.LOCK_NB)

    def _destravar(descritor: int) -> None:
        fcntl.flock(descritor, fcntl.LOCK_UN)


def mensagem_em_uso(diretorio: Path) -> str:
    """O que dizer a quem tentou abrir um cadastro já aberto."""
    return (
        f"O cadastro em {diretorio} já está aberto por outro processo, provavelmente o "
        "servidor. Pare o servidor e tente de novo."
    )


class TravaDeArquivo:
    """A trava exclusiva de um diretório de dados."""

    def __init__(self, diretorio: Path) -> None:
        self.diretorio = diretorio
        self.caminho = diretorio / ARQUIVO_TRAVA
        self._descritor: int | None = None
        self._chave = str(diretorio.resolve())

    @property
    def adquirida(self) -> bool:
        return self._descritor is not None

    def adquirir(self, espera: float = 0.0) -> None:
        """Trava o diretório, tentando por até `espera` segundos.

        Levanta RepositorioIndisponivel se outro processo, ou outro repositório deste processo,
        mantiver a trava até o fim da espera.
        """
        if self.adquirida:
            return
        limite = time.monotonic() + espera
        while not self._tentar():
            if time.monotonic() >= limite:
                raise RepositorioIndisponivel(mensagem_em_uso(self.diretorio))
            time.sleep(INTERVALO)

    def _tentar(self) -> bool:
        with _registro:
            if self._chave in _travados:
                return False
            descritor = os.open(self.caminho, os.O_RDWR | os.O_CREAT, 0o644)
            try:
                _travar(descritor)
            except OSError:
                os.close(descritor)
                return False
            _travados.add(self._chave)
            self._descritor = descritor
            return True

    def liberar(self) -> None:
        """Solta a trava. Chamar de novo não faz nada."""
        with _registro:
            if self._descritor is None:
                return
            try:
                _destravar(self._descritor)
            except OSError:
                pass  # fechar o descritor solta a trava do mesmo jeito
            finally:
                os.close(self._descritor)
                self._descritor = None
                _travados.discard(self._chave)
