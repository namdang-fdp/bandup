# BandUp

BandUp is an English exam practice platform. **v2 is being rebuilt as a
VSTEP-first study tool** (B1 to C1) that keeps the existing IELTS content and
supports both exams through an exam adapter. It started as an AWS internship
project (IELTS trial tests) and is now maintained as an independent project.

> **Status: work in progress.** The v2 backend skeleton exists in `backend/`
> (health check and the database schema). The code in `backend-legacy/` and `frontend/` is the v1
> implementation, which is being ported module by module and then removed. The
> frontend still calls v1 endpoints that the new backend does not serve yet.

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
| `backend/` | v2 Spring Boot skeleton (Java 25, Spring Boot 4) |
| `backend-legacy/` | Read-only v1 Spring Boot backend, kept only for comparison while porting |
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

Backend (needs JDK 25 and Docker; the tests start a throwaway Postgres 18):

```sh
cd backend
./mvnw verify            # build, run migrations on a clean Postgres 18, run the tests
```

Run the app against a local database. Put `PG_USER`, `PG_PASS`, `PG_DB`,
`JOBRUNR_DASHBOARD_USER` and `JOBRUNR_DASHBOARD_PASSWORD` in a git-ignored
`.env`, start Postgres, then start the backend with the `dev` profile (loads
sample data; never use it anywhere but your machine):

```sh
docker compose up -d postgres      # Postgres 18, empty; Flyway creates the schemas
cd backend
BANDUP_DB_URL=jdbc:postgresql://localhost:5432/$PG_DB BANDUP_DB_USER=$PG_USER BANDUP_DB_PASSWORD=$PG_PASS \
  JOBRUNR_DASHBOARD_USER=$JOBRUNR_DASHBOARD_USER JOBRUNR_DASHBOARD_PASSWORD=$JOBRUNR_DASHBOARD_PASSWORD \
  SPRING_PROFILES_ACTIVE=dev ./mvnw spring-boot:run
curl localhost:8080/actuator/health
```

The `dev` profile also starts the JobRunr dashboard at `localhost:8000/dashboard`,
behind the login above. Event publications and JobRunr tables live in the
`platform` schema.

Flyway migrates each module schema on startup. Postgres 18 stores data in a
different directory layout than 16, so a `pgdata` volume created by the old
Postgres 16 service must be removed (`docker compose down -v`) before the first start.

See the [Bruno contract checks](backend/bruno/README.md) for the test-only v1 endpoint and OpenAPI document.

The rest of the stack is not runnable yet.
