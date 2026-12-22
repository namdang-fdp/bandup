# BAND-15 MinIO Storage and Presigned Access Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Gate:** owner approved Q1–Q8 as proposed (2026-12-22), inline execution.

**Goal:** Browsers upload to and read from a private MinIO bucket through short-lived signatures, and modules receive one stable object key to store.

**Architecture:** One adapter, `ObjectStorage`, in `infrastructure/storage`. Uploads land under `tmp/<purpose>/<ownerId>/` through a signed POST form; `promote` checks the real object and copies it to an immutable `media/<purpose>/<uuid>` key. MinIO lifecycle expires `tmp/`. Caddy exposes only the bucket path on `media.localhost`.

**Tech Stack:** Java 25, Spring Boot 4.2.1, MinIO Java SDK 9.0.4, Testcontainers 2.0.5, Caddy 2.10.2.

**Spec:** `docs/superpowers/specs/2026-12-22-band-15-minio-presign-design.md`

## Global Constraints

- Branch `feature/band-15-minio-presign`, one PR, atomic English commits ending with the Co-Authored-By line. Push only to `origin` when the owner asks. Never merge.
- Dependencies: `io.minio:minio:9.0.4` and `com.squareup.okhttp3:okhttp-jvm:5.5.1` only.
- MinIO image: `pgsty/minio:RELEASE.2026-08-04T00-00-00Z@sha256:b6bfe7239bfc83fb90d31612d9704d86039dd714f7904b3f1ad68f211e602372`.
- Bucket `bandup-media`. Upload form lifetime 10 minutes. Read lifetime at most 1 hour. `tmp/` expires after 1 day.
- No controller, table, migration or frontend change. Never log signed URLs, form fields or secrets.
- Lombok and formatting rules of `backend/AGENTS.md`. Run `sh mvnw spotless:apply` before each commit.
- All commands run from `backend/` unless stated otherwise.

## Review Focus

1. A `MediaRecorder` type such as `audio/webm;codecs=opus` must upload, not fail (Task 2).
2. Double-clicking "submit" promotes twice: both calls succeed with different keys (Task 3).
3. A crafted key with `..`, extra segments or another user's ID is refused before any MinIO call (Task 3).
4. MinIO down or unconfigured gives `STORAGE_UNAVAILABLE`, and the application still boots (Tasks 1 and 3).
5. Deleting an object that is already gone succeeds (Task 3).

---

### Task 1: Private bucket, provisioning and media host

**Files:**
- Create: `backend/storage/provision.sh`, `backend/storage/policy.json`
- Create: `backend/src/test/java/com/bandup/infrastructure/storage/StorageStack.java`, `StorageProvisionTest.java`
- Modify: `auth/Caddyfile`, `compose.yml`, `.env.example`, `.github/workflows/ci.yml`, `backend/pom.xml`

**Interfaces:**
- Produces: `StorageStack` (test, package-private, one shared stack per run, like `PostgresTestBase`):
  - `static String endpoint()`: MinIO's mapped URL
  - `static String publicUrl()`: `http://media.localhost:<mapped Caddy port>`
  - `static final String ACCESS_KEY`, `SECRET_KEY`: random per run
  - `static OkHttpClient http()`: client whose `Dns` maps `media.localhost` to `127.0.0.1`, so CI does not depend on the host resolver
  - `static String provision()`: runs the script, returns stdout, throws on a non-zero exit
- Script inputs: `MINIO_URL`, `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`.

- [ ] **Step 1: Add both dependencies to `pom.xml`.** Comment on `okhttp-jvm`: Maven resolves the SDK's `okhttp` 5 to an empty jar. Run `sh mvnw -q test-compile`. Expected: success.
- [ ] **Step 2: Write `StorageStack`.** `GenericContainer` for MinIO (`server /data`, wait on `/minio/health/ready`) with alias `minio`, and for Caddy mounting the repo's real `../auth/Caddyfile`, on one Testcontainers network. Copy `backend/storage/` into the MinIO container and run the script there; the image includes `mc`.
- [ ] **Step 3: Write the failing `StorageProvisionTest`.**
  - `provisioningTwiceKeepsOneCleanupRule`: call `provision()` again, export the lifecycle with `mc ilm rule export`, assert exactly one rule: enabled, prefix `tmp/`, 1 day.
  - `appUserCannotCreateAnotherBucket`: `makeBucket("other")` with the app keys throws `ErrorResponseException` with code `AccessDenied`.
  - `proxyExposesOnlyTheBucket`: through `publicUrl()`, `/` and `/minio/admin/v3/info` return 404; unsigned `/bandup-media` and `/bandup-media/media/x` return 403.
