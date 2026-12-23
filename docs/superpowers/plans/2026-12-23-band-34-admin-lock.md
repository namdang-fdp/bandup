# BAND-34 — Kế hoạch triển khai khóa tài khoản và đặt lại 2FA

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Owner đã duyệt · 23/12/2026.** Làm thẳng trong một phiên, review độc lập sau task cuối.

**Goal:** Admin khóa, mở khóa, đăng xuất mọi thiết bị và đặt lại 2FA cho người khác, mỗi lần kèm một mã 2FA của chính admin.

**Architecture:** Spring kiểm quyền rồi gọi route nội bộ của auth. Auth kiểm mã, thực hiện và ghi audit trong một transaction. Spring ghi `app_user.status` sau khi auth xong. Không migration.

**Tech Stack:** Bun, Better Auth 1.7.7, Java 25, Spring Boot 4, JPA, Next.js, shadcn. Không thêm dependency.

**Spec:** [2026-12-23-band-34-admin-lock-design.md](../specs/2026-12-23-band-34-admin-lock-design.md)

## Global Constraints

- Theo [backend/AGENTS.md](../../../backend/AGENTS.md): JPA, Lombok constructor injection, controller chỉ gọi service, HTTP chỉ ở infrastructure.
- Không gọi HTTP trong transaction của Spring.
- Không log mã 2FA, email, cookie hoặc service key.
- Giao diện (Task 3, 4): chỉ dùng component shadcn sẵn có, mỗi màn một file component, không hỏi lại thứ vừa nhập. Dùng các skill transitions-dev, design-taste-frontend, impeccable, ui-ux-pro-max.
- Nhánh `feature/band-34-admin-lock`, một PR tiếng Anh, mỗi commit một việc.
- Trước commit: `sh mvnw spotless:apply` ở backend, `bun run format` ở auth và frontend.

Trong plan, `J` là `backend/src/main/java/com/bandup`, `T` là `backend/src/test/java/com/bandup`, `I` là `J/modules/identity`, `F` là `frontend/src/features/identity`.

## Review Focus

- Mọi lần thử mã đều đi qua `RateLimiter` trước khi tới auth (Task 2).
- Hai request song song cùng một mã: đúng một cái thành công (Task 1).
- Gửi email chậm không làm Spring báo 503 sau khi đã khóa xong (Task 1).
- Mở khóa không biến `DELETED` thành `ACTIVE` (Task 2).
- Mã sai không làm giao diện tưởng admin hết phiên (Task 2, 4).
- Người dùng OAuth-only sau khi đặt lại 2FA vẫn cài lại được (Task 3).

---

### Task 1: Route nội bộ của auth

**Files:**
- Modify: `auth/src/admin/internal.ts`, `auth/src/http/gateway.ts`, `auth/src/email/templates/security-notice.ts`
- Test: `auth/tests/integration/auth.test.ts`

**Interfaces:**
- Produces: `POST /internal/admin`, header `X-Auth-Service`, body `{action, actor, subject, reason, code, email?, locale?}`.
  - `action`: `lock | unlock | revoke | recovery`. `reason`: `security | lost_factor | policy | owner_request`. `actor`, `subject` là ID của auth.
  - 200 `{"success":true}`, hoặc `{"error": CODE}` với 403 `INVALID_CODE`, 409 `EMAIL_MISMATCH`, 409 `NO_TWO_FACTOR`, 404 `NOT_FOUND`.

