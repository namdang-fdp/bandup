# BAND-14 — Publication registry và JobRunr

Trạng thái: **owner đã duyệt Q1–Q7** (2026-12-21) · Task: BAND-14 · Phụ thuộc: BAND-4, BAND-11, BAND-12 (xong) · Mở khoá: BAND-19, 24, 26, 27

## Mục đích

Dựng đường đi bền cho "việc xảy ra sau commit" theo [ADR-003](../../adr/003-jobs.md): module ghi trạng thái chờ và phát event trong transaction. Registry Spring Modulith lưu publication trên Postgres. Listener sau commit tạo job JobRunr có ID ổn định. Job chạy ngoài transaction request, có retry, và lỗi vĩnh viễn nhìn thấy được. Task này chỉ dựng khung và chứng minh bằng fixture test. Chấm AI thật thuộc BAND-24.

## Phạm vi

1. **Schema kỹ thuật `platform`** tách khỏi chín schema nghiệp vụ, chứa `event_publication` (Modulith) và `jobrunr_*` (JobRunr). Danh sách chín module trong `ModuleMigrations.MODULES` giữ nguyên.
2. **Publication registry.** Thêm `spring-modulith-starter-jdbc`. Bảng `platform.event_publication` dùng cấu trúc v2 của Modulith 2.2 (có `status`, `completion_attempts`). Flyway tạo bảng (Q1).
3. **JobRunr 9.1.1** (`jobrunr-spring-boot-4-starter`, hỗ trợ Boot 4, Jackson 3 và JDK 25). JobRunr tự migrate bảng của nó với `table-prefix: platform.` (Q1). Cấu hình nằm ở `infrastructure/job/`.
4. **Thứ tự khởi động.** Migration chạy xong trước khi JobRunr storage provider và registry Modulith đụng DB. BAND-12 để lại việc này cho task đầu tiên có bean đọc bảng lúc boot, tức là BAND-14.
5. **Phục hồi.** Phát lại publication chưa hoàn tất khi khởi động lại. Có thêm job định kỳ gửi lại publication bị treo (Q2).
6. **Khung idempotent hai lớp** (xem "Cơ chế"), ghi thành quy ước trong `backend/AGENTS.md` để các task port module làm theo.
7. **Quan sát lỗi vĩnh viễn** (Q4).
8. **Tài liệu.** Đổi ADR-003 sang Accepted (Q7). Cập nhật `database.md` (bảng framework nằm ở `platform`), `modules.md` §job, `backend/AGENTS.md` và README phần chạy local.

## Ngoài phạm vi

- Event và job nghiệp vụ thật (chấm Viết/Nói BAND-24, engagement BAND-27, analytics BAND-26). Task này chưa thêm event nào vào code main.
- Chuyển 4 `@Scheduled` của legacy sang JobRunr (làm khi port module tương ứng).
- Kafka hoặc externalization event.
- Metric Micrometer, alert và dashboard giám sát. BAND-14 chỉ để lại tín hiệu (log, trạng thái DB) cho task observability sau.
- Chạy nhiều instance backend. VPS chạy một instance (ADR-010). Republish lúc khởi động chỉ an toàn khi có một instance (xem "Rủi ro").

## Không được làm

Tạo FK từ `platform` sang schema nghiệp vụ. Bật `ddl-auto`. Mở dashboard JobRunr ra route công khai. Sửa `backend-legacy/`. Giữ transaction DB trong lúc gọi mạng.

## Cơ chế

```mermaid
sequenceDiagram
    participant S as Service (module)
    participant DB as Postgres
    participant L as Listener
    participant J as JobRunr
    participant W as Job
    S->>DB: tx: ghi PENDING + publication
    Note over S,DB: rollback = không có gì
    DB-->>L: sau commit
    L->>J: enqueue(id ổn định)
    J->>DB: ghi job (tx riêng)
    L->>DB: đánh dấu publication xong
    J->>W: chạy (retry, backoff)
    W->>DB: tx ngắn: ghi kết quả nếu còn PENDING
```

Các điểm đã kiểm trong mã nguồn JobRunr 9.1.1 và Modulith 2.2:

