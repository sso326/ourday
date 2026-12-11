# OUR DAY web app image (infrastructure-specification.md).
# build:   installs everything, runs `npm run build` -> dist/ (client, server, migrations, approved assets only)
# deps:    production node_modules only
# runtime: non-root, dist/ + production node_modules. HOST=0.0.0.0 is set only here,
#          inside the container (approved in infrastructure design [Q4]); the program default stays 127.0.0.1.

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.base.json tsconfig.json ./
COPY shared ./shared
COPY units ./units
COPY apps/web ./apps/web
COPY assets ./assets
RUN npm run build

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/dist ./dist
USER node
EXPOSE 8080
CMD ["node", "dist/main.js"]