- [ ] **Step 1: Viết test.** Thay test `requires recent service-authorized MFA…` bằng các test qua HTTP:
  - Thiếu hoặc sai service key: 403. Body sai: 400. GET: 404. `/api/auth/internal/admin`: 404.
  - Bốn hành động với mã đúng: đổi đúng cột, xóa mọi phiên, có dòng audit với `actor_id`, `reason`, và một email đúng ngôn ngữ `locale`.
  - Mã sai, mã của chu kỳ trước, mã vừa dùng, mã dự phòng đã dùng, mã của admin khác: 403 `INVALID_CODE`, dữ liệu người bị tác động không đổi.
  - Mã sai có dòng audit `failure`. Hai request song song cùng một mã: một 200, một 403.
  - `actor === subject` và actor đang bị khóa: 403. `recovery` với email sai: 409, và cùng mã đó vẫn dùng được cho lần gửi đúng. `recovery` khi chưa có 2FA: 409. `recovery` lần hai khi đang chờ cài lại: 200, không có email thứ hai.
  - Khóa lần hai: 200, không có email thứ hai. `send` không bao giờ xong: vẫn trả 200 ngay.
- [ ] **Step 2: Chạy `cd auth && bun run test:cross`, thấy test mới lỗi.** Cần jar backend: `sh mvnw package -DskipTests` trong `backend/`.
- [ ] **Step 3: Viết lại `administer`.** Bỏ tham số `verify` và kiểu `Verify`. Khóa cả hai dòng theo thứ tự ID:

```ts
const rows = await db.query(
  'select * from "user" where id = any($1) order by id for update',
  [[actor, subject]],
);
```

  Thứ tự tiếp theo: admin không bị khóa, điều kiện của hành động, `checkFactor`, thực hiện, `rotate`, audit. Mã sai thì transaction rollback, sau đó ghi một dòng audit `failure` với lý do `INVALID_CODE`.
- [ ] **Step 4: Gắn route trong `gateway`,** trước khi kiểm tiền tố `/api/auth/`. So key bằng `constantTimeEqual`. Lỗi không lường trước trả 503.
- [ ] **Step 5: Email.** Thêm mẫu `revoke` vi/en. Gửi bằng `audit.run({ locale }, () => void notice(...))`, không `await`. `lock`, `unlock`, `recovery` chỉ gửi khi trạng thái đổi.
- [ ] **Step 6: Test, lint, typecheck PASS. Commit** `feat(auth): expose the internal admin action behind a fresh second factor`

### Task 2: API Spring

**Files:**
- Create: `I/controller/AdminSecurityController.java`, `I/service/AccountSecurityService.java`, `I/service/impl/AccountSecurityServiceImpl.java`, `I/dto/request/SecurityActionRequest.java`, `I/enumType/SecurityAction.java`, `I/enumType/SecurityReason.java`
- Modify: `J/infrastructure/auth/BetterAuthAdapter.java`, `I/entity/AppUser.java`, `I/exception/IdentityError.java`, `I/service/RoleService.java`, `I/service/impl/RoleServiceImpl.java`, `backend/openapi.json`, `frontend/src/lib/api/schema.d.ts`
- Create: `auth/bruno/Security action.bru`
- Test: `T/modules/identity/AdminSecurityTest.java`, `T/infrastructure/auth/BetterAuthAdminTest.java`

**Interfaces:**
- Consumes: route của Task 1.
- Produces:
  - `POST /api/v1/admin/users/{userId}/security-actions` trả `UserResponse`.
  - `BetterAuthAdapter.AdminOutcome administer(AdminCommand command)`, với `enum AdminOutcome { DONE, INVALID_CODE, EMAIL_MISMATCH, NO_TWO_FACTOR, NOT_FOUND }`. Mạng lỗi hoặc trả lời lạ thì ném exception.
  - `RoleService.get(UUID userId)` trả `UserResponse`, dùng lại `current()`.

- [ ] **Step 1: Test controller,** mock adapter như `AdminUserTest`:
  - Anonymous 401. Learner, reviewer, admin chưa 2FA, admin quá 12 giờ: 403, adapter không bị gọi.
  - Khóa rồi mở khóa: `status` trong phản hồi và DB là `SUSPENDED` rồi `ACTIVE`. Hai việc còn lại không đổi `status`.
  - Chính mình 409 `OWN_ACCOUNT`, admin khác 409 `TARGET_IS_ADMIN`, user lạ hoặc `DELETED` 404: adapter không bị gọi.
  - Adapter trả từng lỗi hoặc ném exception: đúng HTTP và mã trong spec, `status` không đổi.
  - Thiếu `email` khi đặt lại 2FA, `code` rỗng hoặc quá 64 ký tự, `action` lạ: 400.
  - Lần gọi thứ sáu trong một phút: 429 kèm `retryAfterSeconds`, adapter không bị gọi.
  - User chuyển `DELETED` trong lúc gọi auth: vẫn là `DELETED`.