- `AbstractJobScheduler.saveJob` bắt `ConcurrentJobModificationException` khi trùng ID, ghi log "Skipped Job … already exists" và trả về bình thường. Enqueue lại cùng ID không tạo job thứ hai. Listener không cần tự bắt lỗi.
- JobRunr lấy connection riêng từ `DataSource` và tự commit, không tham gia transaction của listener. Nếu process chết sau khi enqueue mà trước khi publication được đánh dấu xong, lần phát lại sẽ enqueue cùng ID và bị bỏ qua.
- Mặc định `spring.modulith.events.completion=in-listener` (đánh dấu xong trước khi transaction listener commit) và `republish-outstanding-events-on-restart=false`. Task bật republish.
- JobRunr xoá job SUCCEEDED sau 36 giờ và xoá hẳn job DELETED sau 72 giờ. Vì vậy ID ổn định chỉ chặn trùng trong khoảng đó.

**Hai lớp idempotent (quy ước cho mọi job sau này):**

1. **ID job ổn định**, suy ra từ ID nghiệp vụ, ví dụ `JobIds.stable(loại việc, id bài chấm)`. Lớp này chặn trùng khi listener chạy lại.
2. **Ghi kết quả có điều kiện**: `UPDATE … SET … WHERE id = ? AND status = 'PENDING'`. Nếu không có dòng nào được cập nhật thì bỏ qua. Đây là bảo đảm thật, áp dụng cả khi job retry sau khi đã ghi kết quả, hoặc job bị tạo lại sau khi JobRunr đã xoá job cũ.

**Lỗi tạm và lỗi dữ liệu:**

- Lỗi tạm (mạng, 5xx, 429): job ném exception. JobRunr retry có backoff, giới hạn số lần theo `@Job(retries = …)`. Mặc định toàn cục giữ nguyên 10, mỗi job tự đặt.
- Lỗi dữ liệu (bản ghi không còn PENDING, dữ liệu sai): job ghi trạng thái thất bại có lý do vào bảng nghiệp vụ rồi kết thúc bình thường, không retry. Dùng `JobRunrException(msg, doNotRetry=true)` chỉ khi job không có chỗ nào để ghi lý do.
- Hết retry: job chuyển FAILED trong `platform.jobrunr_jobs`, xem Q4.

## Cấu trúc

```
backend/src/main/resources/db/platform/V1__event_publication.sql   DDL v2 của Modulith, copy nguyên văn
backend/src/main/java/com/bandup/infrastructure/
    database/ModuleMigrations.java      thêm bước migrate `platform` trước chín module
    database/MigrationConfiguration.java  chạy trước JobRunr và registry (thứ tự khởi động)
    job/JobConfiguration.java           cấu hình chung, job dọn/gửi lại publication (Q2)
    job/PublicationResubmitJob.java     (Q2)
backend/src/main/resources/application.yml   spring.modulith.events.*, jobrunr.*
backend/src/test/java/com/bandup/
    events/…                            kiểm thử nghiệm thu, xem dưới
    modules/practice/{event,event/listener,job}/Fixture*  fixture test, đúng luật ArchUnit
backend/src/test/resources/db/test/fixture/   bảng fixture_task cho test
```

Fixture đặt trong package test của `practice` vì chấm bài là nơi dùng đầu tiên. Fixture gồm `FixtureTaskRequestedEvent`, `FixtureTaskListener` và `FixtureTaskJob`, đúng hậu tố và vị trí theo luật 5 và 7 của ArchUnit. Bảng `fixture_task(id, status, result, attempts)` chỉ có trong test.

## Kiểm thử (Postgres 18 thật, "restart" là context Spring mới trên cùng DB)

