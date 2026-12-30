# Kiến trúc backend: modular monolith

- Trạng thái: đã chốt với owner (2026-12-20), BAND-5
- Nền tảng: Spring Boot 4, Java 25, Spring Modulith 2, ArchUnit

## 1. Quyết định

Backend là **một ứng dụng Spring Boot (modular monolith)**: deploy một lần, nhưng ranh giới module được máy kiểm tra (Spring Modulith `ApplicationModules.of(...).verify()` + test ArchUnit trong CI). Không tách microservice.

## 2. Module và tầng

| Tầng | Module | Trách nhiệm |
|---|---|---|
| Cùng học | `room` | phòng học, có mặt, đồng hồ và phiên học, việc cần làm, chat, cuộc gọi, lịch phòng, báo cáo |
| Quan sát | `analytics` | sự kiện làm bài, suy luận độ tự tin, tiến độ, sẵn sàng, thống kê câu hỏi |
| Quan sát | `engagement` | mục tiêu ngày, chuỗi ngày học, XP, huy hiệu, kỷ lục, giải đấu tuần, nhắc học (email/push), thông báo trong web. Nghe event của `room` cho lời mời, nhắc giờ học và chuỗi ngày |
| Học | `practice` | bài làm, chấm điểm, chấm AI Viết/Nói, giám khảo Nói live, thi thử |
| Học | `vocabulary` | kho từ cá nhân, kho bộ thẻ chung có duyệt, từ của bài đã nộp, ôn lặp lại ngắt quãng, "biến ý thành câu" |
| Nội dung | `content` | ngân hàng đề, adapter kỳ thi IELTS/VSTEP, duyệt đề, nhập đề, AI sinh đề, bộ chủ đề |
| Nhận nội dung | `intake` | nhận nội dung theo lô từ người, agent và script, qua HTTP hoặc MCP; duyệt, đăng, gỡ cả lô |
| Nền | `identity` | người dùng (ánh xạ Better Auth), RBAC, hồ sơ học |
| Nền | `billing` | gói, quyền dùng tính năng AI, thanh toán PayOS |
| Theo dõi | `monitor` | lượt mở trang, lượt gọi theo route, lỗi, sức khoẻ dịch vụ, việc nền, cảnh báo (Discord và trong web), số liệu cho trang quản trị. Chỉ đọc các module dưới |
| Nền | `control` | công tắc tính năng (tắt, chọn người, mọi người), hạn mức, thông báo toàn web, nhật ký quản trị |
| Quan sát | `community` | bạn bè, blog, bình luận dưới bài viết và dưới đề |
| Nền | `town` | trò chuyện với Tom trong hẻm cà phê: số câu của mỗi lần Tom ghé, trần tiền mỗi ngày |

`room` là tầng trên cùng từ [ADR-014](../adr/014-study-rooms.md): module này gọi xuống mọi tầng dưới, không module nào gọi `room`, chỉ nghe event của nó. `community` được mở cho phần bạn bè tại [ADR-013](../adr/013-community-friends.md), cho blog và bình luận tại [ADR-015](../adr/015-blog.md).

`vocabulary` đứng trên `practice` (BAND-131): nó hỏi `practice.api` về bài đã nộp (từ đã lưu, số chỗ tô, điểm lần gần nhất) và nghe `AttemptSubmittedEvent`. `practice` không gọi `vocabulary`. Chữ trong ghi chú và nháp không đi qua `practice.api`.

`control` là tầng thấp nhất: mọi module hỏi được nó, nó không hỏi ai. `monitor` ở trên cùng: nó đọc `api/` của các module khác, không module nào gọi nó ([ADR-017](../adr/017-control-and-monitor.md)).

`town` chỉ gọi `control` và ai-service, không module nào gọi nó (BAND-72). Hẻm nhiều người vẫn thuộc `room`.

Ngoài module: `common` (không nghiệp vụ) và `infrastructure` (adapter kỹ thuật).

## 3. Quy tắc giao tiếp

1. **Tầng trên gọi tầng dưới**: gọi đồng bộ, **chỉ qua API công khai** của module (`api/`: interface + DTO record). Không đụng entity/repository của module khác.
   Khi tầng dưới cần **hỏi** tầng trên trước khi trả lời, nó khai báo interface trong `api/` của mình và tầng trên cài đặt, như `identity.api.PageGuard` do `community` cài đặt (BAND-94) và `content.api.ExamWatch` do `practice` cài đặt (BAND-53). `intake.api.IntakeHandler` đi xa hơn: nó có cả lệnh (tạo, đăng, gỡ), và module sở hữu nội dung cài đặt: `content` (đề, bài nghe), `vocabulary` (bộ thẻ, câu hỏi), `community` (bài blog) ([ADR-016](../adr/016-intake.md)). Code vẫn chỉ phụ thuộc một chiều.
   Xoá một tài khoản cần mọi module, nên interface nằm ở `common.erasure.PersonalData` (BAND-79): mỗi module cài đặt một `*ErasureServiceImpl` xoá đúng schema của mình, `identity` ra lệnh và gọi lần lượt theo `PersonalData.ORDER`. Không module nào xoá hộ module khác. Bảng mới có cột trỏ tới người dùng phải khai báo trong [danh sách dữ liệu người dùng](personal-data.md), thiếu thì CI đỏ.
   Thẻ tên trong hẻm cần chuỗi ngày và hạng, mà `engagement` đã nghe event của `room`, nên `room` hỏi qua `common.standing.LearnerStandings` và `engagement` trả lời.
