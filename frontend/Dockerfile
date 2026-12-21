# Interface do PRJ.15: build do Vite servido pelo nginx, que também encaminha /api para a API.
FROM node:22-alpine AS construcao
ENV HUSKY=0
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY frontend/package.json frontend/
RUN pnpm install --frozen-lockfile
COPY frontend frontend
RUN pnpm --filter @zoneamento/web build

FROM nginx:1.31-alpine
# nginx sem root: escuta na 8080 (porta acima de 1024 não pede privilégio), grava o pid em /tmp
# e os temporários no cache, que passa a ser do usuário nginx. A diretiva user só vale com root.
RUN sed -i -e '/^user /d' -e 's,^pid .*,pid /tmp/nginx.pid;,' /etc/nginx/nginx.conf \
 && mkdir -p /var/cache/nginx \
 && chown -R nginx:nginx /var/cache/nginx
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=construcao /app/frontend/dist /usr/share/nginx/html
USER nginx
EXPOSE 8080

# O wget é o do BusyBox, que já vem no Alpine. A rota /saude não grava no log de acesso.
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/saude || exit 1