| # | Nghiệm thu Kaneo | Test |
|---|---|---|
| 1 | Rollback không tạo việc | Service phát event trong tx rồi ném lỗi. Kết quả: 0 dòng `event_publication`, 0 job, `fixture_task` không đổi. |
| 2 | Restart giữa enqueue và xác nhận | Context A: listener enqueue rồi ném lỗi giả lập sập, publication chưa xong. Đóng A, mở B trên cùng DB (republish bật). Kết quả: listener chạy lại, enqueue bị bỏ qua vì trùng ID, chỉ 1 job, chỉ 1 hiệu ứng. |
| 3 | Retry trùng chỉ có một hiệu ứng | Job ghi kết quả rồi ném lỗi ở lần chạy đầu. JobRunr retry, lần sau `UPDATE … WHERE status='PENDING'` không cập nhật gì. Kết quả: `attempts ≥ 2`, `result` ghi đúng 1 lần. Kèm một biến thể tạo lại job (ID mới) cho bản ghi đã xong. |
| 4 | Lỗi vĩnh viễn quan sát được | (a) Lỗi dữ liệu: `fixture_task.status=FAILED` có lý do, job SUCCEEDED, không retry. (b) Hết retry (`retries=1`): job FAILED trong `platform.jobrunr_jobs` và có log ERROR kèm job id. (c) Publication bị listener ném lỗi liên tục vẫn ở trạng thái chưa xong và đọc được qua `FailedEventPublications` (API của Modulith 2.2). |
| 5 | Tách bảng kỹ thuật | Sửa `BaselineSchemaTest`: chín schema vẫn đúng 63 bảng. Ngoài chín schema chỉ có `platform`, và `platform` chỉ có `event_publication`, `jobrunr_*` cùng history của Flyway. |
| 6 | Kiểm phiên bản khi nâng thư viện | DDL trong `db/platform/V1` phải khớp `schemas/v2/schema-postgresql.sql` trong jar Modulith. Danh sách migration JobRunr đã áp dụng phải khớp danh sách ghim. Nâng thư viện làm đổi một trong hai thì test đỏ, buộc người nâng phải xem lại. |
| 7 | Khởi động | DB rỗng: app boot được, nghĩa là migration chạy trước JobRunr và registry. `HealthEndpointTest` và `ApiContractTest` vẫn xanh. Trong test, background server chỉ bật ở các test nghiệm thu, dashboard luôn tắt. |

Fixture ArchUnit cũ (`FixtureListener` dạng record rỗng) giữ nguyên. Luật 4 (chỉ `service.impl` và `job` dùng repository) áp dụng cho fixture mới.

## Lệnh

```
sh backend/mvnw -f backend/pom.xml spotless:apply
sh backend/mvnw -f backend/pom.xml verify
```

## Khác với plan ban đầu (ghi lại khi làm)

- **Không dùng abandon policy của Modulith.** Store JDBC của Modulith 2.2 không lưu được trạng thái ABANDONED, nên abandon thực chất là đánh dấu xong, và `completion-mode: delete` xoá luôn dòng đó. `PublicationResubmitJob` vì vậy chỉ gửi lại publication có `completion_attempts < 5`; quá ngưỡng thì publication nằm lại ở FAILED. Mỗi lần khởi động lại vẫn phát lại nó thêm một lần.
- **Bỏ dashboard JobRunr** (owner, 2026-12-22; thay Q5): Kaneo không yêu cầu, và dashboard không bind được `127.0.0.1`. Tắt ở mọi profile.
- **Bỏ kiểm drift của JobRunr** (owner, 2026-12-22; thay một nửa test 6): JobRunr tự migrate bảng của nó. `PlatformDriftTest` chỉ còn so DDL của Modulith.
- **Thêm staleness** (`spring.modulith.events.staleness.*` = 10 phút) để đúng ý "lỗi hoặc treo" của Q2: dòng kẹt chuyển sang FAILED rồi được job định kỳ gửi lại. `StalePublicationTest` kiểm việc này, đồng thời kiểm JobRunr tự chạy job theo lịch. `RestartRecoveryTest` đặt dòng ở PROCESSING trước khi "sập" để giống lúc process bị kill.
- **Không cần filter log lỗi riêng**: JobRunr tự log ERROR kèm job id khi job hết retry, và log WARN khi còn retry.
- **Thứ tự khởi động** dùng SPI `DatabaseInitializerDetector` của Boot (`ModuleMigrationsInitializerDetector`). Storage provider của JobRunr đã mang sẵn `@DependsOnDatabaseInitialization`.
- **ID job** dùng `UUID.nameUUIDFromBytes` (UUID v3, có sẵn trong JDK) thay vì v5. Hai loại đều ổn định theo tên.
- **Bảng fixture** tạo bằng DDL trong `FixtureApp`, không đặt trong `db/test/fixture/`. Không thêm `JobConfiguration`, vì cấu hình nằm hết trong `application.yml`.
- **Background server JobRunr vẫn chạy trong các test context cũ** (`HealthEndpointTest`, `ApiContractTest`). Test vẫn xanh và không chậm đi đáng kể, nên không tắt.
- **`FixtureApp` truyền override bằng tham số dòng lệnh**, vì `SpringApplicationBuilder.properties()` chỉ đặt giá trị mặc định và bị `application.yml` ghi đè.
- **Fixture đặt ở `com.bandup.modules.practice` trong test**: Modulith `verify()` và ArchUnit vẫn xanh.

