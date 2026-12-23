# BAND-37 — Kế hoạch triển khai rate limit cho API Spring

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Owner đã duyệt · 23/12/2026.** Làm thẳng trong một phiên, review độc lập sau task cuối.

**Goal:** Mọi route `/api/v1` có giới hạn theo người dùng, request không có phiên có giới hạn theo IP.

**Architecture:** `SessionFilter` trừ lượt của IP trước khi xác minh phiên, trả lại khi có phiên, rồi trừ lượt của người dùng. Dùng lại `RateLimiter` có sẵn, bộ đếm trong bộ nhớ. Proxy đặt IP thật cho cả `/api/v1/*`.

**Tech Stack:** Java 25, Spring Boot 4, Bucket4j 8.23.0, Caffeine, Caddy, Bun. Không thêm dependency.

**Spec:** [2026-12-23-band-37-api-rate-limit-design.md](../specs/2026-12-23-band-37-api-rate-limit-design.md)

## Global Constraints

- Ngưỡng mặc định: người dùng 600/phút, 50.000/ngày. IP không có phiên 120/phút, 10.000/ngày.
- IP chỉ lấy từ `X-Bandup-Client-Ip`. IPv6 gộp theo /64. Thiếu hoặc sai định dạng thì bỏ qua giới hạn theo IP.
- Không sửa service của content và practice (BAND-49, BAND-22 đang làm).
- Không log IP, cookie.
- Theo [backend/AGENTS.md](../../../backend/AGENTS.md). Chạy `sh mvnw spotless:apply` trước mỗi commit backend.
- Nhánh `feature/band-37-api-rate-limit`, một PR tiếng Anh. Chỉ push `origin` khi owner yêu cầu. Không merge.

Trong plan, `J` là `backend/src/main/java/com/bandup`, `T` là `backend/src/test/java/com/bandup`.

## Review Focus

- Hai người dùng chung wifi, một người gọi quá nhanh: người kia vẫn dùng bình thường (Task 1).
- Người đã đăng nhập gọi nhiều hơn ngưỡng của IP: không bị chặn theo IP (Task 1).
- Một loạt request song song mang cookie giả: auth không nhận quá ngưỡng (Task 1).
- Lời gọi nội bộ của Next không có header IP: không khóa mọi khách (Task 1).
- Cấu hình ngưỡng bằng 0 hoặc âm: app từ chối khởi động, không trả 500 ở từng request (Task 1).

---

### Task 1: Giới hạn trong `SessionFilter`

**Files:**
- Create: `J/infrastructure/ratelimit/RateLimitProperties.java`
- Modify: `J/infrastructure/ratelimit/RateLimiter.java`, `J/common/security/SessionFilter.java`, `J/common/security/SecurityConfiguration.java`, `J/common/exception/ApiException.java`, `backend/src/main/resources/application.yml`
- Test: `T/ApiRateLimitTest.java` (mới), `T/infrastructure/ratelimit/RateLimiterTest.java`

**Interfaces:**
- `RateLimiter.check(RateLimit limit, Object caller): void`. Đổi `UUID` thành `Object`, chỗ gọi cũ không phải sửa.
- `RateLimiter.giveBack(RateLimit limit, Object caller): void`, dùng `Bucket.addTokens(1)`, không vượt sức chứa.
- `@Validated @ConfigurationProperties("bandup.rate-limit") record RateLimitProperties(@Valid @NotNull Threshold anonymous, @Valid @NotNull Threshold user)`, với `record Threshold(@Positive int perMinute, @Positive int perDay)`. Đăng ký bằng `@EnableConfigurationProperties` trên `SecurityConfiguration`.
- `ApiException.code()` và `details()` thành `public`, để filter đọc được.
- `SecurityConfiguration.write(HttpServletResponse, ErrorCode, Object details)`. Các chỗ gọi cũ truyền `null`.

