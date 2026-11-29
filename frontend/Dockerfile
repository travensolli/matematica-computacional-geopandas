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

FROM nginx:1.27-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=construcao /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
