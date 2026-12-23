# BAND-23 — Kế hoạch triển khai gói, hạn mức và payOS

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người học có gói và số lượt AI, mua gói qua payOS, và BAND-24 có API để giữ, chốt, trả lượt.

**Architecture:** Module `billing` không phụ thuộc module nào. Tầng trên gọi `BillingApi`. SDK payOS nằm sau `PayOsAdapter` trong `infrastructure/payment`. Webhook và job đối soát cùng đi qua một hàm `settle`, khoá dòng đơn.

**Tech Stack:** Java 25, Spring Boot 4, JPA/Hibernate 7, JobRunr, Flyway, `vn.payos:payos-java` 2.0.2, Bun cho auth.

**Spec:** [2026-12-24-band-23-billing-payos-design.md](../specs/2026-12-24-band-23-billing-payos-design.md)

## Global Constraints

- Theo [backend/AGENTS.md](../../../backend/AGENTS.md): JPA, không native query. Tạo dòng khi chưa có dùng HQL `ON CONFLICT DO NOTHING`.
- `api.dto` chỉ chứa record, nên `BillingApi` nhận mã tính năng là `String` và khai báo hằng số.
- Không sửa V1. Tổng số bảng 64 → 67. SQL nhiều dòng, từ khoá viết hoa.
- Không gói nào có `is_active = true` trong migration. Chỉ seed dev mở bán.
- Khoá payOS không vào Git, log hay response. Log chỉ ghi mã đơn và kiểu lỗi.
- Không gọi HTTP trong transaction.
- Mỗi commit qua được test liên quan, `sh mvnw spotless:apply` trước khi commit. `sh mvnw verify` ở Task 7.
- **Bước hợp đồng** cho task thêm route: `.bru` trong `bruno/billing/`, sinh lại `openapi.json` và type frontend, mã lỗi mới vào `frontend/messages/{vi,en}.json`.

`J` là `backend/src/main/java/com/bandup/modules/billing`, `I` là `backend/src/main/java/com/bandup/infrastructure`, `T` là `backend/src/test/java/com/bandup/modules/billing`.

## Review Focus

- Người mua ngày 31: thời hạn và tháng hạn mức không bị mất hay thừa (Task 1).
- Bấm mua hai lần liền: cùng một link, không hai đơn (Task 5).
- Lên gói đúng lúc còn lượt đang giữ: trả lượt đó vào kỳ cũ, không làm âm kỳ mới (Task 2, 3).
- Hoàn tiền ngay sau khi mua: gói đóng, không vỡ ràng buộc `ends_at > starts_at` (Task 6).
- payOS thêm trường mới vào webhook: vẫn nhận (Task 4).

---

### Task 1: Dữ liệu, gói hiện tại và luật thời gian

**Files:**
- Create: `db/migration/billing/V2__plans_quota_and_refunds.sql`, `db/migration/identity/V4__billing_manage.sql`
- Create: `J/enumType/{FeatureCode,PlanPeriod,QuotaPeriod,SubscriptionStatus,SubscriptionSource,HoldStatus,OrderStatus}.java`, `J/entity/{Plan,PlanFeature,Subscription,FeatureUsage}.java`, `J/repository/*`, `J/policy/PlanPolicy.java`
- Create: `J/service/{PlanService,SubscriptionService}.java` và `impl`, `J/controller/BillingController.java`, `J/dto/response/{PlanResponse,MyPlanResponse}.java`
- Modify: `db/dev/billing/V1__dev_seed.sql`, `BaselineSchemaTest`, `DevSeedTest`, `ConstraintsTest`
- Test: `T/policy/PlanPolicyTest.java`, `T/BillingApiTestBase.java`, `T/PlanTest.java`

**Interfaces:**
- Produces `PlanPolicy` (hàm static, giờ Việt Nam):
  - `Instant addMonth(Instant at)`, `Instant minusMonth(Instant at)`
  - `Period month(Instant startsAt, Instant now)`; `startsAt` null là tháng dương lịch. `record Period(Instant start, Instant end)`
  - `Duration convert(Duration time, long fromPrice, long toPrice)`, làm tròn xuống giây
  - `int carry(int used, Period month, Instant now)`, làm tròn lên