## Giả định do tôi chọn (owner sửa được)

- Phiên bản: JobRunr 9.1.1, Modulith 2.2.0 (đã có BOM). Không thêm thư viện nào khác, trừ Awaitility nếu `spring-modulith-starter-test` chưa kéo sẵn.
- Schema tên `platform` (không phải `infra`/`jobs`) vì nó chứa bảng của nhiều framework.
- `poll-interval` của JobRunr để mặc định 15 giây ở prod, test hạ xuống mức tối thiểu JobRunr cho phép.
- ID job suy ra theo tên (xem "Khác với plan") để không cần lưu thêm ánh xạ.

## Rủi ro

- **BAND-13 đang làm** và cũng sửa `pom.xml`, `application.yml`, `compose.yml`. Bên merge sau sẽ phải rebase và xử lý conflict ở cả ba file.
- **Republish lúc khởi động** phát lại mọi publication chưa xong, kể cả cái đang được instance khác xử lý. Chỉ an toàn khi có một instance. Muốn chạy nhiều instance thì phải đổi sang cơ chế gửi lại theo staleness.
- **`table-prefix` có schema**: mã `DatabaseCreator` có nhánh xử lý schema, nhưng JobRunr không tự tạo schema. Vì vậy Flyway phải tạo `platform` trước, test 7 kiểm điều này.
- Fixture nằm trong package `practice` của test, có thể bị Modulith `verify()` tính vào module. Nếu vậy thì chuyển fixture sang package riêng và ghi lý do.

## Cần owner quyết

- **Q1. Ai tạo bảng?** Đề xuất: Flyway tạo `platform.event_publication` (DDL nhỏ, ổn định, tắt `schema-initialization`). JobRunr tự migrate `jobrunr_*` (18 script, có bảng `jobrunr_migrations` riêng), chỉ trỏ vào schema `platform`. Test 6 chặn drift cho cả hai. Phương án khác là chép 18 script JobRunr vào Flyway: kiểm soát chặt hơn nhưng mỗi lần nâng JobRunr phải chép tay.
- **Q2. Phục hồi.** Đề xuất làm cả hai: (a) `republish-outstanding-events-on-restart=true`; (b) job JobRunr định kỳ mỗi 5 phút gọi `FailedEventPublications.resubmit(ResubmissionOptions)` cho publication lỗi hoặc treo quá 10 phút, tối đa 5 lần (`completion_attempts`), quá ngưỡng thì giữ ở trạng thái lỗi cho người vận hành xử lý. Đây là "Cách phục hồi" ADR-003 còn treo.
- **Q3. Publication đã xong.** Đề xuất `completion-mode=delete`: xong thì xoá, bảng chỉ còn việc dở hoặc lỗi nên tuổi publication dễ đo. Phương án khác: `archive` (giữ lịch sử, cần thêm job dọn) hoặc `update` (mặc định, bảng phình).
- **Q4. "Quan sát được" nghĩa là gì?** Đề xuất ở mức tối thiểu: job FAILED ở `platform.jobrunr_jobs`, log ERROR có job id và lý do, publication lỗi đọc được bằng SQL. Không làm health DOWN vì sẽ khiến container bị restart vô ích. Metric và alert để task observability.
- **Q5. Dashboard JobRunr.** Dashboard OSS không có đăng nhập và chạy ở port riêng, nằm ngoài Spring Security. Đề xuất: chỉ bật ở profile `dev`, bind `127.0.0.1`, không map port trong compose prod. Phương án khác: tắt hẳn.
- **Q6. Dependency mới**: `spring-modulith-starter-jdbc`, `org.jobrunr:jobrunr-spring-boot-4-starter:9.1.1`. Chấp nhận?
- **Q7. Đổi ADR-003 sang Accepted** với cách phục hồi theo Q2 và quy ước hai lớp idempotent ở trên?
