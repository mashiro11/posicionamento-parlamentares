# Node 16: o react-scripts 4 não funciona com Node 17+ sem --openssl-legacy-provider

# ---------- Dependências (compartilhadas por dev e build) ----------
FROM node:16-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund || npm install --no-audit --no-fund

# ---------- Desenvolvimento: servidor do React com hot reload ----------
# O código (src/ e public/) é montado pelo docker-compose, não copiado.
FROM deps AS dev
# Volumes montados do Windows/macOS não geram eventos de arquivo dentro do
# container: o watcher precisa verificar as mudanças por polling.
ENV PUBLIC_URL=/ \
    BROWSER=none \
    FAST_REFRESH=true \
    CHOKIDAR_USEPOLLING=true \
    CHOKIDAR_INTERVAL=1000 \
    WATCHPACK_POLLING=true
EXPOSE 3000
CMD ["npm", "start"]

# ---------- Build de produção ----------
FROM deps AS build
COPY public ./public
COPY src ./src
# O "homepage" do package.json aponta para o GitHub Pages (/posicionamento-parlamentares/).
# No container a aplicação é servida na raiz, então sobrescrevemos o caminho público.
ARG PUBLIC_URL=/
ENV PUBLIC_URL=${PUBLIC_URL} \
    GENERATE_SOURCEMAP=false \
    NODE_OPTIONS=--max-old-space-size=4096
RUN npm run build

# ---------- Produção: nginx servindo os arquivos estáticos ----------
FROM nginx:1.27-alpine AS prod
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -qO- http://localhost/ >/dev/null || exit 1
