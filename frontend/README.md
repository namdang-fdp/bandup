# BandUp frontend

Next.js 16 app. The v1 IELTS screens were removed in BAND-38; use
`git show 4346872:frontend/<path>` to look at one while porting. New screens follow
[design/](../design/README.md).

## Run locally

```bash
bun install
bun run dev -p 3000
```

## Structure

Same layout as [RoleCue](https://github.com/cog-forge/rolecue/tree/main/frontend).
Create a folder when it gets its first file.

| Path                     | Content                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------ |
| `src/app/`               | Routes only. Pages compose feature components. Groups: `(public)`, `(auth)`, `(workspace)` |
| `src/features/<domain>/` | Product code: `api/`, `components/`, `hooks/`, `schemas/`, `utils/`                        |
| `src/components/ui/`     | shadcn primitives                                                                          |
| `src/components/`        | Shared UI that knows no feature                                                            |
| `src/lib/api/`           | The Axios client. Only Spring calls go through it                                          |
| `src/lib/stores/`        | Zustand stores shared across features                                                      |
| `src/lib/`               | Other infrastructure: hooks, sanitizing, helpers                                           |
| `src/providers/`         | App-wide React context                                                                     |
| `src/config/`            | Site constants and routes                                                                  |
| `tests/unit/`            | Vitest, mirrors `src/`                                                                     |

- Shared code never imports from `features/`. A feature does not import another
  feature's internals.
- TanStack Query owns server data, React Hook Form and Zod own forms, Zustand
  holds only client state. Do not copy server data into a store.
- Icons come from `lucide-react`.

## Checks

| Command                               | What it checks                                     |
| ------------------------------------- | -------------------------------------------------- |
| `bun run lint`                        | ESLint                                             |
| `bun run check-types`                 | TypeScript                                         |
| `bun run test`                        | Unit tests (Vitest)                                |
| `bun run build && bun run test:smoke` | Requests every page of the built standalone server |

Set `SMOKE_URL` to run the smoke test against a server that is already running,
such as a container.

## Rules for this code

- Render user or exam HTML only through `src/components/safe-html.tsx`. Lint
  rejects `dangerouslySetInnerHTML` elsewhere.
- Admin routes need a role check on the server and in the API, not only a hidden
  menu ([ADR-011](../docs/adr/011-web.md)).