- Produces `SubscriptionService`: `Optional<Subscription> current(UUID userId)` (gói `ACTIVE` chưa hết hạn), `Plan plan(UUID userId)` (`FREE` khi không có), `Period period(PlanFeature feature, Subscription current)`
- Routes: `GET /billing/plans`, `GET /billing/me`

- [ ] **Step 1: `PlanPolicyTest`**
  - 31/01 10:00 cộng một tháng là 28/02 10:00, cộng tiếp từ đó là 28/03 10:00.
  - `month(31/01 10:00, 28/02 09:59)` bắt đầu 31/01; tại 28/02 10:00 bắt đầu 28/02.
  - `month(05/01 10:00, 05/02 09:00)` vẫn bắt đầu 05/01.
  - `month(null, 31/12 18:00Z)` bắt đầu 31/12 17:00Z (đầu tháng 1 giờ Việt Nam).
  - `convert(20 ngày, 79000, 99000)` là 1.378.909 giây.
  - `carry(20, tháng 30 ngày, ngay đầu)` = 20, còn 3 ngày = 2, `used = 0` = 0.
- [ ] **Step 2: `PlanTest`**: người mới là `FREE`, có `AI_WRITING_GRADING` 2 và `AI_SPEAKING_TRIAL` 1 với `resetsAt` null; `GET /plans` rỗng khi chưa mở bán, ba gói theo giá tăng dần sau khi mở; gói quá hạn đọc ra `FREE` dù dòng vẫn `ACTIVE`; khách nhận 401.
- [ ] **Step 3: Chạy, FAIL. Viết migration, entity, policy, service, controller. Chạy lại, PASS**, cùng `BaselineSchemaTest,DevSeedTest,ConstraintsTest,ModuleMigrationsTest`.
- [ ] **Step 4: Commit** `feat(billing): add plans, quotas and the current plan (BAND-23)`

### Task 2: BillingApi và lượt AI miễn phí

**Files:**
- Create: `J/api/BillingApi.java`, `J/api/dto/FeatureAccess.java`, `J/service/impl/BillingApiServiceImpl.java`, `J/entity/{FeatureHold,FreeAiClaim,FreeAiDay}.java`, `J/policy/FreeAiPolicy.java`, `J/job/HoldSweepJob.java`, `J/service/FreeAiService.java` và `impl`, `J/exception/BillingError.java`
- Create: `auth/src/account/google.ts`; Modify: `auth/src/http/gateway.ts`, `I/auth/BetterAuthAdapter.java`
- Test: `T/api/BillingApiTest.java`, `T/FreeAiTest.java`, `auth/tests/integration/*`

**Interfaces:**
- Consumes: Task 1.
- Produces `BillingApi`: hằng `WRITING_GRADING`, `SPEAKING_LIVE`, `SPEAKING_TRIAL`; `FeatureAccess access(UUID userId, String feature)`; `void hold(UUID requestId, UUID userId, String feature)`; `void commit(UUID requestId)`; `void release(UUID requestId)`
- `FeatureAccess(String feature, String status, int quota, int used, Instant resetsAt)`, `status` là `AVAILABLE`, `LOCKED`, `CLAIM_REQUIRED`, `EXHAUSTED`
- Auth: `POST /internal/google-account` `{subject}` + `X-Auth-Service` → `{account: string | null}`, là SHA-256 của `google:<accountId>`
- `BetterAuthAdapter.googleAccount(String subject)` trả `String` hoặc null
- Route: `POST /billing/free-ai`

- [ ] **Step 1: `BillingApiTest`**: 8 mã tranh lượt cuối, cả khi chưa có dòng đếm: đúng một mã được, còn lại `QUOTA_EXCEEDED`; một mã gọi 8 lần cùng lúc trừ một lượt; `release` hai lần trả một lượt; `release` sau `commit` không trả; `commit` sau `release` không trừ; dùng lại mã đã trả hoặc của người khác ném `IllegalStateException`; tính năng không có trong gói là `FEATURE_LOCKED`; `HoldSweepJob` trả lượt treo 49 giờ, giữ lượt 47 giờ.
- [ ] **Step 2: `FreeAiTest`**: chưa nhận thì `FREE_AI_NOT_CLAIMED`; chưa liên kết thì `GOOGLE_REQUIRED`; một Google cho hai người cùng lúc thì một `FREE_AI_TAKEN`; gọi lại vẫn 200; hết trần ngày với 8 người cùng lúc thì `FREE_AI_SOLD_OUT` và không ai mất lượt riêng; phần Nói thử không làm mới; gói trả tiền không cần nhận và không trừ trần.
- [ ] **Step 3: Test auth**: thiếu hoặc sai khoá 403, có Google trả mã băm 64 ký tự và không lộ mã gốc, không có trả null.
- [ ] **Step 4: FAIL, viết code, PASS.**
- [ ] **Step 5: Commit** auth và billing riêng.

