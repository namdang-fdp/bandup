# BAND-14 Publication Registry and JobRunr Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Gate:** owner approved Q1–Q7 as proposed (2026-12-21).

**Goal:** Durable after-commit work. A rollback leaves nothing behind. A crash between enqueue and confirmation recovers without duplicates. A retried job has one effect. Permanent failures are visible.

**Architecture:** A technical `platform` schema holds `event_publication` (created by Flyway from Modulith's v2 DDL) and `jobrunr_*` (created by JobRunr's own migrator with `table-prefix: platform.`). The `platform` migration runs before the nine module schemas and before JobRunr and the registry start. Listeners enqueue jobs with stable UUID v5 IDs. Jobs write results only while the row is still `PENDING`. Recovery combines republish on restart with a recurring resubmit job.

**Tech Stack:** Java 25, Spring Boot 4.2.1, Spring Modulith 2.2.0 (`spring-modulith-starter-jdbc`), JobRunr 9.1.1 (`jobrunr-spring-boot-4-starter`), Flyway, PostgreSQL 18, Testcontainers.

**Spec:** `docs/superpowers/specs/2026-12-21-band-14-publication-registry-jobrunr-design.md`

## Global Constraints

- Branch `feature/band-14-publication-registry-jobrunr`, one PR, English atomic commits ending with the Co-Authored-By line. Push only to `origin` when the owner asks. Never merge.
- `ModuleMigrations.MODULES` stays at nine. No FK from `platform` into business schemas. No `ddl-auto`. Dashboard never on a public route.
- No business events or jobs in `src/main`. Fixtures live in test sources only.
- Run `spotless:apply` before every commit. `verify` must be green at every commit.
- Test-first: write each acceptance test, watch it fail for the right reason, then implement.

## Review Focus

1. The `platform` migration runs before JobRunr and the registry start (boot on an empty DB).
2. The restart test uses a second Spring context on the same database, not a mock.
3. The conditional `UPDATE … WHERE status = 'PENDING'` is the idempotency guarantee. The stable job ID is only the first layer.
4. Upgrading Modulith or JobRunr turns the drift test red.
5. The dashboard is off outside `dev` and bound to localhost.

---

### Task 1: Dependencies, `platform` schema and startup order

**Files:** `backend/pom.xml`, `application.yml`, `db/platform/V1__event_publication.sql`, `infrastructure/database/ModuleMigrations.java`, `MigrationConfiguration.java`, `BaselineSchemaTest.java`, new `database/PlatformSchemaTest.java`

- [ ] Add `spring-modulith-starter-jdbc` and `jobrunr-spring-boot-4-starter:9.1.1`. Confirm that the starter brings Awaitility for tests, or add it.
- [ ] Write `PlatformSchemaTest`. Boot on a fresh database, then assert that `platform` contains `event_publication`, `jobrunr_*` and Flyway history only. Adjust `BaselineSchemaTest`: the nine schemas still hold 63 tables, and only `platform` exists beside them.
- [ ] Add `ModuleMigrations.migratePlatform` (schema `platform`, own history, `createSchemas=true`) and call it first.
- [ ] Make JobRunr's `StorageProvider` and Modulith's `EventPublicationRepository` depend on the migration. Use Boot's database-initializer dependency mechanism, or `@DependsOn` if that does not cover third-party beans. Prove it with the empty-DB boot.
- [ ] Config: `spring.modulith.events.jdbc.schema=platform`, `schema-initialization.enabled=false`, `republish-outstanding-events-on-restart=true`, `completion-mode=delete`. JobRunr: `database.table-prefix=platform.`, `dashboard.enabled=false`, `background-job-server.enabled=true`.
- [ ] Commit: `build(backend): add the publication registry and JobRunr on a platform schema (BAND-14)`

### Task 2: Drift guard for library upgrades

**Files:** new `database/PlatformDriftTest.java`

