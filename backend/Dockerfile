# API do PRJ.15: Flask + GeoPandas servido pelo gunicorn.
FROM python:3.14-slim

# O uv instala exatamente as versões do uv.lock.
COPY --from=ghcr.io/astral-sh/uv:0.13.12 /uv /uvx /bin/

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_NO_CACHE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never

WORKDIR /app
# Dependências antes do código: mudar o código não reinstala o GeoPandas.
COPY pyproject.toml uv.lock README.md ./
RUN uv sync --locked --no-dev --extra prod --no-install-project
COPY src ./src
RUN uv sync --locked --no-dev --extra prod --no-editable
COPY dados/semente ./dados/semente

# O cadastro em uso fica num volume; a semente versionada o inicia na primeira execução.
ENV PATH="/app/.venv/bin:$PATH" \
    ZONEAMENTO_DADOS=/dados \
    ZONEAMENTO_SEMENTE=/app/dados/semente
VOLUME /dados
EXPOSE 8000

# 127.0.0.1, e não localhost, que pode resolver para IPv6.
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=6 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/saude')"

# Um único processo: as camadas vivem em memória e precisam ser as mesmas para toda requisição.
# O log de acesso leva o tempo de resposta e o id da requisição (X-Request-ID), o mesmo das
# linhas de log da aplicação.
CMD ["gunicorn", "--workers", "1", "--threads", "4", "--bind", "0.0.0.0:8000", \
     "--access-logfile", "-", \
     "--access-logformat", "%(h)s \"%(r)s\" %(s)s %(b)s %(M)sms id=%({x-request-id}o)s", \
     "zoneamento:create_app()"]