### Task 3: Đổi gói, cấp và thu gói

**Files:**
- Modify: `J/service/SubscriptionService.java` và `impl`
- Create: `J/controller/AdminBillingController.java`, `J/dto/request/GrantPlanRequest.java`
- Test: `T/SubscriptionTest.java`, `T/AdminPlanTest.java`

**Interfaces:**
- Produces `SubscriptionService`: `void pay(PaymentOrder order)`, `void refund(PaymentOrder order)` (thân ở Task 3, gọi ở Task 5, 6; chạy trong transaction của bên gọi), `MyPlanResponse grant(UUID actorId, UUID userId, GrantPlanRequest request)`, `MyPlanResponse revoke(UUID actorId, UUID userId)`
- Routes: `GET|PUT|DELETE /admin/billing/users/{userId}[/plan]`, quyền `billing:manage`

- [ ] **Step 1: `SubscriptionTest`**: mua mới, cộng dồn, mua lại sau khi hết hạn (`EXPIRED` + dòng mới), lên gói quy đổi ngày và mang lượt, gói thấp trả muộn đổi thành thời gian, mua liền ba gói trong một ngày thì tổng lượt đã dùng không về 0, đang trọn đời thì giữ nguyên.
- [ ] **Step 2: `AdminPlanTest`**: khách 401; học viên, người duyệt, admin thiếu 2FA 403; bật trọn đời rồi thấy ở `GET /billing/me`; bật lặp không tạo dòng mới; trọn đời kèm `endsAt`, gói tháng thiếu `endsAt`, `FREE` đều 400; thu gói về `FREE`, gọi lặp vẫn 200.
- [ ] **Step 3: FAIL, viết code, PASS, commit** `feat(billing): change, grant and revoke plans (BAND-23)`

### Task 4: PayOsAdapter

**Files:**
- Modify: `backend/pom.xml` (payos-java, bỏ `okhttp` đi kèm), `application.yml`, `ArchitectureRulesTest` (thêm `vn.payos.` vào danh sách client)
- Create: `I/payment/{PayOsAdapter,PayOsConfiguration,PayOsProperties}.java`
- Test: `backend/src/test/java/com/bandup/infrastructure/payment/{PayOsServer,PayOsAdapterTest}.java`

**Interfaces:**
- Produces `PayOsAdapter`:
  - `boolean configured()`
  - `String createLink(long orderCode, long amount, Instant expiresAt, String returnUrl)`, trả `checkoutUrl`
  - `LinkState find(long orderCode)`: `LinkState(LinkStatus status, long amountPaid)`; `LinkStatus` là `OPEN`, `PAID`, `CANCELLED`, `EXPIRED`, `FAILED`, `UNKNOWN`
  - `Optional<Notice> verify(String body)`; `Notice(long orderCode, long amount, String currency, String code, String reference, String paymentLinkId, String transactionDateTime)`
  - Lỗi mạng, HTTP, chữ ký phản hồi: ném `PayOsUnavailableException` không kèm nội dung
- `PayOsServer`: server HTTP giả ký phản hồi bằng `CryptoProviderImpl` của SDK, dùng lại ở Task 5.

- [ ] **Step 1: Test**: chữ ký khớp vector tự tính bằng `Mac` từ chuỗi viết tay; sai, thiếu, khoá khác, sửa số tiền, JSON hỏng, thiếu khoá server đều rỗng; trường lạ có chữ ký đúng vẫn nhận; tạo link gửi đúng `description` `BANDUP`, `expiredAt` theo giây; mã `101` là `UNKNOWN`; 500, treo và phản hồi sai chữ ký ném lỗi không chứa khoá.
- [ ] **Step 2: FAIL, viết code, PASS** cùng `StorageWiringTest,ObjectStorageTest` (chung OkHttp). **Commit** `feat(billing): add the payOS adapter (BAND-23)`

