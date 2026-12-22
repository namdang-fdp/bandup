# BAND-12 — Flyway V1 cho chín schema

Trạng thái: **owner đã duyệt Q1–Q6** (2026-12-21) · Task: BAND-12 · Phụ thuộc: BAND-4 (xong), BAND-10 (đã merge) · Mở khoá: BAND-13, 14, 16

## Mục đích

Biến [thiết kế 63 bảng](../../architecture/database.md) thành migration chạy được trên Postgres 18 sạch, để các task sau (Better Auth, JobRunr, ai-service, port module) có DB thật. Theo [target.md §Dữ liệu và migration](../../architecture/target.md) và [ADR-001](../../adr/001-modules.md).

## Phạm vi

1. **Chín bộ migration.** Chuyển `docs/architecture/db/*.sql` trừ `auth.sql` thành `backend/src/main/resources/db/migration/<module>/V1__baseline.sql`. Mỗi module một location, một schema mặc định, một `flyway_schema_history` riêng trong schema đó.
2. **Hoàn thiện ràng buộc** trong V1 (chi tiết ở mục dưới): `CHECK` cho mọi cột trạng thái/mã đóng, `UNIQUE` phục vụ idempotency, index cho mọi FK trong module. Không thêm FK xuyên schema.
3. **Chạy migration lúc khởi động.** Chín bean Flyway, chạy tuần tự identity → billing → content → practice → vocabulary → analytics → engagement → room → community; lỗi ở schema nào thì dừng khởi động. `clean` tắt ở mọi profile.
4. **Seed dev riêng.** Location `db/dev/<module>/`, history riêng `flyway_seed_history`, chỉ bật khi profile `dev`. Không có seed khi chạy `prod`.
5. **Flyway tự tạo schema.** Mỗi instance có `createSchemas=true`; role `bandup` là chủ database nên đủ quyền. Không có script provisioning.
6. **Hạ tầng test/chạy.** Thêm datasource + Testcontainers `postgres:18`; compose nâng Postgres 16 → 18 và nối `backend` vào DB (BAND-10 để lại việc này cho BAND-12).
7. **Tài liệu.** Cập nhật `database.md` (trạng thái, nguồn sự thật, cách xử lý khi migration lỗi) và README mục chạy local.

## Ngoài phạm vi

- Schema `auth` (Better Auth tự migrate, BAND-13). `ai_cost` (ai-service, BAND-16). Bảng `event_publication` và `jobrunr_*` (BAND-14).
- JPA, entity, repository, Hibernate validate (task port module). Thứ tự "migration trước Hibernate validate" được ghi lại và chốt ở task đầu tiên có entity (BAND-19), BAND-12 chỉ chạy migration khi context khởi động (`MigrationConfig`); task đó tự chốt cách sắp thứ tự.
- Dữ liệu tham chiếu thật cho prod (role, permission, plan): xem Q1.
- Trigger, giá trị mặc định cột, `ON DELETE CASCADE`, ràng buộc bất biến đề đã xuất bản ở mức DB (xem "Giả định").
- Nhập DB AWS cũ hoặc seed crawl (target.md cấm).

## Không được làm

Chạy script deploy cũ. Đưa secret, `.env` hoặc dữ liệu thật vào Git. Dùng `ddl-auto`. Sửa `backend-legacy/`. Tạo FK xuyên schema. Bật seed ngoài profile `dev`.

## Cấu trúc

```
backend/
  src/main/resources/db/migration/<module>/   V1__baseline.sql ×9          (mọi profile)
  src/main/resources/db/dev/<module>/         V1__dev_seed.sql             (chỉ profile dev, có thể thiếu ở module trống)
  src/main/java/com/bandup/infrastructure/database/
      ModuleMigrations.java                   chạy tuần tự, fail-fast, clean tắt
      MigrationConfig.java                    chạy migration lúc khởi động, bật seed khi profile dev
  src/test/java/com/bandup/database/          xem "Kiểm thử"
```

Danh sách chín tên module là hằng số trong `ModuleMigrations`; BAND-11 sẽ có test so khớp với Modulith.

## Quy ước migration

