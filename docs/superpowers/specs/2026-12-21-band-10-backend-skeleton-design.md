# BAND-10 — Dựng backend mới và cô lập backend-legacy

Trạng thái: owner đã đồng ý hướng làm (2026-12-21) · Task: BAND-10 · Phụ thuộc: BAND-4 (xong), BAND-9 (đã merge)

## Mục đích

Có một nền Spring Boot 4 sạch để các task sau (BAND-11 ranh giới module, BAND-12 Flyway, BAND-13+) port từng module, mà code legacy không lẫn vào. Theo [ADR-012](../../adr/012-port.md) (Hướng B).

## Phạm vi

1. **Cô lập legacy.** `git mv` toàn bộ `backend/` sang `backend-legacy/` (giữ lịch sử), trừ `backend/AGENTS.md` ở lại. Thêm `backend-legacy/README.md` ghi chỉ-đọc, chỉ để đối chiếu.
2. **Backend mới tại `backend/`.** Maven wrapper, Spring Boot 4.2.1 (parent), Java 25, Spring Modulith BOM 2.2.0 (chưa khai báo module), `spring-boot-starter-web`, `spring-boot-starter-actuator`. Package gốc `com.bandup`, lớp `BandUpApplication`. Chỉ lộ `/actuator/health`. Chưa có JPA, security, Flyway, JobRunr.
3. **Test.** Smoke test `@SpringBootTest` kiểm `/actuator/health` trả `UP`. Test "không import legacy" quét `backend/` tìm `com.project.Band_Up` và `backend-legacy`.
4. **Docker và compose.** Dockerfile JRE 25, giữ `USER appuser` và HEALTHCHECK của BAND-9 nhưng trỏ vào `/actuator/health`. `compose.yml`: service `backend` build từ `./backend`, bỏ biến AWS/CloudFront/JWT/datasource và `env_file` cũ. Postgres/Redis giữ nguyên, chờ BAND-12.
5. **CI.** Job `backend` trong `.github/workflows/ci.yml` thôi `continue-on-error`, chạy `mvnw verify` trên `backend/` mới và được thêm vào `needs` của job `checks`.
6. **Bảng endpoint cũ.** `docs/audit/legacy-endpoints.md` liệt kê endpoint của `backend-legacy` (method, đường dẫn, controller), sinh bằng script một lần, để đối chiếu khi port.
7. **README.** Cập nhật bảng bố cục repo và mục chạy local.

## Ngoài phạm vi (task khác)

Chín module, named interface, ArchUnit, security mặc định đóng, envelope/error handler, springdoc (BAND-11). Flyway, schema, DB (BAND-12). Better Auth (BAND-13). JobRunr, event (BAND-14). MinIO (BAND-15). Client AI (BAND-16).

## Không được làm

Sửa nội dung `backend-legacy/` ngoài README mới. Chạy script deploy cũ. Đưa secret hoặc `.env` vào Git.

## Nghiệm thu

- `./mvnw verify` xanh trong `backend/` (Java 25).
- `GET /actuator/health` trả UP khi chạy local và trong container; compose chỉ build `backend/` mới.
- Test "không import legacy" xanh và bắt được vi phạm cố ý (kiểm thủ công một lần).
- `docs/audit/legacy-endpoints.md` có đủ endpoint của legacy.
- Job `backend` bắt buộc trong `checks` và xanh trên PR.

## Các hướng đã cân nhắc

- **A (chọn): đổi tên cây cũ, dựng cây mới.** Theo ADR-012; lịch sử Git giữ nguyên nhờ `git mv`; legacy không thể lẫn vào cây mới.
- **B: giữ cây cũ, đổi package tại chỗ.** Bị ADR-012 loại vì khó cô lập auth cũ và `ddl-auto`.
- **C: tạo repo riêng cho backend mới.** Mất PR/CI chung và đổi ngược quyết định Hướng B.

## Giả định do tôi chọn (owner sửa được)

- Health ở `/actuator/health`, không dùng `/api/health` của legacy: `/api/v1/*` là route công khai duy nhất qua nginx, nên health nội bộ không bị lộ ra ngoài.
- Chưa thêm datasource, nên health chạy không cần DB. BAND-12 thêm lại.
