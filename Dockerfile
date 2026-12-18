# Сборка сервера и браузерной игры на общем движке. Expo не требуется.
FROM node:22-alpine AS build
WORKDIR /app
COPY server/web/package*.json ./server/web/
RUN npm ci --prefix server/web --include=dev --no-fund --no-audit
COPY server ./server
COPY src/game ./src/game
COPY src/data ./src/data
COPY src/ui/hatch.ts ./src/ui/
COPY src/server ./src/server
COPY src/net/invite.ts src/net/api.ts ./src/net/
RUN npm --prefix server/web run build:all

FROM node:22-alpine
WORKDIR /app
COPY --from=build /app/server/dist ./dist
COPY server/public ./public
ENV PORT=8080
EXPOSE 8080
CMD ["node", "dist/server/server.js"]
