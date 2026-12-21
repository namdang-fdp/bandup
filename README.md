# BandUp

BandUp is an English exam practice platform. **v2 is being rebuilt as a
VSTEP-first study tool** (B1 to C1) that keeps the existing IELTS content and
supports both exams through an exam adapter. It started as an AWS internship
project (IELTS trial tests) and is now maintained as an independent project.

> **Status: work in progress.** v2 is being scaffolded and there is no way to
> run it locally yet. The code in `backend/` and `frontend/` is the v1
> implementation, which is being ported module by module and then removed.

## Target stack

| Part | Technology |
|---|---|
| Frontend | Next.js |
| Auth | Better Auth (standalone service) |
| Backend | Spring Boot 4, Java 25, modular monolith (Spring Modulith), Flyway, JobRunr, MapStruct |
| AI service | Python service with a provider layer and a usage-cost ledger (Microsoft Foundry, Azure Speech) |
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
| `backend/` | v1 Spring Boot backend, being replaced by the v2 skeleton |
| `frontend/` | v1 Next.js frontend, to be rewritten |
| `ai-services/` | v1 Python AI code, kept until the new ai-service exists |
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

Not available yet. This section will be filled in once the v2 backend
skeleton lands.

## Contributing

Work is tracked in a private task board. Branches are named by type
(`feat/`, `fix/`, `chore/`, `docs/`), every change goes through a pull request
into `main`, and commits follow Conventional Commits.
