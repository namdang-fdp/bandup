# Audit backend (Spring Boot) — BAND-1

- Ngày: 2026-12-20
- Phạm vi: `backend/` tại commit `dfdcbef` (main, 2026-02-01)
- Cách làm: chủ dự án audit bằng mắt trước (16 mục); Claude đối chiếu từng mục với code, ghi bằng chứng (file:dòng, số liệu), rồi bổ sung phát hiện mới.
- Giới hạn: chưa build/chạy được trong môi trường audit (Maven Central bị chặn ở sandbox); mọi kết luận dựa trên đọc code và lịch sử git.
- Đường dẫn Java viết tắt: `…/` = `backend/src/main/java/com/project/Band_Up/`

Mức độ: **🔴 Nghiêm trọng** (rủi ro bảo mật/dữ liệu, phải xử lý trước khi chạy thật) · **🟠 Cao** (chặn kiến trúc v2) · **🟡 Trung bình** (nợ kỹ thuật phải trả khi refactor) · **⚪ Thấp** (dọn dẹp).

---

## 1. Tóm tắt

Kết luận của chủ dự án ("mắc ói") **đúng**. Backend chạy được tính năng nhưng không có nền: không phân quyền, không chuẩn hoá API/lỗi, không migration, gần như không có test, cấu trúc xếp theo loại kỹ thuật thay vì theo nghiệp vụ.

Năm việc quan trọng nhất:

