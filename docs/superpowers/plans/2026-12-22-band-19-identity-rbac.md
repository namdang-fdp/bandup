# BAND-19 — Kế hoạch triển khai hồ sơ học và phân quyền

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Owner đã duyệt · 22/12/2026.** Làm thẳng trong một phiên, review độc lập sau task cuối.

**Goal:** API hồ sơ học, phân quyền theo permission và quyền admin có 2FA cùng giới hạn 12 giờ.

**Architecture:** Auth gửi thêm cờ `mfa`. Spring đọc role từ schema identity ở mỗi request, lọc quyền admin rồi đưa permission vào Spring Security. Không cache, không thêm bảng.

**Tech Stack:** Java 25, Spring Boot 4, JPA/Hibernate, Flyway, MapStruct, Lombok. Bun và Better Auth 1.7.7. Không thêm dependency.

**Spec:** [2026-12-22-band-19-identity-rbac-design.md](../specs/2026-12-22-band-19-identity-rbac-design.md)

## Global Constraints

- Theo [backend/AGENTS.md](../../../backend/AGENTS.md): JPA, không native query trong module, constructor injection bằng Lombok, controller chỉ gọi service interface.
- SQL nhiều dòng, keyword viết hoa. Không sửa V1 trong `db/migration`.
- Nhánh `feature/band-19-identity-rbac`, một PR tiếng Anh, mỗi commit một việc.
- Chạy `sh mvnw spotless:apply` trước mỗi commit backend, `bun run format` trước mỗi commit auth.
- Không log email, cookie hoặc token.

Trong plan, `J` là `backend/src/main/java/com/bandup`, `T` là `backend/src/test/java/com/bandup`, `I` là `J/modules/identity`.

## Review Focus

- Gỡ quyền admin khi `INITIAL_ADMIN_EMAIL` vẫn còn: không được cấp lại (Task 4).
- Hai thiết bị tạo hồ sơ lần đầu cùng lúc: cả hai nhận 200, một dòng trong DB (Task 3).
- Form hồ sơ cũ lưu sau khi máy khác đổi ngôn ngữ: giữ ngôn ngữ mới (Task 3).
- Sửa hồ sơ sau ngày thi: vẫn lưu được (Task 3).
- Admin vừa quá 12 giờ khi đang học: route học vẫn 200, route admin 403 (Task 4, 6).

---

### Task 1: Migration V2 và dữ liệu tham chiếu

**Files:**
- Create: `backend/src/main/resources/db/migration/identity/V2__reference_data_and_optional_target.sql`
- Modify: `backend/src/main/resources/db/dev/identity/V1__dev_seed.sql`
- Test: `T/database/BaselineSchemaTest.java`, `DevSeedTest.java`, `ConstraintsTest.java`

**Interfaces:**
- Produces: role `ADMIN`, `CONTENT_REVIEWER`, `USER`; permission `user:manage`, `content:review`, `content:publish`; cột `identity.role.bootstrapped_at`.

- [ ] **Step 1: Sửa test trước**
  - `BaselineSchemaTest`: đổi `everySchemaRecordedItsV1` thành `everySchemaRecordedItsMigrations`, identity có version `1`, `2`, các schema khác chỉ `1`. Giữ kiểm đếm 63 bảng.
  - `DevSeedTest`: V2 làm số role luôn là 3, nên mọi chỗ dùng `identity.role` để nhận biết seed chuyển sang `identity.app_user` (0 khi không seed, 2 khi có). `seedHistoryNeverMixes…` mong 2 version cho identity.
  - Test mới `adminAndReviewerPermissions`: ADMIN có đúng ba permission, CONTENT_REVIEWER có đúng `content:publish`, `content:review`, USER không có. Test mới `existingUsersBecomeLearners`: DB dừng ở V1 có sẵn user, chạy V2 thì user có role USER.
  - `ConstraintsTest`: hồ sơ có cả hai cột mục tiêu NULL thì lưu được, chỉ một cột NULL thì vi phạm `ck_learner_profile_target_pair`.
- [ ] **Step 2: Chạy, thấy lỗi.** `cd backend && sh mvnw test -Dtest='BaselineSchemaTest,DevSeedTest,ConstraintsTest'`
- [ ] **Step 3: Viết V2.** Lấy UUID `…101` đến `…103`, `…201` đến `…203` từ seed. Thêm role USER cho mọi `app_user` đã có. Mọi INSERT dùng `ON CONFLICT DO NOTHING`. Phần DDL:

