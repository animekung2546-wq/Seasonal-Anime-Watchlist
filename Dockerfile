FROM node:20-bookworm-slim AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:20-bookworm-slim AS runtime

ENV NODE_ENV=production \
    DATABASE_PATH=/data/anime.sqlite \
    PORT=3000

WORKDIR /app
RUN groupadd --system --gid 1001 nextjs \
    && useradd --system --uid 1001 --gid nextjs nextjs \
    && mkdir -p /data /backups \
    && chown nextjs:nextjs /data /backups

COPY --from=build --chown=nextjs:nextjs /app/.next ./.next
COPY --from=build --chown=nextjs:nextjs /app/public ./public
COPY --from=build --chown=nextjs:nextjs /app/node_modules ./node_modules
COPY --from=build --chown=nextjs:nextjs /app/package.json /app/package-lock.json ./
COPY --from=build --chown=nextjs:nextjs /app/next.config.ts ./next.config.ts
COPY --from=build --chown=nextjs:nextjs /app/scripts ./scripts
COPY --from=build --chown=nextjs:nextjs /app/lib ./lib

USER nextjs
EXPOSE 3000
VOLUME ["/data", "/backups"]

CMD ["sh", "-c", "npm run db:migrate && exec node node_modules/next/dist/bin/next start"]