2. **Tầng dưới báo lên, module cùng tầng báo nhau**: **chỉ bằng domain event** (record trong `event/`), nghe bằng `@ApplicationModuleListener` (chạy sau commit). Event publication registry của Spring Modulith lưu trên Postgres để không mất event khi lỗi/sập.
3. **Không dùng broker.** Không dùng Kafka (`core_kafka` trên VPS). Đường lui khi cần tách service: event externalization của Spring Modulith.
4. **Event khác job.** Event = chuyện đã xảy ra. Job JobRunr = việc cần làm, có retry, có lịch (gọi ai-service, sinh đề, OCR, nhắc học). Listener có thể tạo job.
5. **Transaction không vượt module.** Nhất quán giữa module là nhất quán sau qua event. Listener phải idempotent.
6. **Dữ liệu**: mỗi module một schema Postgres riêng. **Không có khoá ngoại xuyên module**, không quan hệ JPA xuyên module, chỉ lưu ID; dữ liệu liên quan được dọn qua event.
7. **Màn hình tổng hợp**: frontend gọi nhiều API, hoặc module tầng trên giữ read model cập nhật qua event. Không có module trung gian join mọi thứ.

## 4. Cấu trúc package

```
com.bandup
├── common/                  không nghiệp vụ, không import modules/
│   ├── config/              Swagger, CORS, API versioning, Jackson
│   ├── exception/           ErrorCode, ApiException, GlobalExceptionHandler
│   ├── response/            ApiResponse (envelope), PageResponse
│   └── security/            CurrentUser, annotation RBAC
├── infrastructure/          adapter kỹ thuật, không import modules/
│   ├── auth/                xác minh phiên Better Auth
│   ├── persistence/         BaseEntity, UuidV7
│   ├── cache/redis/         keys/, helper/ (tiền tố bandup:, TTL bắt buộc)
│   ├── storage/             ObjectStorage: form tải lên ký, promote, URL đọc, xoá (MinIO)
│   ├── ai/                  client ai-service
│   ├── mail/                Resend
│   ├── payment/             payOS: tạo link, hỏi đơn, kiểm chữ ký webhook
│   ├── realtime/            WebSocket: bắt tay, kênh, phát tin, kiểm lại phiên
│   ├── video/               VideoProvider: chuyển tiếp hình và tiếng (Cloudflare Realtime)
│   ├── ratelimit/           RateLimiter: giới hạn tần suất theo người dùng và IP
│   └── job/                 JobIds, job kỹ thuật (gửi lại publication)
└── modules/
    └── <module>/
        ├── api/             CỔNG DUY NHẤT cho module khác: <Module>Api + api/dto (record)
        ├── event/           event module phát ra (public)
        │   └── listener/    nghe event của module khác
        ├── controller/      chỉ nhận request, gọi service, trả ApiResponse
        ├── dto/
        │   ├── request/
        │   └── response/
        ├── service/         interface
        │   └── impl/        cài đặt
        ├── entity/
        ├── repository/
        ├── mapper/          MapStruct
        ├── enumType/
        ├── policy/          luật nghiệp vụ thay được (vd. ScoringPolicy)
        ├── job/             job JobRunr
        ├── exception/       mã lỗi của module (enum implements ErrorCode)
        └── package-info.java  mô tả module + dependency cho Modulith
```

### Module to chia mảng con

Chỉ `practice` và `content`. Mỗi mảng con dùng lại đúng bộ thư mục chuẩn (`controller/`, `service/impl/`, `entity/`, `repository/`, ...). `api/` và `event/` chỉ có **một** ở cấp module.

| Module | Mảng con |
|---|---|
| `practice` | `attempt` (làm bài, lưu đáp án, nộp) · `scoring` (chấm Nghe/Đọc, policy IELTS/VSTEP, job chấm AI Viết/Nói) · `speaking` (phòng nói với giám khảo 3D, vé, bản ghi, chấm Nói, BAND-76) · `mockexam` (phòng thi thử full) · `listening` (kho bài, nghe chép và nói theo từng câu, BAND-85) |
| `content` | `catalog` (đề/phần/câu/media + adapter kỳ thi) · `review` (Nháp → Chờ duyệt → Xuất bản, lịch sử duyệt, cờ lỗi) · `importing` (nhập đề từ JSON, hoặc AI đọc Word, PDF, ảnh và chữ dán) · `generation` (AI sinh đề) · `topic` (bộ chủ đề VSTEP) · `lesson` (bài nghe ngắn không phải đề thi, BAND-85) |