```sql
ALTER TABLE identity.learner_profile
  ALTER COLUMN target_exam DROP NOT NULL,
  ALTER COLUMN target_level DROP NOT NULL,
  ALTER COLUMN ui_locale DROP NOT NULL,
  ADD CONSTRAINT ck_learner_profile_target_pair
    CHECK ((target_exam IS NULL) = (target_level IS NULL));

ALTER TABLE identity.role
  ADD COLUMN bootstrapped_at timestamptz;
```

- [ ] **Step 4: Sửa seed.** Xóa INSERT vào `role`, `permission`, `role_permission`. Giữ hai user mẫu, hồ sơ mẫu và `user_role`.
- [ ] **Step 5: Chạy lại lệnh Step 2, tất cả PASS. Commit** `feat(identity): add reference roles and optional exam target`

### Task 2: Dữ liệu phiên từ auth và principal có quyền

**Files:**
- Modify: `auth/src/http/gateway.ts`, `auth/tests/integration/auth.test.ts`
- Create: `J/common/security/AdminAccess.java`
- Modify: `J/infrastructure/auth/BetterAuthAdapter.java`, `J/common/security/SessionAuthenticator.java`, `SessionFilter.java`, `I/mapper/AppUserMapper.java`, `I/service/impl/IdentityServiceImpl.java`
- Test: `T/SessionTest.java`, `T/modules/identity/service/impl/ProvisioningTest.java`

**Interfaces:**
- Produces:
  - `enum AdminAccess { NONE, MFA_REQUIRED, REAUTH_REQUIRED, GRANTED }`
  - `record Principal(UUID id, String displayName, Set<String> permissions, AdminAccess adminAccess)`
  - `BetterAuthAdapter.Result(String subject, String name, String email, Instant signedInAt, boolean mfa, String cookie)`

- [ ] **Step 1: Test auth.** Thêm `reports MFA only to the service caller and never leaks the secret`:
  - Có `X-Auth-Service` hợp lệ: `mfa` là `false` trước khi bật, `true` sau khi bật. Trình duyệt gọi thì không có trường `mfa`.
  - Hai phiên trước khi bật 2FA: phiên không bật nhận `null`. Đăng nhập mới chưa nhập mã thì không có cookie phiên.
  - Phản hồi không chứa `factor`, `backups`, `token`.
  - Lùi `expiresAt` để ép gia hạn: `session.createdAt` không đổi.
- [ ] **Step 2: Chạy `cd auth && bun run test:cross`, thấy test mới lỗi.** Lệnh này cần jar backend, tạo bằng `sh mvnw package -DskipTests` trong `backend/`.
- [ ] **Step 3: Sửa gateway.** Câu SELECT sẵn có lấy thêm `factor IS NOT NULL AS mfa`. Khi request có service key hợp lệ thì trả `{...session, mfa}`.
- [ ] **Step 4: Test Spring.** `SessionTest`: upstream giả trả thêm `email`, `createdAt`, `mfa`. `/me` trả đúng `{id, displayName, permissions: [], adminAccess: "NONE"}`, không chứa email. Thiếu một trong ba trường mới thì 503. Cập nhật constructor `Result` ở `ProvisioningTest`.
- [ ] **Step 5: Sửa Spring.** Adapter coi thiếu hoặc sai kiểu `email`, `createdAt`, `mfa` là phản hồi không hợp lệ. `SessionFilter` đổi `permissions` thành `SimpleGrantedAuthority`. `permissions` là tập đã sắp xếp để JSON ổn định. Tạm trả tập rỗng và `NONE`, Task 4 nối quyền thật.
- [ ] **Step 6: Chạy `sh mvnw test -Dtest='SessionTest,ProvisioningTest'` và lại `test:cross`, PASS. Commit** riêng auth `feat(auth): report MFA state to the backend` và backend `feat(identity): carry permissions in the session principal`

### Task 3: API hồ sơ

**Files:**
- Create trong `I`: `entity/LearnerProfile.java`, `enumType/TargetExam.java`, `repository/LearnerProfileRepository.java`, `mapper/ProfileMapper.java`, `exception/IdentityError.java`, `service/ProfileService.java`, `service/impl/ProfileServiceImpl.java`, `controller/ProfileController.java`, `dto/request/UpdateProfileRequest.java`, `dto/request/UpdateUiLocaleRequest.java`, `dto/response/ProfileResponse.java`
- Modify: `I/entity/AppUser.java`, `I/repository/AppUserRepository.java`, `J/common/security/SecurityConfiguration.java`
- Test: Create `T/modules/identity/ApiClient.java`, `T/modules/identity/ProfileTest.java`

