# BandUp frontend

Next.js 16 app. The v1 IELTS screens were removed in BAND-38; use
`git show 4346872:frontend/<path>` to look at one while porting. New screens follow
[design/](../design/README.md).

## Run locally

Fill the root `.env` as in the [auth README](../auth/README.md), then from the
repo root:

```bash
(cd frontend && bun install)
docker compose build migrate backend
docker compose -f compose.yml -f compose.dev.yml up -d --no-build proxy frontend
```

Open http://localhost:3000, or your `PROXY_PORT`. The dev server runs in Compose
behind the proxy and reloads on save. Do not open the dev server directly: Spring
and auth reject writes from any other origin. Set
`COMPOSE_FILE=compose.yml:compose.dev.yml` in `.env` to drop the `-f` flags.

## Structure

Same layout as [RoleCue](https://github.com/cog-forge/rolecue/tree/main/frontend).
Create a folder when it gets its first file.

| Path                     | Content                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------ |
| `src/app/`               | Routes only. Pages compose feature components. Groups: `(public)`, `(auth)`, `(workspace)` |
| `src/features/<domain>/` | Product code: `api/`, `components/`, `hooks/`, `schemas/`, `utils/`                        |
| `src/components/ui/`     | shadcn primitives                                                                          |
| `src/components/`        | Shared UI that knows no feature                                                            |
| `src/lib/api/`           | The Axios client for Spring, `ApiError` and the generated types                            |
| `src/i18n/`, `messages/` | Locale cookie and the Vietnamese and English text                                          |
| `src/lib/auth/`          | Server helper that tells whether the browser holds a session cookie                        |
| `src/lib/stores/`        | Zustand stores shared across features                                                      |
| `src/lib/`               | Other infrastructure: hooks, sanitizing, helpers                                           |
| `src/providers/`         | App-wide React context, and the query client with its retry and 401 rules                  |
| `src/config/`            | Site constants and routes                                                                  |
| `tests/unit/`            | Vitest, mirrors `src/`                                                                     |

- Shared code never imports from `features/`. A feature does not import another
  feature's internals.
- TanStack Query owns server data, React Hook Form and Zod own forms, Zustand
  holds only client state. Do not copy server data into a store.
- Icons come from `lucide-react`.

## Calling the API

- `src/lib/api/schema.d.ts` is generated. After `backend/openapi.json` changes, run
  `bun run api:types`. CI fails when the two disagree.
- Every failure is an `ApiError` with a `code`. Show it with `useErrorMessage()`.
  Use `toApiError(status, body, retryAfter)` for calls to the auth service.
- A 401 sets the session query to `null` and drops loaded data. Reads are retried
  only when the server is unreachable, writes never.

## Languages

- All text goes in `messages/vi.json` and `messages/en.json` with the same keys.
  Each Spring error code needs an `errors.<CODE>` text.
- The server reads only the `NEXT_LOCALE` cookie. `LocaleSync` makes the cookie
  follow the profile of a signed-in user.
- Call `router.refresh()` after sign-in and sign-out. Sign-out must also call
  `writeLocaleCookie(null)`, so a shared computer forgets the choice.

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
