FROM oven/bun:1.4.5 AS installer

WORKDIR /app

COPY package.json bun.lock ./

RUN bun install --frozen-lockfile

FROM node:24-bookworm-slim AS builder

WORKDIR /app

COPY --from=installer /app/node_modules ./node_modules
COPY package.json ./

COPY . .

ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

FROM oven/bun:1.4.5 AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/package.json ./package.json

# Next.js keeps cached responses here. Everything else stays read-only to the app.
RUN mkdir -p .next/cache && chown bun:bun .next/cache

USER bun

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD ["bun", "-e", "const r = await fetch('http://127.0.0.1:' + process.env.PORT + '/', { method: 'HEAD', redirect: 'manual' }); process.exit(r.ok ? 0 : 1)"]

ENTRYPOINT ["bun", "run", "server.js"]
