# Bağımlılıklar derleme makinesinin kendi mimarisinde kurulur (ws saf JS).
FROM --platform=$BUILDPLATFORM node:26-alpine AS hazirlik
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-fund --no-audit && mkdir -p /veri

FROM node:26-alpine
ENV NODE_ENV=production TZ=Europe/Istanbul VERI=/data PORT=8080
WORKDIR /app
COPY --from=hazirlik /app/node_modules ./node_modules
COPY --chown=node:node --from=hazirlik /veri /data
COPY . .
USER node
EXPOSE 8080
HEALTHCHECK --interval=60s --timeout=5s CMD wget -qO- http://127.0.0.1:8080/saglik || exit 1
CMD ["node", "sunucu.js"]