- [ ] Assert that `db/platform/V1` matches the jar resource `org/springframework/modulith/events/jdbc/schemas/v2/schema-postgresql.sql`, ignoring the schema qualifier and whitespace.
- [ ] Assert that the applied JobRunr migrations in `platform.jobrunr_migrations` equal a pinned list (18 scripts in 9.1.1).
- [ ] Commit: `test(backend): fail when Modulith or JobRunr change their schema (BAND-14)`

### Task 3: Test fixture and acceptance 1 (rollback)

**Files:** test sources under `modules/practice/{event,event/listener,job}` and `service/impl`, `db/test/fixture/V1__fixture_task.sql`, new `events/RollbackTest.java`

- [ ] Fixture: `FixtureTaskRequestedEvent(UUID taskId)`, `FixtureTaskServiceImpl` (writes `PENDING` and publishes in one tx), `FixtureTaskListener` (`@ApplicationModuleListener`, enqueues with `UUID v5("fixture-task", taskId)`), `FixtureTaskJob` (conditional update).
- [ ] Test: the service throws after publishing, and afterwards there are 0 publications, 0 jobs and no row.
- [ ] Check that `ModulesTest` and `ArchitectureRulesTest` stay green with the fixture. If Modulith rejects it, move the fixture and record why.
- [ ] Commit: `test(backend): prove a rolled-back transaction schedules nothing (BAND-14)`

### Task 4: Acceptance 2 (restart between enqueue and confirmation)

**Files:** new `events/RestartRecoveryTest.java`

- [ ] Context A: a test switch makes the listener throw after `enqueue`. Close A while the publication is still incomplete.
- [ ] Context B on the same database: republish runs the listener again, and the duplicate enqueue is skipped. Assert 1 job, 1 effect and 0 incomplete publications.
- [ ] Commit: `test(backend): recover outstanding publications after a restart without duplicates (BAND-14)`

### Task 5: Acceptance 3 (retry has one effect)

**Files:** new `events/JobIdempotencyTest.java`

- [ ] The job writes its result and then throws on the first attempt. The JobRunr retry finds nothing to update. Assert `attempts >= 2` and that the result was written once.
- [ ] Variant: a new job with a fresh ID for a task that is already done changes nothing.
- [ ] Commit: `test(backend): keep job retries to a single effect (BAND-14)`

### Task 6: Acceptance 4 (permanent failure is visible) and resubmission

**Files:** `infrastructure/job/JobConfiguration.java`, `PublicationResubmitJob.java`, new `events/FailureVisibilityTest.java`

- [ ] Data error: the row becomes `FAILED` with a reason, the job SUCCEEDED, and nothing retries.
- [ ] Retries exhausted (`@Job(retries = 1)`): the job is `FAILED` in `platform.jobrunr_jobs`, and an ERROR log names the job id.
- [ ] A listener that always throws leaves its publication visible through `FailedEventPublications`. The recurring `PublicationResubmitJob` (every 5 min, older than 10 min, at most 5 attempts) retries it, and the publication stays failed after the limit.
- [ ] Commit: `feat(backend): resubmit stale publications and surface failed jobs (BAND-14)`

### Task 7: Existing tests, dev dashboard, docs

**Files:** `application.yml` (`dev` profile), `HealthEndpointTest`, `ApiContractTest`, `docs/adr/003-jobs.md`, `docs/adr/README.md`, `docs/architecture/database.md`, `docs/architecture/modules.md`, `backend/AGENTS.md`, `README.md`

- [ ] Disable the background server in context tests that do not need it. The dashboard is enabled only in `dev`, on `127.0.0.1`.
- [ ] Docs: ADR-003 Accepted with the recovery rule. `database.md` places the framework tables in `platform`. `AGENTS.md` adds the two-layer idempotency rule for jobs. README shows how to reach the dev dashboard.
- [ ] Run `verify`, check links and paths in the docs, review the staged diff.
- [ ] Commit: `docs: describe the publication registry, JobRunr and recovery rules (BAND-14)`

### Finish

- [ ] Move Kaneo BAND-14 to In Review with a summary comment (checks run, limits, open decisions).
- [ ] Open the PR only when the owner asks.
