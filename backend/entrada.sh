#!/bin/sh
# Ponto de entrada do contêiner da API.
#
# O contêiner começa como root só para acertar o dono do cadastro e troca para o usuário
# zoneamento, sem privilégio, antes de rodar o comando. Volumes criados antes desta imagem têm
# arquivos de root, porque a API rodava como root; o find muda só o que não for do usuário, então
# a partir da segunda subida ele não altera nada. Sem root (user: no Compose, runAsUser no
# Kubernetes), o comando roda direto com o usuário que o orquestrador escolheu.
set -eu

DADOS="${ZONEAMENTO_DADOS:-/dados}"

if [ "$(id -u)" = "0" ]; then
  mkdir -p "$DADOS"
  find "$DADOS" \( ! -user zoneamento -o ! -group zoneamento \) \
    -exec chown -h zoneamento:zoneamento {} +
  export HOME=/home/zoneamento
  # setpriv (util-linux) troca usuário e grupo e zera os grupos extras; sem keep-caps, a troca de
  # uid descarta as capabilities de root.
  exec setpriv --reuid=zoneamento --regid=zoneamento --clear-groups -- "$@"
fi

exec "$@"
