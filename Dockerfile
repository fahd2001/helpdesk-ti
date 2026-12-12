# Étape 1 : installation et build
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci
COPY . .
RUN npm run build

# Étape 2 : image finale, sans les outils de développement
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --omit=dev -w @helpdesk/api
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/web/dist apps/web/dist
WORKDIR /app/apps/api
ENV PORT=4000 DB_FILE=/data/helpdesk.db STATIC_DIR=/app/apps/web/dist
RUN mkdir /data && chown node:node /data
VOLUME /data
EXPOSE 4000
USER node
CMD ["node", "dist/server.js"]
