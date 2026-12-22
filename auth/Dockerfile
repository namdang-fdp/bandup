FROM oven/bun:1.4.5 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --ignore-scripts
COPY tsconfig.json ./
COPY src ./src
RUN bun run build && bun build src/migrate.ts --outdir=dist --target=bun --packages=external
FROM oven/bun:1.4.5 AS runtime
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --production --frozen-lockfile --ignore-scripts
COPY --from=build /app/dist ./dist
COPY migrations ./migrations
USER bun
EXPOSE 3001
HEALTHCHECK --interval=5s --timeout=4s --retries=10 CMD bun -e 'process.exit((await fetch("http://localhost:3001/readyz")).ok ? 0 : 1)'
CMD ["bun","dist/server.js"]
