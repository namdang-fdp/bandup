# BAND-10 Backend Skeleton Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the v1 backend to `backend-legacy/` and stand up an empty Spring Boot 4 / Java 25 application in `backend/` that builds, passes `verify`, answers `/actuator/health`, and is the only backend CI and compose build.

**Architecture:** `git mv` isolates legacy with history. The new app is a minimal Maven project (web + actuator, Modulith BOM only). A test forbids references to legacy. CI gates the new app; compose builds it.

**Tech Stack:** Java 25, Spring Boot 4.2.1, Spring Modulith BOM 2.2.0, Maven wrapper 3.9.11, JUnit 5, Docker, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-21-band-10-backend-skeleton-design.md`

## Global Constraints

- Branch `feature/band-10-backend-skeleton`, one PR, English commit messages, each ending with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Push only to `origin` (the fork), and only when the owner asks. Never merge.
- `backend/AGENTS.md` stays at `backend/`. Nothing under `backend-legacy/` is edited except a new `backend-legacy/README.md`.
- New code under package `com.bandup`; artifact `com.bandup:backend`; `java.version` 25.
- No JPA, security, Flyway, JobRunr, ArchUnit, module packages (BAND-11/12/14).
- No secrets, `.env` files or AWS/CloudFront variables in Git or compose.
- Docs are Vietnamese; README, PR and commits are English.

## Review Focus

1. App starts with no env vars and no database (legacy needed `.env`): the smoke test sets nothing.
2. Only `/actuator/health` is exposed; `/actuator/env` and `/actuator/beans` return 404.
3. Health body leaks no details (no `components`).
4. The legacy guard actually fails on a planted offender, not just passes on a clean tree.
5. `mvnw` stays executable with LF endings, since CI runs `sh mvnw` and the Dockerfile runs `./mvnw`.

---

### Task 1: Isolate the legacy backend

**Files:**
- Move: `backend/*` → `backend-legacy/*` (all but `AGENTS.md`)
- Create: `backend-legacy/README.md`
- Keep: `backend/AGENTS.md`

**Produces:** an otherwise empty `backend/` holding only `AGENTS.md`; `backend-legacy/` with the full v1 tree.

- [ ] **Step 1: Move the tree.** `git mv backend backend-legacy`, then `mkdir backend && git mv backend-legacy/AGENTS.md backend/AGENTS.md`.
- [ ] **Step 2: Write `backend-legacy/README.md`** (English, 5 lines): read-only v1 reference, not built by CI or compose, removal gated by ADR-012, link to `../docs/adr/012-port.md`.
- [ ] **Step 3: Verify.** `git status --short | grep -v '^R '` lists only the new README. `git diff --cached -M --stat | tail -1` shows renames, no content change.
- [ ] **Step 4: Commit** `chore: move the v1 backend to backend-legacy (BAND-10)`.

---

### Task 2: New Spring Boot skeleton with health and legacy guard

**Files:**
- Create: `backend/pom.xml`, `backend/src/main/java/com/bandup/BandUpApplication.java`, `backend/src/main/resources/application.yml`
- Copy from legacy with `cp -p`: `mvnw`, `.mvn/`, `.gitattributes`, `.gitignore`, `.dockerignore`
- Test: `backend/src/test/java/com/bandup/HealthEndpointTest.java`, `backend/src/test/java/com/bandup/NoLegacyReferenceTest.java`

**Interfaces:** Produces `./mvnw verify` in `backend/`, jar named `backend-<version>.jar`, health at `GET /actuator/health`.

- [ ] **Step 1: Copy the wrapper and ignore files** (`cp -pr`), keep `distributionUrl` 3.9.11. Confirm `git ls-files -s backend/mvnw` shows mode `100755` after `git add`.
- [ ] **Step 2: Write `HealthEndpointTest`** — `@SpringBootTest(webEnvironment = RANDOM_PORT)`, port from `@Value("${local.server.port}")`, `java.net.http.HttpClient`. Tests:
  - `health_isUp`: GET `/actuator/health` → 200, body contains `"status":"UP"`.
  - `health_hasNoDetails`: body does not contain `components`.
  - `otherActuatorEndpoints_areNotExposed`: GET `/actuator/env` and `/actuator/beans` → 404.
- [ ] **Step 3: Write `NoLegacyReferenceTest`** — `static List<Path> offenders(Path root)` walks `src/`, `pom.xml`, `Dockerfile` under root and returns files containing `"com.project." + "Band_Up"` or `"backend-" + "legacy"` (strings split so this file never matches itself). Tests:
  - `backendTree_hasNoLegacyReferences`: `offenders(Path.of("."))` is empty.
  - `offenders_findsPlantedReference`: `@TempDir` with a `src/X.java` containing `import com.project.Band_Up.X;` → exactly that file returned.
- [ ] **Step 4: Run to see failure.** `cd backend && sh mvnw -B verify` → FAIL (no pom yet).
- [ ] **Step 5: Write `pom.xml`**: parent `spring-boot-starter-parent` 4.2.1; `com.bandup:backend:0.0.1-SNAPSHOT`; `java.version` 25; `dependencyManagement` imports `org.springframework.modulith:spring-modulith-bom:2.2.0`; dependencies `spring-boot-starter-web`, `spring-boot-starter-actuator`, `spring-boot-starter-test` (test); build plugin `spring-boot-maven-plugin`. If Boot 4 test classes need a separate starter, add only what compiles the tests.
- [ ] **Step 6: Write `BandUpApplication`** (`@SpringBootApplication`, `main`) and `application.yml`: `spring.application.name: bandup-backend`, `management.endpoints.web.exposure.include: health`, `management.endpoint.health.show-details: never`.
- [ ] **Step 7: Run** `sh mvnw -B verify` → PASS (5 tests). Then plant `com.project.Band_Up` in a scratch file under `src/`, confirm `backendTree_hasNoLegacyReferences` fails, remove the file.
- [ ] **Step 8: Commit** `feat(backend): add the Spring Boot 4 skeleton with health check (BAND-10)`.

---

### Task 3: Dockerfile and compose build the new backend

**Files:** Create `backend/Dockerfile`; modify `compose.yml`.

- [ ] **Step 1: Write `backend/Dockerfile`**, two stages: `eclipse-temurin:25-jdk-jammy` builds with `./mvnw -B package -DskipTests` (keep the `.m2` cache mount) and renames the jar to `app.jar`; `eclipse-temurin:25-jre-jammy` copies `app.jar`, runs as `appuser` (uid 10001, as in BAND-9), `WORKDIR /app`, `EXPOSE 8080`, `ENTRYPOINT ["java","-jar","app.jar"]`. Keep the BAND-9 HEALTHCHECK but request `http://127.0.0.1:8080/actuator/health` and `grep -q '"status":"UP"'`. Layered extraction is dropped on purpose (YAGNI; Boot 4 changed the layertools jarmode).
- [ ] **Step 2: Edit `compose.yml`** service `backend`: keep `image: ${REGISTRY}/band-up-backend:${BACKEND_TAG}`, add `build: ./backend`, keep the port mapping, delete `env_file`, all `environment` entries, the CloudFront volume and `depends_on`. Leave postgres, redis, frontend untouched.
- [ ] **Step 3: Verify.** `REGISTRY=r BACKEND_TAG=t FRONTEND_TAG=t PG_USER=u PG_PASS=p PG_DB=d docker compose config` succeeds and contains no `CLOUDFRONT`/`AWS`/`JWT`. If Docker is available: `docker build -t bandup-backend backend`, run it, wait for `docker inspect --format '{{.State.Health.Status}}'` = `healthy`. If Docker is missing, record that in the PR.
- [ ] **Step 4: Commit** `build: build the new backend image and drop legacy compose settings (BAND-10)`.

---

### Task 4: Gate the new backend in CI

**Files:** Modify `.github/workflows/ci.yml`.

- [ ] **Step 1: In job `backend`**, delete the `continue-on-error: true` line and the "Gate the new app in BAND-10" comment; rename the step to `Verify backend`.
- [ ] **Step 2: In job `changes`**, make `.github/workflows/ci.yml` also set `backend=true`.
- [ ] **Step 3: In job `checks`**, add `backend` to `needs`, an env `BACKEND: ${{ needs.backend.result }}` and `EXPECTED_BACKEND: ${{ needs.changes.outputs.backend == 'true' && 'success' || 'skipped' }}`, and the line `test "$BACKEND" = "$EXPECTED_BACKEND"`.
- [ ] **Step 4: Verify.** `python -I -c "import yaml,sys;yaml.safe_load(open('.github/workflows/ci.yml'))"` exits 0; run `actionlint` if installed. Real proof is the PR run.
- [ ] **Step 5: Commit** `ci: make the new backend check required (BAND-10)`.

---

### Task 5: Legacy endpoint inventory

**Files:** Create `docs/audit/legacy-endpoints.md`. The generator script lives in the scratchpad and is not committed.

- [ ] **Step 1: Write a one-off Python script** that reads `backend-legacy/src/main/java/**/controllers/*Controller.java`, takes the class-level `@RequestMapping` path as prefix, and for every method-level `@Get|Post|Put|Delete|Patch|RequestMapping` emits `HTTP method | full path | Controller.method`. Handle missing, empty and multi-value paths.
- [ ] **Step 2: Write the doc** (Vietnamese): header (BAND-10, legacy commit hash, "sinh một lần bằng script, không cập nhật tay"), one table per controller, and an empty column "Hành vi cần giữ / API mới" for the port tables of later tasks.
- [ ] **Step 3: Verify the count.** Row count must equal method-level mapping annotations, which is 152 minus class-level `@RequestMapping` uses (`grep -rhoE '@(Get|Post|Put|Delete|Patch)Mapping' | wc -l` = 152 for the verb annotations alone). Explain any difference in the doc.
- [ ] **Step 4: Commit** `docs(audit): list the legacy backend endpoints (BAND-10)`.

---

### Task 6: README, audit note and final verification

**Files:** Modify `README.md`, `docs/audit/backend.md`.

- [ ] **Step 1: README.** Layout table: `backend/` = v2 Spring skeleton; add `backend-legacy/` = read-only v1 reference. Replace the status block and "Running locally" with: `cd backend && ./mvnw verify`, `./mvnw spring-boot:run`, `curl localhost:8080/actuator/health`. Note the frontend still targets legacy endpoints until ports land.
- [ ] **Step 2: Audit note.** One line at the top of `docs/audit/backend.md`: paths now live under `backend-legacy/`.
- [ ] **Step 3: Check docs.** Every relative link and path touched by the diff exists (`git diff origin/main --name-only` plus a link grep); `git diff origin/main --stat` has no secrets or `.env`.
- [ ] **Step 4: Full verification.** `cd backend && sh mvnw -B verify`; `git status` clean; `git log --oneline origin/main..` lists the atomic commits.
- [ ] **Step 5: Commit** `docs: describe the v2 backend skeleton (BAND-10)`.
- [ ] **Step 6: Report** the results of every check and any skipped one in the final message. Do not push.