### Task 5: Đơn hàng, webhook, đối soát

**Files:**
- Create: `J/entity/{PaymentOrder,PaymentWebhookEvent}.java`, `J/service/{OrderService,WebhookService}.java` và `impl`, `J/controller/{OrderController,PayOsWebhookController}.java`, `J/job/OrderReconcileJob.java`, `J/dto/request/CreateOrderRequest.java`, `J/dto/response/OrderResponse.java`
- Modify: `common/security/{SecurityConfiguration,SessionFilter}.java`
- Test: `T/{OrderTest,WebhookTest,OrderReconcileTest}.java`

**Interfaces:**
- Produces `OrderService`: `create`, `list`, `get`, `void settle(UUID orderId)` (khoá đơn, bỏ qua `PAID` và `REFUNDED`), `void close(UUID orderId, OrderStatus status)` (chỉ từ `PENDING`)
- `SecurityConfiguration.PAYMENT_WEBHOOK = "/api/v1/billing/payos/webhook"`

- [ ] **Step 1: `OrderTest`**: giá lấy từ DB; chưa bán, `FREE`, `PRO_LIFETIME`, mã lạ là `PLAN_NOT_FOR_SALE`; đang trọn đời `PLAN_NOT_NEEDED`; xuống gói `PLAN_DOWNGRADE`; mua lại trả cùng đơn; payOS lỗi thì `FAILED` và 503; thiếu khoá 503 và không có đơn; đơn người khác 404; quá 5 lần một phút 429.
- [ ] **Step 2: `WebhookTest`**: các dòng của bảng webhook trong spec; 8 lần cùng lúc cấp một lần; đến sau `EXPIRED`, `CANCELLED`, `FAILED` vẫn cấp, sau `REFUNDED` thì không; không cần Origin, CSRF, cookie; `GET`, `/webhook/`, `/webhook/x`, `/billing/orders` không cookie vẫn 401 hoặc 403; DB không chứa tên và số tài khoản người chuyển.
- [ ] **Step 3: `OrderReconcileTest`**: `PAID` cấp gói; `PAID` thiếu tiền không cấp; ba trạng thái đóng; đơn mới dưới một phút bị bỏ qua; `UNKNOWN` quá hạn 5 phút thành `EXPIRED`; một đơn lỗi không chặn đơn sau; chạy cùng lúc với webhook cấp một lần.
- [ ] **Step 4: FAIL, viết code, PASS** cùng `SessionTest,ApiRateLimitTest`. **Commit** `feat(billing): sell plans through payOS (BAND-23)`

### Task 6: Hoàn tiền và danh sách đơn cho admin

**Files:** Modify `AdminBillingController`, `OrderService`; Test: `T/AdminOrderTest.java`

- [ ] **Step 1: Test**: lọc theo trạng thái, phân trang; hoàn đơn chưa trả `ORDER_NOT_PAID`; hoàn hai lần chỉ trừ một lần; hoàn ngay sau khi mua về `FREE`; cộng dồn hai đơn, hoàn một, còn một tháng; hoàn đơn 79k sau khi lên 99k trừ `79/99` tháng; trọn đời không đổi.
- [ ] **Step 2: FAIL, viết code, PASS, commit** `feat(billing): record refunds (BAND-23)`

### Task 7: Hợp đồng, cấu hình, tài liệu, kiểm tổng

- [ ] Bruno, `openapi.json`, type và thông báo lỗi frontend.
- [ ] `.env.example`, `compose.yml`, `deploy/compose.prod.yaml`, `backend/AGENTS.md` (một route công khai, luật client), thiết kế v2, `target.md`, `database.md`, `db/billing.sql`.
- [ ] `sh mvnw verify`; auth `typecheck`, `lint`, `format:check`, test; frontend `check-types`, `lint`, `test`; `deploy/check.sh`; gitleaks.
- [ ] Chạy Compose của worktree: đăng ký webhook giả ký bằng khoá thật ở máy, đơn thật tới payOS chỉ khi owner thử.
- [ ] Soát toàn nhánh, commit.