1. 🔴 **Secrets nằm trong lịch sử git của repo public** (mật khẩu ứng dụng Gmail, khoá AWS, private key CloudFront, khoá JWT, secret VNPay, mật khẩu Postgres). Phải thu hồi ngay, không chờ refactor (mục 3.1).
2. 🔴 **Không có phân quyền**: mọi request đều được phép, 0/152 endpoint có kiểm tra quyền; endpoint admin (nhập đề, tạo đề, xem toàn bộ tài khoản) mở cho bất kỳ ai; xem được bài làm của người khác (mục 3.2).
3. 🟠 **API không có chuẩn**: không envelope, lỗi trả mỗi nơi một kiểu, 74 chỗ `throw new RuntimeException` thành lỗi 500 thô, gần như không phân trang (mục 2, #14).
4. 🟠 **Không migration**: schema do Hibernate `ddl-auto` tự sinh; seed dữ liệu bằng script Bun ghi thẳng vào DB (mục 2, #4, #10).
5. 🟠 **Gọi AI đồng bộ bên trong transaction**: giữ kết nối DB tối đa 30 giây mỗi lần chấm (mục 3.3).

Nhiều thứ vẫn dùng lại được (mục 5): Dockerfile tốt, Spring Boot 3.5.5/Java 21 mới, quan hệ JPA đều LAZY, nội dung câu hỏi lưu `jsonb` linh hoạt (rất hợp cho adapter VSTEP), đã có presign upload và PayOS.

---

## 2. Đối chiếu 16 mục của chủ dự án

Ký hiệu: ✅ đúng · ◐ đúng một phần / có điều chỉnh · ↪ thuộc audit khác (BAND-2 frontend, BAND-3 AI + hạ tầng/CI), chỉ ghi phần liên quan backend.

| # | Mục | Kết quả | Bằng chứng / ghi chú |
|---|-----|---------|----------------------|
| 1 | Viết lại README | ↪ BAND-3 | README hiện mô tả kiến trúc AWS cũ. Viết lại sau khi chốt kiến trúc (BAND-4). |
| 2 | GitHub Actions thay Jenkins, CI/CD sang doco-cd | ✅ ↪ BAND-3 | Có `Jenkinsfile`, `backend/buildspec-backend.yml` (AWS CodeBuild). Workflow `check.yaml` phần backend **chỉ build và đẩy image lên Docker Hub, không chạy test, không quét**. |
| 3 | Gộp ai-services, speaking-ai, writing-ai, RAG flashcard thành một ai-service | ✅ ↪ BAND-3 | Phía backend: 3 config riêng (`AiWritingConfig`, `AiSpeakingConfig`, `AiFlashCardConfig`) trỏ 3 URL và một `api.key` dùng chung. Sẽ thành một client tới ai-service. |
| 4 | Seed dữ liệu bằng Flyway trong Spring, bỏ Bun | ✅ | `data-seed/seed.ts` (Bun + faker + pg) ghi thẳng vào DB, bỏ qua mọi ràng buộc của ứng dụng. Thêm: `src/main/resources/test-data-quizlet-stat.sql` (195 dòng) nằm lẫn trong resources. Đề xuất: schema bằng Flyway; dữ liệu giả cho dev đặt ở một location Flyway riêng chỉ bật ở profile `dev`, không bao giờ chạy ở prod. |
| 5 | Crawler dùng thư viện hiện đại; đổi tên thư mục; aws-infra thực chất là Terraform | ◐ ↪ BAND-3 | Phía backend có vấn đề lớn hơn: 3 service crawl (`CrawReadingTestService` 697 dòng, `CrawListeningTestService` 447, `CrawWritingTestService` 397) + `CrawTestController` 351 dòng, đọc JSON từ **đường dẫn Windows cứng** `D:\\Crawling-test\\…` (`application.properties:55`), và endpoint mở công khai. Đây là công cụ dev bị ship vào runtime. Đề xuất: gỡ khỏi backend, thay bằng công cụ nhập đề (E2). |
| 6 | Dọn .gitignore, .dockerignore, bỏ Jenkins | ✅ ↪ BAND-3 | `backend/.dockerignore` có; xem chung ở BAND-3. Thêm: 3 trang HTML test trong `src/main/resources/static/` (`test-webrtc.html`, `test-websocket.html`, `BandUp–RoomRealtime.html`) bị đóng gói vào jar → xoá. |
| 7 | Refactor frontend theo cấu trúc RoleCue, ReUI | ↪ BAND-2 | — |
| 8 | Thiếu test trầm trọng, CI/CD chưa chuẩn, chưa có Trivy, image chưa hợp doco-cd | ✅ | Backend có **đúng 1 test** (`contextLoads`, không assert gì). Không Testcontainers, không test tích hợp, CI không chạy test, không quét lỗ hổng. Dockerfile bản thân thì tốt (mục 5). |
| 9 | Email dùng Resend, bỏ SMTP trong Java, bỏ HTML test | ✅ | Gửi mail qua `JavaMailSender` + SMTP Gmail (`application.properties:45` tin cậy `smtp.gmail.com`) + template Thymeleaf. Khi chuyển sang Better Auth, mail xác thực/OTP thuộc service auth; backend chỉ còn mail nhắc học (E5) → gọi Resend qua HTTP API, bỏ `spring-boot-starter-mail` và Thymeleaf. |
| 10 | Flyway migration, tổ chức lại thư mục | ✅ | Không có Flyway/Liquibase. Schema do `spring.jpa.hibernate.ddl-auto=${…}` (`application.properties:6`) quyết định theo biến môi trường → schema prod phụ thuộc vào giá trị env lúc chạy. |
| 11 | Config một đống; bỏ VNPay, dùng PayOS | ◐ | Đúng về config: 16 class trong `configs/`, đọc thẳng tên biến môi trường bằng `@Value("${FRONTEND_URL}")` thay vì property có kiểu (`@ConfigurationProperties`), lẫn cả cấu hình công cụ crawl. **Điều chỉnh**: thanh toán **đã dùng PayOS** (`…/services/payment/PaymentSeviceImpl.java`, SDK `vn.payos`). VNPay chỉ còn là code chết (`VNpayConfig`, `vnp.*` trong properties, ~80 dòng comment trong `PaymentController`) → xoá. Luồng PayOS có vấn đề riêng, xem 3.6. |
| 12 | Cân nhắc Bruno thay Swagger, chuẩn tag/comment/mô tả API | ◐ | Swagger annotation nhiều, mô tả trộn Việt/Anh, không thống nhất tag. Lưu ý trước khi bỏ hẳn: spec OpenAPI vẫn có ích để **sinh type cho frontend** và làm hợp đồng API; Bruno đọc được OpenAPI. Đề xuất cho BAND-4: giữ springdoc sinh spec (không cần rải annotation), tắt Swagger UI ở prod, dùng Bruno làm bộ request/kịch bản test thủ công trong repo. Chủ dự án quyết. |
| 13 | Tổ chức theo domain (DDD) như RoleCue | ✅ | Hiện xếp theo loại kỹ thuật: `controllers/` 26 file, `dtos/` 127 file (29 thư mục con), `services/` 64, `entities/` 28, `repositories/` 27. Một tính năng (vd. bài làm) rải ở 5–6 thư mục. Tên package `Band_Up` có gạch dưới (không theo quy ước Java). |
| 14 | Chưa chuẩn hoá API, không envelope, lỗi lộn xộn, 500 trả thẳng ra ngoài, không phân trang, controller/handler khó hiểu | ✅ | Chi tiết bên dưới bảng. |
| 15 | Lịch dùng JobRunr; service tách interface/impl; Redis config rồi để đó? cache? | ◐ | Chi tiết bên dưới bảng. |
| 16 | Object storage dùng presign | ◐ | **Upload đã presign** (`S3ServiceImpl.createUploadPresignedUrl`). **Đọc file** thì đi qua link ký CloudFront (`createCloudFrontSignedUrl`), gọi rải rác trong ~12 service. Chuyển sang MinIO: một cổng `StorageService` (upload presign PUT, đọc presign GET, xoá), lưu **object key** trong DB thay vì URL (vd. `Answer.s3AudioUrl` đang lưu URL). |

### #14 chi tiết — API và lỗi

- **Kiểu trả về**: 28 endpoint `ResponseEntity<?>`, phần còn lại trả DTO/List/String/Void tuỳ hứng. Không có envelope chung.
- **Lỗi**: `GlobalExceptionHandler` chỉ bắt 4 loại (`ResourceNotFound`, `EmailAlreadyExisted`, `AuthenticationFailed`, validation). Validation trả `Map<field,message>`, 3 loại kia trả `ErrorMessage` → **hai định dạng lỗi khác nhau**. Không có handler bắt chung.
- **500 thô**: 74 chỗ `throw new RuntimeException(...)`, 12 `IllegalArgumentException`, 8 `IllegalStateException` → tất cả thành lỗi 500 mặc định của Spring. Nhiều chỗ bọc `catch (Exception e) { throw new RuntimeException(e); }` làm mất nguyên nhân.
- **Lộ thông tin**: `StatsController` tự bắt lỗi và trả `"Server error: " + e.getMessage()` (`…/controllers/StatsController.java:41,60`).
- **Phân trang**: chỉ 2 endpoint có (`BlogController`, `ProfileController`), và trả thẳng object `Page` của Spring (JSON nội bộ của Spring, không ổn định). Danh sách đề lấy `testRepository.findAll()` không giới hạn (`…/services/test/TestServiceImpl.java:45`).
- **Đặt tên route**: động từ trong path (`/create`, `/update`, `/deck/create`), PascalCase (`/FlashCard-generate`, `/Document-upload-url`), trộn `/api/...` và `/api/v1/...`.
- **"handler" khó hiểu**: package `handlers/` chứa `Oauth2SuccessHandler` và `listeners/`, trùng tên với khái niệm handler của Spring MVC; `exceptions/` lại chứa `GlobalExceptionHandler`.

Hướng chuẩn hoá (đề xuất cho BAND-4, đồng bộ với RoleCue): thành công `{"success": true, "data": …, "meta"?: {phân trang}}`; thất bại `{"success": false, "error": {"code": "…", "message": "…", "details"?: …}}`. Frontend rẽ nhánh theo `error.code` và tự dịch thông điệp qua i18n (khớp yêu cầu tiếng Việt mặc định). Exception nghiệp vụ có mã lỗi; handler chung map mọi thứ còn lại thành `INTERNAL_ERROR` không lộ chi tiết, log đầy đủ ở server.

### #15 chi tiết — lịch, service, Redis

- **Service interface/impl**: **đã có đủ** (29 interface / 29 impl). Giữ quy ước này, chỉ đổi chỗ đặt theo domain.
- **Lịch**: 4 `@Scheduled` rải rác (`RoomStatServiceImpl`, `QuizletStatServiceImpl`, `BlogStatServiceImpl`, `DeleteAttemptOngoingImpl`); `@EnableScheduling` khai báo 2 lần (`BandUpApplication.java:12`, `configs/ScheduleConfig.java:7`); cron không có múi giờ; không khoá chống chạy trùng. `DeleteAttemptOngoingImpl` gọi `attemptRepository.findAll()` rồi lọc trong bộ nhớ (tải cả bảng mỗi ngày). → JobRunr: job định kỳ khai báo một chỗ, có múi giờ, retry, dashboard, không chạy trùng; truy vấn lọc ở DB.
- **Redis không chết nhưng dùng sai và gần như không cần**:
  - `@EnableCaching` (`BandUpApplication.java:11`) nhưng **không có `@Cacheable`/`@CacheEvict` nào** → không có cache, nên cũng không có invalidation.
  - Chỉ 3 chỗ dùng: OTP (`OtpServiceImpl:17`, **khoá là email trần**, không tiền tố, không giới hạn số lần thử); đăng ký chờ xác nhận lưu nguyên entity `Account` kèm hash mật khẩu (`AccountServiceImpl:60`); đơn thanh toán `payment_order_*` **không TTL** (`PaymentSeviceImpl:76`).
  - Cả 3 đều biến mất sau refactor: OTP/đăng ký thuộc Better Auth; đơn thanh toán phải lưu trong Postgres. Backend chỉ giữ Redis khi thật sự cần (giới hạn tần suất, cache có chủ đích), với tiền tố `bandup:` và DB index riêng như thiết kế.

---

## 3. Phát hiện bổ sung

### 3.1 🔴 Secrets trong lịch sử git (repo public)

Repo `Ojt-BugHunters/band-up` là public. Lịch sử có các file chứa secret thật (chỉ liệt kê tên biến, không chép giá trị):

- `backend/.env.backend` (thêm ở `39b8758`, 2025-10-17; xoá ở `1680cf0`, 2025-10-22): `JWT_ACCESSKEY`, `JWT_REFRESHKEY`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `VNP_SECRET`, **`SPRING_MAIL_PASSWORD`** (mật khẩu ứng dụng Gmail), …
- `.env` gốc (cùng commit): `PG_PASS`, …
- `backend/key/private_key.pem` (private key CloudFront; nhiều commit 2025-10-20 → 2025-12-09).

Xoá file ở commit sau **không** gỡ được secret: lịch sử public, đã có fork. Viết lại lịch sử trên fork cũng không giúp vì repo org vẫn public.

Việc cần làm ngay (chủ dự án, không phụ thuộc refactor):
1. **Thu hồi mật khẩu ứng dụng Gmail** đã dùng cho `SPRING_MAIL_PASSWORD` (khả năng cao vẫn còn hiệu lực).
2. Xác nhận khoá AWS đã bị vô hiệu (tài khoản/IAM đã gỡ) và key pair CloudFront không còn.
3. Không tái sử dụng bất kỳ giá trị nào trong các file trên (JWT key, mật khẩu Postgres, VNPay secret) cho bản v2.
4. Từ nay secrets chỉ ở dạng mã hoá SOPS (theo thiết kế) + bật secret scanning (gitleaks) trong CI.

### 3.2 🔴 Không có phân quyền

- `SecurityConfig`: `.anyRequest().permitAll()` (`…/configs/SecurityConfig.java:40`), CSRF tắt (`:37`). Có `@EnableMethodSecurity` nhưng **0 `@PreAuthorize`** trên 152 endpoint. Không có kiểm tra vai trò Admin ở bất kỳ đâu (chỉ có kiểm tra Host trong phòng học).
- Hệ quả:
  - Ai cũng gọi được endpoint quản trị: nhập đề từ crawler, tạo/sửa đề, section, câu hỏi; `GET /accounts` trả danh sách **toàn bộ tài khoản** (`…/controllers/ProfileController.java:47`).
  - Xem bài làm của người khác qua `GET /by-user/{userId}` (`…/controllers/AttemptController.java:74`), không đối chiếu với người đang đăng nhập.
  - 75 endpoint dùng `@AuthenticationPrincipal JwtUserDetails`; khi không đăng nhập thì principal là `null` → NullPointerException → 500 thay vì 401.
- WebSocket STOMP `/ws`: cho mọi origin (`…/configs/WebsocketConfig.java:15`), không có interceptor xác thực khi CONNECT/SUBSCRIBE.
- Cookie `SameSite=None` (`…/controllers/AuthenticationController.java:58`) + CSRF tắt + mọi endpoint mở → dễ bị CSRF.

Hướng xử lý (BAND-4): từ chối mặc định; xác minh phiên Better Auth ở filter; vai trò tài khoản (`ADMIN`, `CONTENT_REVIEWER`, `USER`) tách khỏi vai trò trong phòng; kiểm tra quyền sở hữu tài nguyên ở tầng service; WebSocket xác thực bằng phiên/token ngắn hạn; mỗi quy tắc quyền có test.

### 3.3 🟠 Gọi AI đồng bộ trong transaction

`WritingAiEvaluationServiceImpl` đánh dấu `@Transactional` (`:50`) rồi gọi `restTemplate.exchange` tới dịch vụ AI (`:281`) với timeout 30 giây (`configs/RestTemplateConfig`). Mỗi lần chấm giữ một kết nối DB suốt thời gian chờ AI; không retry; chấm bài dài bằng LLM dễ vượt 30 giây. Speaking và flashcard cùng kiểu. → Job JobRunr: lưu bài nộp, trả về ngay, job gọi ai-service, lưu kết quả, frontend theo dõi trạng thái.

### 3.4 🟠 Điểm IELTS cài cứng — chỗ đặt adapter

- `IeltsAnswerServiceImpl.calculateBandScore` (`…/services/answer/IeltsAnswerServiceImpl.java:357`) dùng **một bảng quy đổi cố định** cho mọi bài (đó là bảng của Listening; Academic Reading có bảng khác), tham số `testId` không được dùng.
- `Attempt` có `score` (Integer) và `overallBand` (Double): khái niệm riêng của IELTS.
- Tin tốt: phần còn lại của domain đề khá trung tính — `Test.skillName`, `Section.metadata`, `Question.type` (chuỗi) + `Question.content` (`jsonb`), `Answer.answerContent` / `mistakes` (`jsonb`). Không phải đập.
- Chỗ cắm adapter (đề xuất cho BAND-4): `Test.examType` (`IELTS` | `VSTEP`); bộ đăng ký dạng câu hỏi theo kỳ thi; `ScoringPolicy` (IELTS: bảng theo kỹ năng; VSTEP: thang 10 làm tròn 0.5 + quy đổi bậc); điểm của `Attempt` chuyển sang trường trung tính (`raw_score`, `max_score`, `scaled_score`, `scale`, `level`); bộ tiêu chí chấm AI chọn theo `examType`.

### 3.5 🟡 Enum gộp nhiều khái niệm

- `Role` = `Member, Admin` (vai trò tài khoản) **cộng** `Host, Guest` (vai trò trong phòng học); dùng chung cho `Account.role` và `RoomMember.role`.
- `Status` = `Draft, Published` (vòng đời nội dung) **cộng** `PENDING, ENDED, ONGOING, PAUSED` (vòng đời bài làm), hoa thường lẫn lộn; dùng chung cho `Test`, `Section`, `Question`, `Attempt`, `AttemptSection`.
→ Tách thành enum riêng theo từng khái niệm khi chuyển sang Flyway (đổi giá trị trong DB bằng migration).

### 3.6 🟡 Luồng thanh toán PayOS

- Webhook có xác minh chữ ký (`payOS.webhooks().verify`), tốt.
- Nhưng: trạng thái đơn chỉ nằm trong Redis không TTL; không có bảng thanh toán trong DB (không đối soát được); không chống xử lý trùng (webhook gửi lại → thêm subscription lần nữa); không kiểm tra mã kết quả/số tiền; log bằng `System.out`; mỗi lần gọi tạo mới client `PayOS`.
- v2 chưa thu phí, nên chỉ cần: giữ tích hợp, chuyển đơn sang bảng Postgres có trạng thái và khoá chống trùng khi tới lúc mở thanh toán.

### 3.7 🟡 Logging và quan sát

108 `System.out.print*`, 4 `printStackTrace`, chỉ 14 class có `@Slf4j`. Không có Spring Actuator, không metrics, không log có cấu trúc. → SLF4J thống nhất, log JSON cho Loki, Actuator + Micrometer cho Prometheus (đã có trên VPS).

### 3.8 🟡 Chất lượng code

- 862 dòng code bị comment bỏ (vd. ~80 dòng VNPay trong `PaymentController`).
- 78 chỗ `@Autowired` field injection (nên dùng constructor injection, đã có Lombok `@RequiredArgsConstructor` ở một số nơi).
- 70 lời gọi `modelMapper.map` (ánh xạ bằng reflection, sai tên trường là im lặng). Đề xuất cho BAND-4: MapStruct (kiểm tra lúc compile) hoặc ánh xạ tay vào record.
- Lỗi chính tả trong tên (`PaymentSeviceImpl`), tên DTO không nhất quán (`BlogPosts` là DTO số nhiều cho một bài).
- Thời gian dùng `LocalDateTime` không múi giờ khắp nơi → nên `Instant`/`OffsetDateTime` lưu UTC.
- Hai SDK CloudFront cùng lúc (AWS SDK v2 `cloudfront` và v1 `aws-java-sdk-cloudfront`); `AsyncConfig` bật `@EnableAsync` nhưng không cấu hình executor.

### 3.9 ⚪ Khác

- `findAll()` trên bảng có thể lớn: `TestServiceImpl:45`, `BlogStatServiceImpl:33,80`, `DeleteAttemptOngoingImpl:43`.
- Cấu hình crawl với đường dẫn ổ D: nằm trong `application.properties` dùng chung cho mọi môi trường.

---

## 4. Những gì hết vai trò sau thiết kế v2

| Thành phần | Lý do | Xử lý |
|---|---|---|
| `SecurityConfig` hiện tại, `JwtFilter`, `JwtUtil`, `JwtConfig`, `Oauth2SuccessHandler`, `AuthenticationController`, OTP/đăng ký trong `services/authentication` | Better Auth lo đăng nhập | Thay bằng filter xác minh phiên + ánh xạ người dùng |
| `S3ServiceImpl` (CloudFront), `AWSConfig`, 2 SDK CloudFront, SDK S3 v2 cấu hình theo AWS | Chuyển MinIO | Cổng `StorageService` + adapter MinIO (vẫn dùng S3 API) |
| 3 config AI + gọi `RestTemplate` trực tiếp | Gộp ai-service | Một client ai-service + job JobRunr |
| `services/crawTest`, `CrawTestController`, `CrawTestConfiguration`, `craw-test.*` | Công cụ dev, thay bằng công cụ nhập đề E2 | Gỡ khỏi runtime |
| `VNpayConfig`, `vnp.*`, code VNPay comment | Code chết | Xoá |
| `JavaMailSender`, Thymeleaf, template mail | Mail xác thực sang Better Auth; mail nhắc học dùng Resend | Xoá; thêm client Resend khi làm E5 |
| 4 `@Scheduled`, `ScheduleConfig` | JobRunr | Chuyển thành job JobRunr |
| `static/*.html`, `test-data-quizlet-stat.sql` | File test lẫn vào jar | Xoá; dữ liệu dev qua Flyway profile `dev` |

## 5. Những gì giữ lại

- **Dockerfile**: nhiều tầng, cache Maven, giải nén layer của Spring Boot, chạy user không phải root. Chỉ cần bổ sung healthcheck và giới hạn heap JVM.
- **Nền tảng**: Spring Boot 3.5.5, Java 21, PostgreSQL.
- **JPA**: mọi quan hệ `LAZY` (0 `EAGER`), id UUID.
- **Mô hình đề trung tính**: `Question.content` và `Answer.mistakes` dạng `jsonb` → thêm VSTEP không phải đổi bảng câu hỏi.
- **Quy ước service interface/impl**.
- **Upload presign** (logic chuyển sang MinIO gần như nguyên vẹn).
- **Tích hợp PayOS** có xác minh webhook (làm lại phần lưu trạng thái khi mở thanh toán).
- **Logic nghiệp vụ** của phòng học, phiên học, flashcard/deck, blog: giữ hành vi, chuyển vào cấu trúc domain mới, không đầu tư thêm.

## 6. Câu hỏi để chốt ở BAND-4

1. Swagger: giữ springdoc chỉ để sinh spec (cho type frontend) + Bruno, hay bỏ hẳn OpenAPI? (mục #12)
2. Ánh xạ DTO: MapStruct hay ánh xạ tay vào record? (mục 3.8)
3. Cấu trúc package theo domain cụ thể: danh sách module (`identity`, `exam`, `attempt`, `vocabulary`, `content`, `ai`, `room`, `blog`, `billing`, `analytics`…) và quy tắc phụ thuộc giữa chúng; có cần kiểm tra ranh giới bằng ArchUnit/Spring Modulith không.
4. Dữ liệu cũ: DB mới hoàn toàn (dữ liệu AWS đã mất) → Flyway baseline viết lại schema sạch thay vì sinh từ `ddl-auto` hiện tại.
5. Quy ước API: snake_case hay camelCase cho JSON; tiền tố `/api/v1`.