- [ ] **Step 2: Test adapter** với `HttpServer` giả như `SessionTest`: gửi đúng JSON và service key, đọc đủ năm kết quả, 404 không có mã (auth cũ) và quá hạn chờ thì ném exception.
- [ ] **Step 3: Chạy, thấy lỗi.** `cd backend && sh mvnw test -Dtest='AdminSecurityTest,BetterAuthAdminTest'`
- [ ] **Step 4: Viết code.** Service không có `@Transactional`: đọc và kiểm, gọi `RateLimiter.check` với `new RateLimit("admin-security", 5, 50)`, gọi adapter, rồi ghi trong `TransactionTemplate` với `findLockedById`. `AppUser` thêm hai method, không mở setter:

```java
public void suspend() {
    if (status == AccountStatus.ACTIVE) status = AccountStatus.SUSPENDED;
}

public void reactivate() {
    if (status == AccountStatus.SUSPENDED) status = AccountStatus.ACTIVE;
}
```

  `locale` lấy từ `LearnerProfile.uiLocale` của người bị tác động, trống thì `vi`. Log ứng dụng chỉ ghi hai ID và hành động.
- [ ] **Step 5: Sinh hợp đồng.** `sh mvnw test -Dtest=OpenApiSpecTest -Dopenapi.write=true`, rồi `bun run api:types` ở `frontend/`. Thêm file Bruno.
- [ ] **Step 6: `sh mvnw verify` PASS. Commit** `feat(identity): let administrators lock accounts and reset two-factor`

### Task 3: Màn cài lại 2FA

**Files:**
- Modify: `auth/src/login/session.ts`, `auth/src/http/navigation.ts`, `auth/src/account/manage.ts`
- Create: `frontend/src/app/(identity)/(auth)/auth/2fa/setup/page.tsx`, `F/components/two-factor-setup.tsx`
- Modify: `F/api/auth.ts`, `F/components/login-form.tsx`, `F/components/auth-shell.tsx` (khai báo route mới), `frontend/messages/vi.json`, `frontend/messages/en.json`
- Test: `auth/tests/integration/auth.test.ts`, `auth/tests/unit/navigation.test.ts`, `frontend/tests/unit/features/identity/two-factor-setup.test.tsx`

**Interfaces:**
- Produces: đăng nhập trả `{success: true, twoFactorSetupRequired: true}` khi `reset_factor` là true. Redirect HTML tới `/auth/2fa/setup`.

- [ ] **Step 1: Test auth.** Sau `recovery`: đăng nhập mật khẩu và OAuth đều có cờ mới. Enroll không kèm mật khẩu được khi phiên dưới 5 phút, bị từ chối khi phiên cũ hơn hoặc khi tài khoản không ở trạng thái chờ cài lại. `manage/list`, `manage/password`, `manage/email` vẫn bị chặn. Enroll rồi enable xong thì `get-session` có phiên, lần đăng nhập sau đòi mã. Thêm ba dòng vào bảng của `navigation.test.ts`: `callback/google`, `verify-provider`, `verify-email`.
- [ ] **Step 2: Sửa auth.** `login()` thêm cờ vào kết quả. `navigation` kiểm cờ này trước `success`. `manage.ts` bỏ bước kiểm mật khẩu khi `u.reset_factor` và phiên dưới 5 phút. Lúc này chỉ `enroll` và `enable` lọt qua được cổng ở trên.
- [ ] **Step 3: Test giao diện.** Không có ô mật khẩu. Xong mã dự phòng thì sang `/account`. Enroll bị từ chối (hết 5 phút hoặc không có phiên) thì hiện lời mời đăng nhập lại kèm link.
- [ ] **Step 4: Viết trang.** Dùng `AuthScreen`, một câu giải thích, một nút mở `EnableTwoFactorDialog` sẵn có trong `Dialog`. Truyền `needs={{ password: false, code: false }}`. `LoginForm` chuyển tới trang này khi có cờ và không hiện toast "Đã đăng nhập".
- [ ] **Step 5: PASS, rồi hai commit** `feat(auth): report when two-factor must be set up again` và `feat(frontend): add the two-factor setup page after a reset`