- Giữ tên bảng có tiền tố schema như thiết kế (`identity.app_user`); không phụ thuộc `search_path`.
- Thứ tự bảng trong file theo phụ thuộc FK. Thiết kế hiện có hai tham chiếu tiến cần sắp lại: `billing.subscription → payment_order` và `practice.ai_grading → speaking_session`.
- Comment SQL bằng tiếng Anh, ngắn; comment liệt kê giá trị trong thiết kế được thay bằng `CHECK`.
- Tên ràng buộc tường minh: `ck_<table>_<column>`, `uq_<table>_<cols>`, `ix_<table>_<cols>`, `fk_<table>_<col>` — để lỗi và test đọc được.
- `CHECK (col IN (...))` cho cột có tập giá trị **đóng** trong comment thiết kế. Bỏ qua cột do adapter kiểm (`part_code`, `question_type`, `difficulty`, `target_level`) và cột mở (`permission.code`, `plan_feature.feature_code`, `*.model`).
- Sau V1 chỉ thêm migration mới (V2…), không sửa V1.

## Ràng buộc bổ sung ngoài comment thiết kế (cần owner duyệt — Q4)

| Bảng | Ràng buộc | Lý do |
|---|---|---|
| `content.media_asset` | `CHECK num_nonnulls(section_id, group_id, question_id) = 1` | đã ghi trong thiết kế |
| `practice.ai_grading` | `CHECK num_nonnulls(answer_id, speaking_session_id) = 1` | đã ghi trong thiết kế |
| `community.comment` | `CHECK num_nonnulls(post_id, test_id) = 1` | bình luận thuộc đúng một đối tượng (thiết kế thiếu) |
| `community.friendship` | `CHECK requester_id <> addressee_id`; UNIQUE cặp không thứ tự `(LEAST, GREATEST)` | không tự kết bạn, không trùng chiều ngược |
| `community.post_reaction` | `UNIQUE (post_id, user_id)` | một phản ứng mỗi người mỗi bài |
| `content.section / question_group / question` | `UNIQUE (parent, order_index)` | thứ tự ổn định, import lặp không nhân đôi |
| `content.topic` | `UNIQUE (exam_code, skill, slug)` | |
| `practice.attempt_section` | `UNIQUE (attempt_id, order_index)` | |
| `practice.answer` | `UNIQUE (attempt_section_id, question_id)` | lưu đáp án idempotent |
| `practice.score_result` | `UNIQUE NULLS NOT DISTINCT (attempt_id, attempt_section_id, skill, scoring_policy)` | tính điểm lại không tạo bản trùng (PG ≥ 15) |
| `vocabulary.review_state` | `UNIQUE (user_id, vocab_item_id, direction)` | |
| `analytics.question_signal` | `UNIQUE (attempt_id, question_id)` | tính lại tín hiệu idempotent |
| `analytics.user_baseline` | `UNIQUE (user_id, skill, question_type)` | |
| `analytics.skill_progress` | `UNIQUE (attempt_id, skill)` | |
| `engagement.daily_activity` | `UNIQUE (user_id, activity_date)` | |
| `billing.plan_feature` | `UNIQUE (plan_id, feature_code)` | |
| `billing.feature_usage` | `UNIQUE (user_id, feature_code, period_start)` | |
| `billing.subscription` | partial `UNIQUE (user_id) WHERE status = 'ACTIVE'` | một gói ACTIVE mỗi người |
| `room.room_member` | partial `UNIQUE (room_id, user_id) WHERE left_at IS NULL` | |
| số học | `price_vnd`, `amount_vnd`, `points`, `points_awarded`, `scaled_score`, `monthly_quota`, `used_count`, `*_ms`, `size_bytes`, `page_count`, `*_count`, `reps`, `lapses`, `*_length`, `target_*`, `minutes`, `*_done`, `paused_seconds`, `view_count` ≥ 0; `duration_seconds`, `time_limit_seconds`, `max_members` > 0; `sure_ratio` ∈ [0,1]; `ends_at > starts_at` | dữ liệu rác bị chặn tại DB |
| `exam_code`, `skill`, `skill_progress.mode` | cùng tập giá trị với cột gốc (`IELTS\|VSTEP`; `LISTENING\|READING\|WRITING\|SPEAKING`; `PRACTICE\|MOCK_EXAM`) ở mọi bảng lặp lại chúng | thêm khi triển khai: thiết kế chỉ ghi comment ở một bảng, các bảng còn lại cùng miền |
| `content.test` | `status = 'PUBLISHED'` ⇒ `published_at IS NOT NULL` | |