- [ ] **Step 1: Thêm test vào `RateLimiterTest`.** `giveBackReturnsOneCall`: dùng hết 20 lượt, `giveBack` một lần, lượt kế tiếp qua, lượt sau đó bị từ chối. `giveBackNeverExceedsTheLimit`: bucket đầy, `giveBack` 5 lần, vẫn chỉ 20 lượt qua.
- [ ] **Step 2: Viết `ApiRateLimitTest`.** `@SpringBootTest(RANDOM_PORT)`, database từ `PostgresTestBase.register`, `@MockitoBean SessionAuthenticator`: cookie `a` và `b` trả hai `Principal` khác nhau, cookie khác trả `UNAUTHORIZED`. Thuộc tính `bandup.rate-limit.anonymous.per-minute=5`, `bandup.rate-limit.user.per-minute=8`. Mỗi test dùng IP và ID người dùng riêng, gọi `GET /api/v1/auth/me`.

| Test | Khẳng định |
|---|---|
| `limitsRequestsWithoutASession` | 5 lần không cookie nhận 401. Lần 6 nhận 429, `error.code` là `RATE_LIMITED`, `details.retryAfterSeconds` từ 1 đến 12. IP khác vẫn 401 |
| `concurrentBadCookiesStayWithinTheLimit` | 40 request song song, cookie giả, một IP: đúng 5 lần 401 và 35 lần 429, `verify(authenticator, times(5))` |
| `usersBehindOneAddressAreIndependent` | Cùng IP: `a` có 8 lần 200, lần 9 nhận 429 kèm `retryAfterSeconds`. `b` vẫn có 8 lần 200. Sau đó IP này vẫn còn đủ 5 lần 401 |
| `groupsIpv6BySubnet` | 5 lần từ `2001:db8:1:1::1`, rồi `2001:db8:1:1::2` nhận 429, `2001:db8:1:2::1` nhận 401 |
| `ignoresAMissingOrMalformedAddress` | 10 lần không header và 10 lần header `unknown` đều nhận 401 |
| `healthIsNeverLimited` | 10 lần `/actuator/health` cùng một IP đều 200 |

  Thêm `rejectsAThresholdOfZero` bằng `ApplicationContextRunner` với `RateLimitProperties` và `ValidationAutoConfiguration`: `user.per-day=0` làm context lỗi khi khởi động.

- [ ] **Step 3: Chạy `sh mvnw test -Dtest='ApiRateLimitTest,RateLimiterTest'` trong `backend/`, thấy lỗi.**
- [ ] **Step 4: Thêm cấu hình.** Ghi đè bằng biến môi trường theo cách sẵn có của Spring, ví dụ `BANDUP_RATELIMIT_USER_PERMINUTE`.

```yaml
bandup:
  rate-limit: # Modules declare stricter limits for costly actions in code.
    anonymous: # Per client IP, only requests that end without a session.
      per-minute: 120
      per-day: 10000
    user:
      per-minute: 600
      per-day: 50000
```

- [ ] **Step 5: Viết code trong `SessionFilter`.** Trong `doFilterInternal`, theo đúng thứ tự:
  1. Đọc IP. Có IP thì `check(anonymous, ip)` trước cả bước kiểm Origin.
  2. Kiểm Origin, cookie và xác minh phiên như cũ. Mọi nhánh lỗi giữ nguyên lượt đã trừ.
  3. `session.error()` là null thì `giveBack(anonymous, ip)`, rồi `check(user, session.user().id())`.
  4. `ApiException` từ `check` được ghi bằng `SecurityConfiguration.write`. Không bọc `chain.doFilter` trong `try` này.

  Đổi IP thành khóa bằng `InetAddress.ofLiteral`, không tra DNS. IPv4 dùng nguyên địa chỉ, IPv6 dùng 8 byte đầu. `IllegalArgumentException` nghĩa là không có IP. Tên giới hạn là `anonymous` và `user`.

  Sửa Javadoc của `RateLimiter` ("per user" thành "per caller") và của `check`: ngưỡng của từng việc kiểm quyền trước, ngưỡng chung đếm mọi request.
- [ ] **Step 6: Chạy lại test ở Step 3, PASS. Chạy `sh mvnw verify`, PASS.** Bộ test cũ không gửi header IP nên không chạm ngưỡng IP.
- [ ] **Step 7: Commit** `feat(security): limit every API request by user and by client address (BAND-37)`

### Task 2: Proxy đặt IP thật cho Spring

**Files:**
- Modify: `auth/Caddyfile`, `auth/README.md`
- Test: `auth/tests/cross.ts`

**Interfaces:**
- Consumes: ngưỡng mặc định 120/phút từ Task 1.

