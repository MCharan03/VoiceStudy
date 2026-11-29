# VoiceStudy production image: Express API + built SPA + SQLite on a mounted volume.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
ENV DATABASE_PATH=/app/server/data/voicestudy.db
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/client ./client
COPY --from=build /app/tsconfig.json ./tsconfig.json
RUN mkdir -p /app/server/data
EXPOSE 3001
VOLUME ["/app/server/data"]
CMD ["npx", "tsx", "server/src/index.ts"]