## Khác với plan ban đầu (ghi lại khi làm)

- Bảng `flyway_seed_history` có thêm hàng baseline version 0 vì schema đã có dữ liệu khi Flyway tạo bảng history thứ hai; V1 của seed vẫn chạy.
- `failOnMissingLocations=true`: location sai chính tả làm dừng khởi động thay vì "không có gì để migrate".
- `compose.yml`: `env_file` của frontend thành tuỳ chọn để `docker compose up postgres` chạy được trên checkout mới; volume Postgres đổi sang `/var/lib/postgresql` theo layout của image 18.
- Không có `application-dev.yml` (không có gì để cấu hình); profile `dev` là công tắc duy nhất.
- Các nhóm V1 được sinh một lần bằng script từ DDL thiết kế rồi kiểm từng cột, kiểu, NOT NULL, số PK/FK với DB sau migrate (0 lệch); commit gộp một lần thay vì theo nhóm.

## Giả định do tôi chọn (owner sửa được)

- **Không có default cột và trigger.** Ứng dụng sinh UUID v7 và `created_at`/`updated_at`, đúng thiết kế đã duyệt. Seed dùng `uuidv7()` của Postgres 18 hoặc UUID cố định.
- **FK trong module mặc định `NO ACTION`**, không `CASCADE`: xoá mềm (`deleted_at`, `status`) và dọn qua event theo `modules.md`.
- **Một role DB cho app và migration** (`bandup`, theo ADR-010), sở hữu cả chín schema. Không tách role migrator ở V1.
- **Flyway tạo schema** (`createSchemas=true`). Tách role migrate khỏi role app về sau thì role migrate cần `CREATE` trên database.
- **Đề đã xuất bản bất biến** do tầng dịch vụ đảm bảo, không bằng trigger DB.
- **Nguồn sự thật sau V1 là migration.** `docs/architecture/db/*.sql` và `bandup-db.drawio` giữ làm snapshot thiết kế, thêm ghi chú ở `database.md`. Không sinh lại sơ đồ trong task này.

## Kiểm thử (Testcontainers `postgres:18`, một container dùng chung)

| # | Kiểm | Cách |
|---|---|---|
| 1 | DB sạch có đúng 63 bảng nghiệp vụ, chia 6/6/15/7/7/5/5/6/6 | đếm `information_schema.tables` trừ `flyway_%`; so từng schema |
| 2 | Mỗi schema có history V1 `success=true`; không có schema `auth`, `event_publication`, `jobrunr_*`, `ai_cost` | truy vấn catalog |
| 3 | Chạy lại không đổi | migrate lần 2 trả 0 migration; ảnh chụp (checksum history + cột + ràng buộc + index) trước/sau bằng nhau; khởi động context lần 2 trên cùng DB |
| 4 | `validate` xanh cho cả chín schema | `Flyway.validate()` |
| 5 | Không có FK xuyên schema | `pg_constraint` contype `f` có `connamespace ≠ confrelid.relnamespace` = 0; **test âm**: schema tạm có FK xuyên được bắt |
| 6 | Mọi FK có index dẫn đầu bằng cột FK | truy vấn `pg_index`; test âm với bảng tạm thiếu index |
| 7 | CHECK sai bị từ chối | 7 test, mỗi loại ràng buộc một ca đại diện: CHECK enum, CHECK số, CHECK nhiều cột, UNIQUE, UNIQUE từng phần, UNIQUE theo biểu thức, `NULLS NOT DISTINCT` (SQLSTATE `23514`/`23505`). Không kiểm từng CHECK của 63 bảng |
| 8 | Lỗi một schema thì dừng khởi động | location lỗi trỏ vào bộ test; exception, các schema sau không chạy |
| 9 | Seed: profile mặc định không có `flyway_seed_history` và `identity.role` rỗng; profile `dev` có seed; chạy lại seed không đổi; `dev`+`prod` cùng bật thì context lỗi | `ApplicationContextRunner`/`@SpringBootTest` theo profile |
| 10 | `clean` bị tắt | `Flyway.clean()` ném lỗi |
| 11 | `/actuator/health` vẫn `UP` với DB | `HealthEndpointTest` chuyển sang container |

