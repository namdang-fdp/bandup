# Spring backend v2

Apply [repository rules](../AGENTS.md). This file belongs in the new backend/ when moving legacy sources. Use Java 25, Spring Boot 4 and Spring Modulith 2. Follow the [package tree and dependency matrix](../docs/architecture/modules.md).

Under com.bandup.modules.<module> declare package-info.java, expose api/ interfaces with api/dto records and public event/ records. Keep event/listener, controller, dto/request, dto/response, service/impl, entity, repository, mapper, enumType, policy, job and exception internal. Use MapStruct. Only practice (attempt, scoring, speaking, mockexam, listening) and content (catalog, review, importing, generation, topic, lesson) have slices. Cross slices via service interfaces. Reading sibling entities and using sibling `dto` and `enumType` types is allowed within the module; sibling repositories and policies are not. Adding slices requires a design and test change.

Call lower layers synchronously via API only. Coordinate peers and upward flows with durable events and idempotent @ApplicationModuleListener handlers after commit. Keep transactions local. Use JobRunr for retryable work outside request transactions. A listener enqueues with `JobIds.stable(kind, businessId)`; a job reads by ID outside any transaction, calls the remote service, then writes its result in a short transaction with `WHERE status = 'PENDING'` (the real duplicate guard, since JobRunr purges finished jobs). Record data errors as a failed status with a reason and return; throw only for transient errors. Use Flyway per schema and ID references across modules. Never enable automatic DDL updates.

## Two backends during a release

A release starts the next backend while this one serves (BAND-133, [ADR-009](../docs/adr/009-delivery.md)). The waiting one answers requests, but must not change data on its own:

- Work at startup belongs in a listener of `WorkStarted`, or in `RealtimeScheduler.first` for a clock, never in `@PostConstruct` or `ApplicationReadyEvent`. `SideTest` compares the whole database before and after a backend started to wait.
- Repeat work with JobRunr or `RealtimeScheduler.every`. Both rest until this side works. Do not use `@Scheduled`.
- What a socket or a clock keeps in memory is built again from the database when the other side takes over.
- Read a table of switches or settings by the names this version knows (`findAllById`), because the next version may have added rows.
- Migrations only add, see "Two versions, one database" in the [repository rules](../AGENTS.md). `ModuleMigrations` sets the `lock_timeout`.
- Keys of a Redis cache carry a version number, so that two versions never read each other's shape.

## Lombok and constructor injection

- For stateless controllers, service implementations, infrastructure adapters, helpers, event listeners, jobs and policies with injected dependencies, put `@RequiredArgsConstructor` and `@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)` on the class. Declare dependencies without repeating `private final`. Keep explicit constructors when validation or custom initialization is required.
- Use the same convention on configuration classes when all instance fields are immutable dependencies. Keep field defaults local to each class. Do not enable project-wide defaults in `lombok.config`.
- Do not use `@FieldDefaults` on JPA entities. `@RequiredArgsConstructor` is allowed there for `@NonNull` fields, next to a protected `@NoArgsConstructor` for JPA. Use Java records for DTOs, requests, responses and public events.

## Formatting and imports

- Run `sh mvnw spotless:apply` before committing. `mvnw verify` fails when Spotless (google-java-format AOSP, import groups: static, `com.bandup`, `jakarta`, `lombok`, `org`, `tools`, `java`, `javax`) or Checkstyle reports a violation.
- Import types instead of writing fully qualified names in code; only a real name clash may stay qualified (for example the swagger `ApiResponse` next to `com.bandup.common.response.ApiResponse`). Do not use star imports.

## Architecture tests

Run ApplicationModules.of(...).verify() and assert discovery of all thirteen modules. Give each ArchUnit rule a because(...) clause.

1. Cross-module imports target only api.. or direct event records, never event.listener.
2. Controllers call services only and never accept or return entities.
3. Entities stay internal and out of api, event and DTO signatures.
4. Only service.impl and job within the same module and slice access its repositories.
5. Place listeners in event.listener, jobs in job and mappers in mapper.
6. Route RedisTemplate, RestTemplate/RestClient, S3/MinIO, payOS and email SDK access through infrastructure.
7. Enforce suffixes Controller, Service, ServiceImpl, Repository, Mapper, Request, Response, Event, Listener, Job and Policy for their respective roles.
8. Neither common nor infrastructure imports modules.
9. Every route has @PreAuthorize, on the method or its controller.

## API and storage

- Configure Spring API versioning centrally for /api/v1. Use camelCase JSON, `{success:true,data,meta?}` or `{success:false,error:{code,message,details?}}`. Map module ErrorCode enums through ApiException and GlobalExceptionHandler. Use appropriate HTTP statuses and stable codes for translation. Never leak stack traces or answer keys.
- Deny by default. `SecurityConfiguration` asks for a session on all of /api/v1 and denies everything else, so do not list new routes there; only a public route needs its own line. Two public writes also skip the Origin and CSRF checks, each by its exact path: the payOS webhook, whose body is signed, and turning reminders off, whose token can do nothing else. Scripts and agents use a token instead of a session; `TokenFilter` accepts it on /api/v1/intake/** and /api/v1/mcp only, and the latter takes nothing else ([ADR-002](../docs/adr/002-session.md)). Enforce RBAC with @PreAuthorize and resource ownership. Test anonymous, forbidden and allowed requests. Document module tags, summaries, descriptions, parameters, bodies and errors in springdoc. Commit a Bruno example for every route in `../bruno/<module>/`.
- `SessionFilter` limits every /api/v1 request per user, and per client address when there is no session (`bandup.rate-limit` in application.yml). For a costly action declare one more `RateLimit` in the service and call `RateLimiter.check` after the permission checks.
- The frontend generates its types from [openapi.json](openapi.json). After changing an endpoint or DTO run `sh mvnw test -Dtest=OpenApiSpecTest -Dopenapi.write=true`, then `bun run api:types` in `frontend/`. Mark a response field that can be null with `@Schema(types = {"string", "null"})`.
- Store files through `ObjectStorage` ([ADR-006](../docs/adr/006-storage.md)). Declare one `UploadPolicy` per purpose in the module. Check access before every `presignRead`, since the adapter cannot. Call `promote` outside a database transaction, then save the returned `media/` key, and `delete` that object if the save fails. Delete replaced files only after commit. Never store or log `tmp/` keys, signed URLs or form fields.
- Use Spring Cache only after measuring. Declare names and TTL per module, cache DTOs only, evict on writes and invalidate across modules via events. Inject typed helpers for other Redis operations. Require bandup: prefix and TTL for every key.
- CI splits the test classes over four machines, so a class must not depend on another one having run before it. Tests that wait for a JobRunr job import `com.bandup.FastJobPolling`; `CatalogApiTestBase` and the bases on it already do.
- Run Maven verify with architecture, migration and behavior tests before PR. Record any skipped checks.
