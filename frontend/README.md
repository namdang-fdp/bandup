# BandUp frontend

Next.js 16 app. The current screens are transitional and will be replaced
([ADR-011](../docs/adr/011-web.md)).

## Run locally

```bash
bun install
bun run dev -p 3000
```

## Checks

| Command | What it checks |
|---|---|
| `bun run lint` | ESLint |
| `bun run check-types` | TypeScript |
| `bun run test` | Unit tests (Vitest) |
| `bun run build && bun run test:smoke` | Requests every page of the built standalone server |

Set `SMOKE_URL` to run the smoke test against a server that is already running,
such as a container.

## Rules for this code

- Render user or exam HTML only through `src/components/safe-html.tsx`. Lint
  rejects `dangerouslySetInnerHTML` elsewhere.
- `src/app/_admin` is not routed: the API cannot verify roles yet. BAND-19
  restores it behind a role check.