**Interfaces:**
- Consumes: `Principal`, `Result` từ Task 2.
- Produces:
  - `ProfileService`: `ProfileResponse get(UUID userId)`, `update(UUID userId, UpdateProfileRequest request)`, `updateUiLocale(UUID userId, String uiLocale)`, đều trả `ProfileResponse`
  - `ProfileResponse(String displayName, TargetExam targetExam, String targetLevel, LocalDate examDate, String uiLocale, String explanationLocale, String timezone)`. `UpdateProfileRequest` có cùng trường, trừ `uiLocale`
  - `AppUserRepository.findLockedById(UUID id)` với `PESSIMISTIC_WRITE`
  - `IdentityError { INVALID_PROFILE(400), OWN_ROLE_CHANGE(409) }`
  - Test: `ApiClient.send(String method, String path, String cookie, String json)`, tự gắn Origin và cặp XSRF

- [ ] **Step 1: Viết `ProfileTest`** với `@SpringBootTest(RANDOM_PORT)`, `@MockitoBean BetterAuthAdapter` trả user theo cookie:
  - `defaultsWithoutWriting`: GET trả `explanationLocale` `vi`, `timezone` `Asia/Ho_Chi_Minh`, `uiLocale` và mục tiêu null, bảng vẫn 0 dòng. PUT hồ sơ khi chưa chọn ngôn ngữ vẫn giữ `uiLocale` null.
  - `localeChangeSurvivesStaleForm`: PUT ui-locale `en`, rồi PUT hồ sơ, GET vẫn `en`.
  - `localeBeforeTarget`: đổi ngôn ngữ khi chưa có hồ sơ trả 200, mục tiêu null.
  - `rejectsInvalidValues` (400): VSTEP `C2`, IELTS `6.3`, IELTS `0.5`, chỉ có một trong hai trường mục tiêu, múi giờ `+07:00`, múi giờ `Mars/Base`, tên toàn khoảng trắng, tên 129 ký tự, locale `fr`.
  - `acceptsValidTargets`: VSTEP `C1`, IELTS `6.5`, IELTS `9.0`, `examDate` là hôm qua, xóa mục tiêu bằng hai giá trị null.
  - `ignoresForeignUserId`: body của A có `userId` của B, hồ sơ và tên B không đổi.
  - `concurrentFirstWrites`: 8 PUT cùng lúc đều 200, một dòng.
  - `requiresSessionAndCsrf`: không cookie GET 401. PUT thiếu XSRF hoặc sai Origin 403.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest=ProfileTest`, thấy lỗi.**
- [ ] **Step 3: Viết code.** `LearnerProfile` dùng `user_id` làm khóa, không kế thừa `BaseEntity`. Hai hàm ghi chạy trong `@Transactional` và khóa dòng `app_user` trước, để lần ghi đầu đồng thời không trùng khóa. Bean Validation kiểm độ dài và locale. Service kiểm cặp mục tiêu và `ZoneId.getAvailableZoneIds()`, ném `INVALID_PROFILE` với `Map.of("field", …)`. Khai báo ba route trong `SecurityConfiguration`, thêm `@PreAuthorize("isAuthenticated()")` và mô tả OpenAPI như `IdentityController`.
- [ ] **Step 4: Chạy `sh mvnw test -Dtest='ProfileTest,Architecture*Test,ModulesTest'`, PASS. Commit** `feat(identity): add learner profile API`

### Task 4: Đọc quyền, lọc quyền admin và cấp admin lần đầu

**Files:**
- Create trong `I`: `entity/Role.java`, `Permission.java`, `UserRole.java`, `UserRoleId.java`, `repository/RoleRepository.java`, `UserRoleRepository.java`, `policy/AdminAccessPolicy.java`, `service/RoleService.java`, `service/impl/RoleServiceImpl.java`
- Modify: `I/service/impl/IdentityServiceImpl.java`, `backend/src/main/resources/application.yml`, `compose.yml`, `.env.example`
- Test: Create `T/modules/identity/policy/AdminAccessPolicyTest.java`, `T/modules/identity/AdminAccessTest.java`. Modify `ProvisioningTest.java`

**Interfaces:**
- Consumes: `Result.email()`, `signedInAt()`, `mfa()`.
- Produces:
  - `AdminAccessPolicy.evaluate(Instant signedInAt, boolean mfa, Instant now): AdminAccess`, `isInitialAdmin(String email): boolean`
  - `RoleRepository.findLockedByCode(String code)` với `PESSIMISTIC_WRITE`, `findByUserId(UUID userId): List<Role>` bằng JPQL có fetch permission
  - `RoleService.bootstrapAdmin(UUID userId): void`
  - `UserRole` chỉ lưu ID (`UserRoleId(userId, roleId)`, `grantedBy`, `grantedAt`)

- [ ] **Step 1: Test policy.** Chưa có 2FA là `MFA_REQUIRED`, kể cả khi quá giờ. Có 2FA: 11 giờ 59 phút là `GRANTED`, đúng 12 giờ là `REAUTH_REQUIRED`. Tắt 2FA ở local vẫn giữ giới hạn 12 giờ. Tắt 2FA với `https://…` thì constructor ném lỗi. Email khớp không phân biệt hoa thường, cấu hình trống không khớp ai.
- [ ] **Step 2: Test tích hợp.** Hai lớp dùng `PostgresTestBase.registerFresh`, vì `bootstrapped_at` chỉ ghi được một lần trên mỗi DB.
  - `ProvisioningTest`: 8 request đầu cùng lúc với email admin tạo một user, đúng hai role USER và ADMIN, và cả 8 trả `GRANTED`. User thường chỉ có USER.
  - `AdminAccessTest`, `neverGrantsTwice`: xóa `user_role` rồi gọi lại, `adminAccess` là `NONE`.
  - `restrictedAdminKeepsLearning`: admin quá giờ vẫn GET `/profile` 200, `permissions` rỗng.
  - `reviewerRoleSurvivesRestriction`: user có cả hai role, chưa bật 2FA, vẫn có `content:review`, không có `user:manage`.
  - `suspendedAdminIsRejected`: tài khoản SUSPENDED trùng email admin nhận 403, không được cấp role.