Test 7 chủ ý gọn: các CHECK còn lại được bảo vệ bởi review và bởi bản so sánh cột với DDL thiết kế, không bởi test từng cột.

## Lệnh

```
Test + verify:  cd backend && ./mvnw -B verify          (cần Docker)
Một test:       cd backend && ./mvnw -B test -Dtest=ModuleMigrationsTest
DB local:       docker compose up -d postgres            (Postgres 18, DB trống)
```

CI giữ nguyên job `backend` (`mvnw verify`); runner `ubuntu-24.04` có Docker. Cần xác nhận trên PR.

## Dữ liệu seed dev

Tổng hợp, không bản quyền, gắn nhãn `DEV SAMPLE`: 3 role + vài permission + `role_permission`, 2 người dùng (`auth_user_id` giả, không có hàng auth), `learner_profile`, plan FREE/PRO + `plan_feature`, một chủ đề (`topic` + prompt + idea) cho mỗi kỳ thi. Không có đề thi, âm thanh hay nội dung thật. Các module còn lại không có seed.

## Nghiệm thu (khớp task trên Kaneo)

- Postgres 18 sạch → 63 bảng nghiệp vụ; chạy lại không đổi; `validate` xanh.
- Test CHECK sai; không FK xuyên schema; không seed ở prod.
- `./mvnw verify` xanh trong `backend/`; CI xanh trên PR.
- Một nhánh, một PR tiếng Anh kèm bằng chứng kiểm thử; owner review và merge.

## Rủi ro

- **Testcontainers cần Docker** trên máy dev và CI; chưa có trong repo. Giảm: dùng một container singleton, ghi rõ trong README.
- **Thứ tự migration trước Hibernate**: chưa có JPA nên chưa kiểm được; ghi vào PR và task BAND-19. **Cập nhật 22/12/2026:** BAND-13 thêm JPA và buộc EntityManagerFactory khởi tạo sau migration.
- **Drift giữa DDL thiết kế và migration**: chấp nhận, ghi ở `database.md`; V1 là nguồn sự thật.
- **Boot 4 tách starter**: tên artifact (`spring-boot-starter-flyway`, `flyway-database-postgresql`, `testcontainers-postgresql`) cần xác nhận khi thêm; BOM 4.2.1 đã có Flyway 12.11.0, Testcontainers 2.0.5, driver 42.7.15.

## Cần owner quyết

- **Q1.** V1 chỉ chứa DDL; dữ liệu tham chiếu prod (role/permission/plan) do BAND-19 và task billing thêm bằng migration V2? *(đề xuất: đồng ý; seed dev có sẵn để làm việc)*. Hệ quả: tới BAND-19, prod chưa có role.
- **Q2.** Một role `bandup` cho app + migration, schema do Flyway tạo? (đổi sau review: ban đầu đề xuất script provisioning) *(đề xuất: đồng ý)*
- **Q3.** Seed dev dùng history riêng `flyway_seed_history`, tránh va số phiên bản với V2… của prod? *(đề xuất: đồng ý)*
- **Q4.** Bảng "Ràng buộc bổ sung" ở trên có đúng ý không (đặc biệt `community.comment`, `friendship`, gói ACTIVE duy nhất)?
- **Q5.** Thêm dependency: `spring-boot-starter-jdbc`, `spring-boot-starter-flyway`, `flyway-database-postgresql`, `postgresql`, `testcontainers-postgresql`, `testcontainers-junit-jupiter`, `spring-boot-testcontainers`. Chấp nhận?
- **Q6.** Giữ DDL thiết kế + drawio nguyên trạng làm snapshot, không sinh lại sơ đồ? *(đề xuất: đồng ý)*