- Giữa các mảng con cùng module: gọi qua `service` interface của mảng kia; được đọc entity và dùng `dto`, `enumType` của mảng kia (để `importing` nhận đúng `SaveTestRequest` của `catalog`, không chép lại); **không** dùng `repository` của mảng khác.
- Chặn lộ đề khi thi thử (BAND-53): mọi API trả đáp án, lời thoại hay câu hỏi của một đề phải hỏi `ContentApi.checkExamSeal` (hoặc `ExamSealService` bên trong `content`) trước khi trả lời. Đang thi thì nhận `TEST_UNDER_EXAM`, tính cả các phiên bản khác của đề.
- Báo lỗi đề (BAND-54): route nằm ở `practice`, vì chỉ nó biết ai đã làm đề và đã nộp chưa. `ContentApi.flag` là lệnh ghi duy nhất của `ContentApi`; `catalog` kiểm câu thuộc đề rồi giao cho `review`.
- `generation` tạo **bản nháp** qua `TestDraftService.createGenerated`, rồi đi cùng đường duyệt như `importing`. Không bao giờ tự xuất bản. Đây là đường duy nhất gắn nguồn `AI_GENERATED`; `catalog` giữ nguồn này khi lưu và khi tạo phiên bản mới (BAND-57).
- `AiWorkService`, `running_ai_work` và trần chi phí AI mỗi ngày nằm ở tầng chung của `content` (`content/service`, `content/policy`…), vì cả `importing` lẫn `generation` dùng.
- `speaking` có API nội bộ `/internal/v1/speaking` cho ai-service, xác thực bằng `AI_SERVICE_KEY` và ẩn khỏi OpenAPI. Tính năng khác mở phòng qua `SpeakingService`, không đọc bảng của nó: xem [phòng nói](../integration/speaking-room.md).
- `topic` giữ bốn bảng `topic*` và `sentence_frame`, không đi qua `catalog` vì chủ đề không phải đề thi. Đề xuất cho task làm `topic`, chưa sửa DB: bảng `topic_review` riêng cùng hình dạng với `test_review`, và cột `generation_job.topic_id`. Lý do ở [spec BAND-21](../superpowers/specs/2026-12-23-band-21-content-admin-design.md).
- Danh sách mảng con **cố định**. Thêm mảng con = quyết định có ghi chép: sửa tài liệu này và test cùng lúc. Agent không tự tạo mảng mới.
- Các module khác không có mảng con.

## 5. Luật kiểm tra tự động

Viết thành test ArchUnit, mỗi luật có `because(...)` giải thích lý do; Spring Modulith `verify()` kiểm ranh giới module và phụ thuộc vòng.

1. Module khác chỉ được import `api..` và `event` (không gồm `event.listener`).
2. Controller chỉ gọi service; không gọi repository, không nhận/trả entity.
3. Entity không rời module (không nằm trong `api`, `event`, `dto`).
4. Repository chỉ dùng trong `service.impl` và `job` của chính module (chính mảng con).
5. Listener chỉ ở `event.listener`; job chỉ ở `job`; mapper chỉ ở `mapper`.
6. Module không dùng trực tiếp `RedisTemplate`, `RestTemplate`/`RestClient`, client S3/MinIO, SDK payOS, SDK email: phải qua `infrastructure`.
7. Hậu tố tên bắt buộc: `*Controller`, `*Service`/`*ServiceImpl`, `*Repository`, `*Mapper`, `*Request`/`*Response`, `*Event`, `*Listener`, `*Job`, `*Policy`.
8. `common` và `infrastructure` không import `modules`.

## 6. Quy ước khác đã chốt

- API: tiền tố `/api/v1`, version quản lý tập trung bằng API versioning của Spring Framework 7; JSON camelCase; envelope `{success, data, meta?}` / `{success: false, error: {code, message, details?}}`; frontend dịch thông điệp theo `error.code`.
- Phân quyền: RBAC + `@PreAuthorize`, từ chối mặc định.
- Tài liệu API: Swagger (springdoc) có ghi chú đầy đủ + bộ request Bruno trong repo.
- Ánh xạ: MapStruct. Migration: Flyway. Job: JobRunr.
- Redis: Spring Cache cho cache đọc (tên cache + TTL khai báo theo module, chỉ cache DTO, xoá cache trên hàm ghi, xuyên module qua event); mọi dùng khác qua helper có kiểu. Chưa cache gì cho đến khi đo thấy cần.