- [ ] **Step 4: Run it.** `sh mvnw test -Dtest=StorageProvisionTest`. Expected: FAIL, the script is missing.
- [ ] **Step 5: Write `policy.json` and `provision.sh`.** Policy: `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject` on `arn:aws:s3:::bandup-media/*`. Script: `set -eu`, `mc alias set`, `mc mb --ignore-existing`, `mc admin policy create`, `mc admin user add`, `mc admin policy attach`, `mc ilm import` with rule `expire-uploads`. All of these were safe to repeat in the trial run. Substitute `STORAGE_BUCKET` into the policy ARN.
- [ ] **Step 6: Add the media site to `auth/Caddyfile`**, above the `:3000` block. Caddy keeps the original `Host`, which the signature needs.

```caddyfile
http://media.localhost:3000 {
  @bucket path /bandup-media /bandup-media/*
  handle @bucket {
    reverse_proxy minio:9000
  }
  handle {
    respond 404
  }
}
```

- [ ] **Step 7: Run `sh mvnw test -Dtest=StorageProvisionTest`.** Expected: PASS.
- [ ] **Step 8: Extend `compose.yml` and `.env.example`.**
  - `minio`: pinned image, `server /data --console-address :9001`, ports `127.0.0.1:${MINIO_PORT:-9000}:9000` and `127.0.0.1:${MINIO_CONSOLE_PORT:-9001}:9001`, volume `miniodata` named `${MINIO_VOL:-miniodata}`, healthcheck on `/minio/health/ready`.
  - `minio-provision`: same image, waits for `minio` healthy, mounts `backend/storage`, runs the script once.
  - `backend` environment: `STORAGE_ENDPOINT=http://minio:9000`, `STORAGE_PUBLIC_URL=http://media.localhost:${PROXY_PORT:-3000}`, `STORAGE_ACCESS_KEY=bandup`, `STORAGE_SECRET_KEY=${STORAGE_SECRET_KEY:-}`.
  - `.env.example`: `MINIO_ROOT_PASSWORD=` and `STORAGE_SECRET_KEY=`; the comment now says five different values.
  - Neither `backend` nor `proxy` depends on MinIO, and no variable uses `:?`. `auth/tests/stack.sh` starts only `proxy` with an empty env file, so it must keep working unchanged.
- [ ] **Step 9: Make CI run the backend job when `auth/Caddyfile` changes.** In the `changes` job, add `auth/Caddyfile) auth=true; backend=true ;;` before the `auth/*` case.
- [ ] **Step 10: Check Compose.** Append random values for the two new secrets and a worktree-specific `MINIO_VOL` to the ignored `.env` without printing them. From the repo root run `docker compose config --quiet`, then `docker compose up -d minio-provision`. Expected: `minio` healthy, `minio-provision` exits 0.
- [ ] **Step 11: Commit** as two commits: `build(storage): provision a private MinIO bucket for local use and tests (BAND-15)` and `feat(storage): expose the media bucket through the local proxy (BAND-15)`. Each must pass its own checks; put `proxyExposesOnlyTheBucket` in the second.

### Task 2: Signed uploads

**Files:**
- Create: `ObjectStorage.java`, `UploadPolicy.java`, `StorageConfiguration.java`, `StorageProperties.java` in `backend/src/main/java/com/bandup/infrastructure/storage/`
- Modify: `common/exception/CommonError.java`, `application.yml`
- Test: `backend/src/test/java/com/bandup/infrastructure/storage/ObjectStorageTest.java`

**Interfaces:**
- Consumes: `StorageStack`.
- Produces:
  - `record UploadPolicy(String purpose, Set<String> contentTypes, long maxBytes)`: the constructor throws `IllegalArgumentException` unless purpose matches `[a-z][a-z-]*`, types are not empty and `maxBytes > 0`.
  - `record StorageProperties(String endpoint, String publicUrl, String bucket, String accessKey, String secretKey)`, prefix `bandup.storage`.
  - Beans `MinioClient storageClient` (internal endpoint) and `MinioClient storageSigner` (public URL), both with region `us-east-1`. With blank keys, build them without credentials, because the SDK rejects empty strings.
  - `ObjectStorage.presignUpload(UploadPolicy, UUID, String): Upload` and `record Upload(String key, String url, Map<String, String> fields, Instant expiresAt)`.
  - `CommonError.STORAGE_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "Storage unavailable")`.

