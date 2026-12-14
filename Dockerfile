# syntax=docker/dockerfile:1.7

FROM node:24-slim AS build

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY artifacts/api-server/package.json artifacts/api-server/
COPY artifacts/mathquest-live/package.json artifacts/mathquest-live/
COPY lib/api-spec/package.json lib/api-spec/
COPY lib/api-client-react/package.json lib/api-client-react/
COPY lib/api-zod/package.json lib/api-zod/
COPY lib/quest-stories/package.json lib/quest-stories/
COPY scripts/package.json scripts/
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm run build

FROM node:24-slim AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV STATIC_DIR=/app/public

COPY --from=build /app/artifacts/api-server/dist ./dist
COPY --from=build /app/artifacts/mathquest-live/dist/public ./public

USER node
EXPOSE 3000

CMD ["node", "--enable-source-maps", "dist/index.mjs"]
