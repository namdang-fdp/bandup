# BandUp

BandUp is an English exam practice platform. **v2 is being rebuilt as a
VSTEP-first study tool** (B1 to C1) that keeps the existing IELTS content and
supports both exams through an exam adapter. It started as an AWS internship
project (IELTS trial tests) and is now maintained as an independent project.

> **Status: work in progress.** The v2 backend skeleton exists in `backend/`
> (health, database schema and session verification). `frontend/` holds the v2
> structure and a placeholder page; the v1 screens were removed in BAND-38. The code in
> `backend-legacy/` is the v1 implementation, which is being ported module by module and then removed.

## Target stack

| Part | Technology |
|---|---|
| Frontend | Next.js |
| Auth | Better Auth (standalone service) |
| Backend | Spring Boot 4, Java 25, modular monolith (Spring Modulith), Flyway, JobRunr, MapStruct |
| AI service | Python service with a provider layer and a usage-cost ledger (Microsoft Foundry, Groq, Cloudflare Workers AI, Amazon Transcribe, Azure Speech) |
| Data | PostgreSQL, Redis, MinIO |
| Delivery | GitHub Actions, GHCR, GitOps with doco-cd, SOPS-encrypted secrets, Cloudflare Tunnel |

## Architecture

```mermaid
flowchart LR
    web[Frontend] --> api[Backend API]
    web --> auth[Better Auth]
    api --> db[(PostgreSQL)]
    api --> redis[(Redis)]
    api --> s3[(MinIO)]
    api --> ai[AI service]
```

The backend is one deployable application whose module boundaries are checked
by tests. See [`docs/architecture/modules.md`](docs/architecture/modules.md).

## Repository layout

| Path | Content |
|---|---|
| [auth/](auth/README.md) | Better Auth, provider callbacks, MFA and auth migrations |
| `backend/` | v2 Spring Boot skeleton (Java 25, Spring Boot 4) |
| `backend-legacy/` | Read-only v1 Spring Boot backend, kept only for comparison while porting |
| [frontend/](frontend/README.md) | v2 Next.js app: structure and shared UI, screens to come |
| [ai-service/](ai-service/README.md) | Python AI service: provider layer and cost ledger, with a fake provider for now |
| [design/](design/README.md) | UI reference: screens, tokens, logo and mascot (written in Vietnamese) |
| `docs/` | Design, database design and audits (written in Vietnamese) |
| `tools/` | Developer tooling, such as the ER diagram generator |

The v1 AWS Terraform and Lambda sources were removed in BAND-9. Their
history is available via `git log -- aws-infrastructure/`.

## Documentation

- [v2 design](docs/superpowers/specs/2026-12-19-bandup-v2-vstep-design.md)
- [Backend modules](docs/architecture/modules.md)
- [Database design](docs/architecture/database.md)
- Audits: [backend](docs/audit/backend.md), [frontend](docs/audit/frontend.md), [AI and infrastructure](docs/audit/ai-and-infra.md)

## Running locally

Backend (needs JDK 25 and Docker; the tests start a throwaway Postgres 18):

```sh
cd backend
./mvnw verify            # build, run migrations on a clean Postgres 18, run the tests
```

For the web app, see [frontend](frontend/README.md). For local sign-in, see the
[auth stack instructions](auth/README.md). The
Compose provisioner separates Spring and auth database privileges. Reserve
PG_USER for bootstrap only. Keep existing volumes and back up before upgrading.

For file storage, set `MINIO_ROOT_PASSWORD` and `STORAGE_SECRET_KEY` in `.env`
and run `docker compose up -d minio-provision`. It starts MinIO and creates the
private bucket, the application user and the cleanup rule. Browsers reach files
at `http://media.localhost:3000` through the proxy (or your `PROXY_PORT`).

Event publications and JobRunr tables live in the `platform` schema.

See the [Bruno contract checks](backend/bruno/README.md) for the test-only v1 endpoint and OpenAPI document.

## License

Copyright (c) 2025-2026 The BandUp authors. All rights reserved. This is not an
open source project, see [LICENSE](LICENSE).