- [ ] **Step 1: Write failing tests in `ObjectStorageTest`.** Build the adapter from `StorageStack` without a Spring context. Policy: `new UploadPolicy("test-audio", Set.of("audio/webm"), 10)`. Helper `post(Upload, byte[])` sends the returned fields unchanged, then `file` last, with the part's own type set to `audio/webm;codecs=opus` as a browser does.
  - `uploadsThroughTheProxy`: 10 bytes return 204; key matches `tmp/test-audio/<ownerId>/<uuid>`; `url` equals `publicUrl() + "/bandup-media"`; `expiresAt` is 10 minutes ahead (±5 s).
  - `rejectsOversizeAndEmptyFiles`: 11 bytes return 400 `EntityTooLarge`; 0 bytes return 400.
  - `rejectsChangedTypeOrKey`: replacing `Content-Type` with `text/html`, or `key` with another key, returns 403.
  - `rejectsUnlistedType`: `text/html` and `null` throw `ApiException` for `INVALID_REQUEST`.
  - `acceptsRecorderTypeWithParameters`: `Audio/WebM;codecs=opus` gives field `Content-Type=audio/webm` and uploads.
  - `rejectsExpiredForm`: with a fixed `Clock` 11 minutes in the past, the upload returns 403.
  - `failsClosedWithoutKeys`: with blank keys, `presignUpload` throws `STORAGE_UNAVAILABLE`. The adapter must check this itself: an anonymous SDK client returns an unsigned URL instead of failing.
  - `ApiException.code()` is package-private: assert on the message, which is `code.message()`.
- [ ] **Step 2: Run `sh mvnw test -Dtest=ObjectStorageTest`.** Expected: compilation fails, types are missing.
- [ ] **Step 3: Implement.** Use `PostPolicy` with equality on `key` and `Content-Type` and `addContentLengthRangeCondition(1L, maxBytes)`. Merge `key` and `Content-Type` into the returned fields. Strip type parameters and lowercase before the allowlist check. Take the time from a package-private constructor argument `Clock`; production uses `Clock.systemUTC()`. `application.yml` defaults: endpoint `http://localhost:9000`, public URL `http://media.localhost:3000`, bucket `bandup-media`, both keys blank.
- [ ] **Step 4: Run `sh mvnw test -Dtest=ObjectStorageTest,HealthEndpointTest,ArchitectureRulesTest`.** Expected: PASS, and the context boots without storage keys.
- [ ] **Step 5: Commit** `feat(storage): sign size- and type-limited uploads (BAND-15)`

### Task 3: Promote, read and delete

**Files:**
- Modify: `ObjectStorage.java`, `ObjectStorageTest.java`
- Create: `backend/src/test/java/com/bandup/infrastructure/storage/StorageWiringTest.java`

**Interfaces:**
- Consumes: Task 2.
- Produces: `promote(UploadPolicy, UUID, String): StoredObject`, `record StoredObject(String key, String contentType, long size)`, `presignRead(String, Duration): String`, `delete(String): void`.

- [ ] **Step 1: Write failing tests.**
  - `promotesAndReadsBackThroughTheProxy`: key matches `media/test-audio/<uuid>`, size and type are correct, the signed GET returns the same bytes, `Range: bytes=0-1` returns 206.
  - `rejectsAnotherOwner`: a different `ownerId`, and separately a policy with another purpose, throw `FORBIDDEN`.
  - `rejectsCraftedKeys`: `null`, `""`, `media/test-audio/<uuid>`, `tmp/test-audio/<owner>/../<uuid>`, `tmp/test-audio/<owner>/<uuid>/x` throw `FORBIDDEN`, using an adapter whose endpoint is unreachable to prove that no call is made.
  - `rejectsObjectOutsideThePolicy`: promoting a 10-byte upload with a policy of the same purpose and `maxBytes` 5, or with only `audio/mpeg` allowed, throws `INVALID_REQUEST`.
  - `reportsMissingUpload`: a well-formed key that was never uploaded throws `NOT_FOUND`.
  - `laterUploadCannotChangeThePromotedObject`: promote, post different bytes with the same form, read the promoted key: original bytes.
  - `promotingTwiceGivesTwoObjects`: both succeed, keys differ.
  - `readExpires`: a 1-second URL returns 403 after it expires (poll for up to 5 s).
  - `readRejectsBadInput`: a `tmp/` key, zero duration and 61 minutes throw `IllegalArgumentException`; these are programming errors.
  - `deleteIsRepeatable`: deleting twice succeeds, the signed GET then returns 404, and a `tmp/` key throws `IllegalArgumentException`.
  - Extend `failsClosedWithoutKeys` to `promote`, `presignRead` and `delete`.
  - `reportsOutage`: endpoint `http://localhost:1` makes `promote` and `delete` throw `STORAGE_UNAVAILABLE`.