- [ ] **Step 1: Thêm vào cuối `cross.ts`.** Gửi tối đa 250 lần `request(path)` không cookie, theo từng đợt 25 request song song. `request` vốn đổi `X-Bandup-Client-Ip` mỗi lần. Khẳng định có ít nhất một 429 và body có `error.code === "RATE_LIMITED"`. In `Passed: API rate limit keyed on the address Caddy sees`.
- [ ] **Step 2: Chạy `sh mvnw package -DskipTests` trong `backend/`, rồi `bun run test:cross` trong `auth/`, thấy lỗi** vì Caddy đang xóa header.
- [ ] **Step 3: Thêm `header_up X-Bandup-Client-Ip {remote_host}`** vào `reverse_proxy backend:8080`, giống khối auth.
- [ ] **Step 4: Chạy lại `test:cross`, PASS.**
- [ ] **Step 5: Sửa `auth/README.md`**: proxy phải ghi đè header ở cả `/api/auth/*` và `/api/v1/*`, thiếu thì Spring bỏ qua giới hạn theo IP.
- [ ] **Step 6: Commit** `feat(proxy): pass the visitor address to the API (BAND-37)`

### Task 3: Đóng `get-session` công khai

**Files:**
- Modify: `auth/src/http/gateway.ts`, `auth/README.md`
- Test: `auth/tests/integration/auth.test.ts`, `auth/tests/cross.ts`

- [ ] **Step 1: Viết test.** Thiếu hoặc sai `X-Auth-Service` nhận 403, có hay không có `disableCookieCache`. Helper của test gửi khóa khi gọi `get-session`. `cross.ts`: `GET /api/auth/get-session` qua proxy với cookie hợp lệ nhận 403.
- [ ] **Step 2: Chạy test, thấy lỗi.**
- [ ] **Step 3: Bỏ điều kiện `disableCookieCache` ở `gateway.ts`**, luôn kiểm khóa cho `get-session`. Nhánh trả session không có `mfa` không còn ai dùng thì xóa.
- [ ] **Step 4: Chạy lại test, PASS. Sửa bảng route trong `auth/README.md`.**
- [ ] **Step 5: Commit** `fix(auth): answer get-session only to Spring (BAND-37)`

### Task 4: OpenAPI và tài liệu

**Files:**
- Modify: `J/common/config/OpenApiConfiguration.java`, `backend/openapi.json`, `frontend/src/lib/api/schema.d.ts`, `backend/AGENTS.md`, `docs/adr/002-session.md`, `docs/architecture/modules.md`
- Test: `T/OpenApiSpecTest.java`

**Interfaces:**
- Produces: bean `OpenApiCustomizer rateLimitedResponses()`. Route chưa khai 429 thì thêm, mô tả `RATE_LIMITED with details.retryAfterSeconds`, dùng lại `content` của 401 nếu có. Route đã khai thì giữ nguyên.

- [ ] **Step 1: Thêm test `everyRouteDeclaresTheRateLimit`** vào `OpenApiSpecTest`: mọi operation trong `paths` có `responses.429`.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest=OpenApiSpecTest`, thấy lỗi.**
- [ ] **Step 3: Viết customizer**, chạy `sh mvnw test -Dtest=OpenApiSpecTest -Dopenapi.write=true`, rồi `bun run api:types` trong `frontend/`.
- [ ] **Step 4: Cập nhật tài liệu.**
  - `backend/AGENTS.md`, mục API: ngưỡng chung đã phủ mọi route. Việc đắt khai thêm một `RateLimit` trong service, gọi sau khi kiểm quyền.
  - ADR-002: thứ tự IP, phiên, người dùng, và lý do trả lượt.
  - `modules.md`: thêm `ratelimit/` vào cây `infrastructure`.
- [ ] **Step 5: Chạy `sh mvnw verify` ở backend. Chạy lint, typecheck, unit test và build ở frontend.** Kiểm link trong docs và `git diff --check`.
- [ ] **Step 6: Commit** `docs(api): declare the rate limit on every route (BAND-37)`

Trước khi mở PR: rebase lên `main`. Nếu BAND-22 hoặc BAND-49 đã merge thì sinh lại `openapi.json` và kiểu frontend, không sửa conflict bằng tay. PR ghi rõ hai lệnh kiểm sau deploy trong spec.