- [ ] **Step 3: Chạy `sh mvnw test -Dtest='AdminAccess*Test,ProvisioningTest'`, thấy lỗi.**
- [ ] **Step 4: Viết code.** Policy nhận cấu hình qua constructor `@Value`: `bandup.admin.initial-email` (`${INITIAL_ADMIN_EMAIL:}`), `bandup.admin.mfa-required` (`${ADMIN_MFA_REQUIRED:true}`), `bandup.auth.app-url`. ArchUnit không cho đặt lớp cấu hình trong module. `Role` và `Permission` không kế thừa `BaseEntity` vì bảng không có `updated_at`. Tạo `app_user` và role USER trong một `TransactionTemplate`, request thua tranh chấp thì đọc lại. `IdentityServiceImpl` kiểm ACTIVE trước, rồi đọc role, gọi bootstrap nếu email khớp và chưa có ADMIN, luôn đọc lại role sau đó (request song song có thể đã cấp), rồi gộp permission. Bootstrap log ID user, không log email. Thêm hai biến vào Compose và `.env.example`.
- [ ] **Step 5: Chạy lại Step 3 và `SessionTest`, PASS. Commit** `feat(identity): enforce admin MFA, session age and one-time bootstrap`

### Task 5: API quản trị role

**Files:**
- Create: `I/controller/AdminUserController.java`, `I/dto/response/UserResponse.java`, `J/common/response/PageResponse.java`
- Modify: `J/common/response/ApiResponse.java`, `J/common/security/SecurityConfiguration.java`, `I/service/RoleService.java`, `I/service/impl/RoleServiceImpl.java`, `I/repository/AppUserRepository.java`, `UserRoleRepository.java`
- Test: Create `T/modules/identity/AdminUserTest.java`

**Interfaces:**
- Consumes: `ApiClient` (Task 3), `findLockedByCode` (Task 4), `IdentityError.OWN_ROLE_CHANGE`.
- Produces:
  - `record PageResponse(int page, int size, long total)`, `ApiResponse.ok(T data, Object meta)`
  - `UserResponse(UUID id, String displayName, String status, List<String> roles, Instant createdAt)`
  - `RoleService`: `Page<UserResponse> list(int page, int size)`, `UserResponse grant(UUID actorId, UUID userId, String role)`, `UserResponse revoke(UUID actorId, UUID userId, String role)`