### Task 4: Menu admin

**Files:**
- Create: `F/components/admin-security-dialog.tsx`
- Modify: `F/components/admin-users.tsx`, `F/api/admin.ts`, `F/hooks/use-admin.ts`, `F/schemas/identity.ts`, `frontend/messages/vi.json`, `frontend/messages/en.json`
- Test: `frontend/tests/unit/features/identity/admin-security.test.tsx`

**Interfaces:**
- Consumes: route Task 2, kiểu từ `schema.d.ts`.

- [ ] **Step 1: Test.** Tài khoản `ACTIVE` có mục Khóa, `SUSPENDED` có Mở khóa, `DELETED` không có việc nào. Dòng admin khác chỉ có Sửa quyền, dòng của mình không có menu. Đặt lại 2FA bắt buộc email và gửi `LOST_FACTOR`. Mã sai: hộp thoại còn mở, ô mã được xóa, phiên admin còn nguyên.
- [ ] **Step 2: Viết code.** `DropdownMenu` thay nút Sửa. Một component hộp thoại cho cả bốn việc, dùng `IdentityForm`, `CodeField`, `TextField`, `Select`, `MorphButton` sẵn có. Thêm `INVALID_CODE`, `OWN_ACCOUNT`, `TARGET_IS_ADMIN`, `EMAIL_MISMATCH`, `NO_TWO_FACTOR` vào `errors` của cả hai ngôn ngữ.
- [ ] **Step 3: `bun run lint && bun run check-types && bun run test && bun run build` PASS. Commit** `feat(frontend): add account security actions to the admin users screen`

### Task 5: Kiểm xuyên dịch vụ, tài liệu và PR

**Files:**
- Modify: `auth/tests/cross.ts`, `auth/README.md`, `docs/adr/002-session.md`, `docs/adr/README.md`

- [ ] **Step 1: Mở rộng `cross.ts`** qua Caddy: admin thật khóa learner có hai phiên, cả hai nhận 401, đăng nhập lại thất bại, Mailpit có email. Mở khóa thì đăng nhập được. Learner bật 2FA, admin đặt lại, learner cài lại rồi gọi `/api/v1/auth/me` được 200. Gọi `/internal/admin` qua proxy nhận 404.
  - Dùng mã dự phòng của admin cho từng thao tác, để test không phải đợi 30 giây. Giữ tổng số thao tác tối đa 5, vì vượt sẽ nhận 429.
- [ ] **Step 2: Kiểm trên trình duyệt thật** ở cổng 33404, cả vi và en: bốn hộp thoại và luồng cài lại 2FA. Chụp ảnh cho PR.
- [ ] **Step 3: Tài liệu.** README auth: thay mục "still has no HTTP route" và thêm route nội bộ. ADR-002: thêm đoạn BAND-34 về mã kèm thao tác và quan hệ hai cờ khóa.
- [ ] **Step 4: Chạy lại toàn bộ** `sh mvnw verify`, `bun run test:cross`, kiểm tra frontend. Review độc lập cả nhánh.
- [ ] **Step 5: Ghi vào PR hai việc owner kiểm trước khi deploy:** `core_nginx` không chuyển `/internal/*` tới auth và không log body của `/api/v1/admin/*`.
- [ ] **Step 6: Dọn** container, volume và image tạo để kiểm. Push nhánh, mở PR tiếng Anh, chuyển Kaneo sang In Review kèm tóm tắt. Owner merge.
