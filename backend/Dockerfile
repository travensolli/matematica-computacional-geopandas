# API do PRJ.15: Flask + GeoPandas servido pelo gunicorn.
FROM python:3.14-slim

# O uv instala exatamente as versões do uv.lock.
COPY --from=ghcr.io/astral-sh/uv:0.13.12 /uv /uvx /bin/

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_NO_CACHE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never

# Usuário sem privilégio que roda a API. O /dados nasce dele, e um volume novo herda o dono;
# volumes de antes desta imagem, com arquivos de root, são acertados pelo entrada.sh.
RUN groupadd --system --gid 10001 zoneamento \
 && useradd --system --uid 10001 --gid zoneamento --create-home --home-dir /home/zoneamento \
      --shell /usr/sbin/nologin zoneamento \
 && mkdir /dados \
 && chown zoneamento:zoneamento /dados

WORKDIR /app
# Dependências antes do código: mudar o código não reinstala o GeoPandas. Código e ambiente
# continuam de root: o usuário da API só os lê.
COPY pyproject.toml uv.lock README.md ./
RUN uv sync --locked --no-dev --extra prod --no-install-project
COPY src ./src
RUN uv sync --locked --no-dev --extra prod --no-editable
COPY dados/semente ./dados/semente
COPY --chmod=755 entrada.sh /usr/local/bin/entrada.sh

# O cadastro em uso fica num volume; a semente versionada o inicia na primeira execução.
ENV PATH="/app/.venv/bin:$PATH" \
    ZONEAMENTO_DADOS=/dados \
    ZONEAMENTO_SEMENTE=/app/dados/semente
VOLUME /dados
EXPOSE 8000

# 127.0.0.1, e não localhost, que pode resolver para IPv6.
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=6 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/saude')"
# Sem USER de propósito: o entrada.sh começa como root só para acertar o dono de /dados e troca
# para o usuário zoneamento antes do comando (docs/decisoes.md, "Contêineres sem root").
ENTRYPOINT ["entrada.sh"]

# Um único processo: as camadas vivem em memória e precisam ser as mesmas para toda requisição.
# O log de acesso leva o tempo de resposta e o id da requisição (X-Request-ID), o mesmo das
# linhas de log da aplicação.
CMD ["gunicorn", "--workers", "1", "--threads", "4", "--bind", "0.0.0.0:8000", \
     "--access-logfile", "-", \
     "--access-logformat", "%(h)s \"%(r)s\" %(s)s %(b)s %(M)sms id=%({x-request-id}o)s", \
     "zoneamento:create_app()"]