- [ ] **Step 1: Viết `AdminUserTest`:**
  - `onlyFullAdminsPass`: ẩn danh 401. Người học, người duyệt đề, admin chưa 2FA và admin quá giờ 403. Admin đủ điều kiện 200. Chạy cho cả ba route.
  - `grantAndRevokeApplyImmediately`: cấp CONTENT_REVIEWER, request kế tiếp của người đó có `content:publish`, gỡ thì mất ngay. Gọi lặp trả 200, lần cấp lặp giữ nguyên `granted_by`.
  - `rejectsOwnRoleChange` 409. `unknownUserOrRole` 404. UUID sai định dạng 400.
  - `twoAdminsRevokingEachOtherLeaveOne`: chạy cùng lúc, một 200, một 403, còn một ADMIN.
  - `paginates`: `meta` đúng, `size=101` và `page=-1` trả 400, thứ tự ổn định theo `createdAt DESC, id DESC`.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest=AdminUserTest`, thấy lỗi.**
- [ ] **Step 3: Viết code.** Ba route dùng `@PreAuthorize("hasAuthority('user:manage')")` và khai báo trong `SecurityConfiguration`. `grant` và `revoke` khóa dòng role ADMIN, kiểm lại người gọi còn role ADMIN (không thì `FORBIDDEN`), rồi mới ghi. `list` đọc role của cả trang bằng một truy vấn. Log ID người gọi, ID đích, role và hành động.
- [ ] **Step 4: Chạy `sh mvnw test -Dtest='AdminUserTest,Architecture*Test'`, PASS. Commit** `feat(identity): add admin role management API`

### Task 6: Kiểm xuyên service, Bruno, OpenAPI và tài liệu

**Files:**
- Create trong `auth/bruno/`: `Read profile.bru`, `Update profile.bru`, `Update UI locale.bru`, `List users.bru`, `Grant role.bru`, `Revoke role.bru`
- Modify: `auth/tests/cross.ts`, `auth/tests/stack.sh`, `auth/README.md`, `T/ApiContractTest.java`, `.github/workflows/ci.yml`
- Modify docs: `docs/adr/002-session.md`, `docs/adr/007-locale.md`, `docs/adr/README.md`, `docs/architecture/target.md`, `docs/architecture/database.md`, `docs/architecture/db/identity.sql`

- [ ] **Step 1: Test hợp đồng.** `ApiContractTest.brunoMatchesOpenApi` đọc `../auth/bruno/*.bru` có `/api/v1/`, đổi `{{x}}` thành `{x}`, kiểm method và path có trong `/v3/api-docs`. Kiểm chiều ngược lại cho mọi path `/api/v1/auth`, `/profile`, `/admin`. Chạy, thấy lỗi vì thiếu file Bruno.
- [ ] **Step 2: Viết sáu file Bruno.** Theo mẫu `Sign out.bru`, request ghi thêm `X-XSRF-TOKEN: {{xsrf}}`. Trong `ci.yml`, thay đổi ở `auth/bruno/*` cũng bật job backend để test này luôn chạy. Chạy lại, PASS. Commit `test(identity): keep Bruno requests in sync with OpenAPI`.
- [ ] **Step 3: Mở rộng `cross.ts`.** `stack.sh` tạo `INITIAL_ADMIN_EMAIL` ngẫu nhiên và export. Client lấy cookie XSRF từ một GET thật rồi gửi lại qua header. Các ca:
  - Hai lần đăng nhập của một user: phiên A đổi `en`, phiên B đọc `en`.
  - Người học gọi `/admin/users` nhận 403.
  - Email admin đăng nhập: `MFA_REQUIRED` và 403. Bật 2FA trên phiên đó: `GRANTED` và 200.
  - Lùi `auth.session."createdAt"` 13 giờ: `REAUTH_REQUIRED`, `/admin/users` 403, `/profile` 200. Đăng nhập lại kèm mã: `GRANTED`.
- [ ] **Step 4: Chạy `sh mvnw package -DskipTests` rồi `bun run test:cross`, PASS. Commit** `test(auth): cover admin access and locale across devices`
- [ ] **Step 5: Cập nhật tài liệu.** Ghi các quyết định owner đã duyệt vào ADR-002 và ADR-007. README auth thêm hai biến môi trường, cách bật 2FA cho admin đầu tiên, thứ tự deploy và việc khóa/reset 2FA hộ đã tách (Q5). `database.md` ghi V2 và cách xử lý DB dev đã seed. Commit `docs(identity): record admin access and profile decisions`.
- [ ] **Step 6: Kiểm toàn bộ và bàn giao.**
  - `backend/`: `sh mvnw -B verify`
  - `auth/`: `bun run lint && bun run format:check && bun run typecheck && bun run test:unit && bun run build`
  - Gốc repo: `docker compose config --quiet`, `git diff --check main...HEAD`, gitleaks
  - Mở PR tiếng Anh khi owner yêu cầu, chuyển Kaneo sang In Review kèm bằng chứng. Owner merge.