- [ ] **Step 2: Run `sh mvnw test -Dtest=ObjectStorageTest`.** Expected: compilation fails, methods are missing.
- [ ] **Step 3: Implement.** `promote`: check the key against the exact prefix plus a UUID, stat, check size `1..maxBytes` and type, copy with `SourceObject.matchETag(stat.etag())` to a new random key. Leave the temporary object to the lifecycle rule. Error mapping in one helper: `NoSuchKey` → `NOT_FOUND`, `PreconditionFailed` → `INVALID_REQUEST`, any other `MinioException` or `IllegalStateException` (the SDK wraps connection failures in it) → `STORAGE_UNAVAILABLE`, logging only the S3 error code or exception class. Set timeouts on `storageClient`: connect 2 s, read and write 30 s.
- [ ] **Step 4: Run `sh mvnw test -Dtest=ObjectStorageTest`.** Expected: PASS.
- [ ] **Step 5: Write `StorageWiringTest`**, a `@SpringBootTest` that registers `PostgresTestBase` and the five `STORAGE_*` values from `StorageStack`, autowires `ObjectStorage`, then uploads, promotes and reads one file through the proxy. Assert that the read URL starts with `publicUrl()`; the direct MinIO port would also serve it and hide swapped beans. It proves the property binding, the two `MinioClient` beans and the constructor choice. Run `sh mvnw test -Dtest=StorageWiringTest`. Expected: PASS. Then swap the two client beans in `StorageConfiguration`, confirm that the test fails, and restore them.
- [ ] **Step 6: Commit** `feat(storage): promote, read and delete private objects (BAND-15)`

### Task 4: Documentation and final checks

**Files:**
- Modify: `docs/adr/006-storage.md`, `docs/adr/README.md`, `docs/architecture/modules.md`, `backend/AGENTS.md`, `README.md`, `auth/README.md`

- [ ] **Step 1: Update the decisions.** ADR-006 and its index row become Accepted (BAND-15): one bucket, DB stores the key only, key layout, promote by copy, lifetimes, lifecycle. State that D5 stays open. `modules.md`: extend the `storage/` line. `backend/AGENTS.md`: authorize before `presignRead`, declare an `UploadPolicy` per purpose, promote outside a transaction, delete the promoted object if the write fails, never store `tmp/` keys or URLs.
- [ ] **Step 2: Update local instructions.** `README.md`: start storage with `docker compose up -d minio-provision`, host `media.localhost:<PROXY_PORT>`. `auth/README.md`: add the new variables to the several-checkouts list.
- [ ] **Step 3: Run the full checks in parallel:** `sh mvnw verify` and, from the repo root, `docker compose config --quiet` and `git diff --check`. Expected: all succeed.
- [ ] **Step 4: Run `bun run test:cross` in `auth/`** after `verify`, since it mounts the packaged jar. Expected: both `Passed:` lines.
- [ ] **Step 5: Try a real browser once.** With the Compose stack running, post a signed form from a page on `http://localhost:<PROXY_PORT>`, using an XHR with an upload progress listener so that the CORS preflight runs. Expected: 204. Get the form from a throwaway test, not a new endpoint. Record the result for the PR.
- [ ] **Step 6: Commit** `docs(storage): accept ADR-006 and document upload rules (BAND-15)`

### Finish

- [ ] Comment on Kaneo BAND-15 with checks run, limits (cleanup proven by rule only, VPS MinIO version untested) and the BAND-32 handoff, then move it to In Review.
- [ ] Push and open the PR only when the owner asks.
