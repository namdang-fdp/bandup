# BAND-11 — Ranh giới module và hợp đồng API

Bản nháp để owner duyệt trước khi code · [Kaneo](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/zceg9r79asylavbpy6w7lcvz) · [Kế hoạch](../plans/2026-12-21-band-11-module-boundaries-api.md)

## Mục tiêu và giới hạn

Trên [nền BAND-10](2026-12-21-band-10-backend-skeleton-design.md), người port module cần phát hiện import sai ngay trong Maven verify. Client cần một hợp đồng JSON nhất quán kể cả khi Spring Security chặn request trước controller. Giữ Java 25, Boot 4.2.1 và Modulith 2.2.0 theo [POM](../../../backend/pom.xml).

Áp dụng [ADR-001](../../adr/001-modules.md), [ma trận module](../../architecture/modules.md) và [quy tắc backend](../../../backend/AGENTS.md). Theo [lộ trình](../../architecture/target.md), để Flyway cho BAND-12, Better Auth cho BAND-13, delivery event và job cho BAND-14. Không triển khai ADR còn Proposed, tính năng nghiệp vụ, cache đọc, client bên ngoài hay sửa legacy.

## Ranh giới có thể kiểm thử

Dưới `com.bandup.modules`, khai báo từng module bằng `package-info.java`. Chỉ nhận module khai báo tường minh. So sánh **tập tên chính xác** và chạy `ApplicationModules.of(BandUpApplication.class).verify()`. Loại trừ khả năng nhận nhầm `common`, `infrastructure`, `modules` hoặc slice làm module. Không tạo API nghiệp vụ rỗng để làm đẹp kết quả.

| Module gọi | Đích đồng bộ được phép |
|---|---|
| identity, billing | Không |
| content | identity, billing |
| practice, vocabulary | content, identity, billing |
| analytics, engagement | practice, vocabulary, content, identity, billing |
| room, community | Đề xuất đóng cả hai chiều đến khi có luồng được duyệt |

Named interface `api` gồm interface trực tiếp và record ở `api.dto`. Interface `event` chỉ gồm record trực tiếp, loại `event.listener`. Chiều đồng bộ xét từ bên gọi. Với luồng ngang hoặc đi lên, listener phụ thuộc kiểu event của bên phát. Kiểm riêng loại dependency, cấm vòng kể cả khi từng cạnh hợp lệ. Giữ đúng danh sách slice ở §4 ma trận, chỉ gọi service interface hoặc đọc entity khi qua slice cùng module.

Mỗi luật dưới đây có `because(...)`, chạy trên bytecode production và có cặp fixture đúng/sai độc lập trong test. Test âm phải chỉ ra đúng lớp và nguyên nhân vi phạm.

| Luật | Ví dụ phải bị từ chối | Đối chứng hợp lệ |
|---|---|---|
| 1. Biên module | practice gọi vocabulary API, import listener hoặc nội bộ content | practice gọi ContentApi, analytics nghe PracticeEvent |
| 2. Controller | gọi repository hoặc trả danh sách entity | gọi service interface và bọc response DTO |
| 3. Entity | API, event hay DTO chứa entity kể cả trong generic | record chỉ giữ ID |
| 4. Repository | scoring dùng repository của attempt | job hoặc service.impl cùng slice |
| 5. Vị trí | listener, job, mapper đặt trong service | event.listener, job, mapper |
| 6. Adapter | module gọi trực tiếp RedisTemplate, RestTemplate/RestClient, SDK S3/MinIO hoặc email | inject adapter infrastructure |
| 7. Tên | sai hậu tố của từng vai trò trong §5.7 ma trận | đúng hậu tố, phân biệt mapper sinh tự động |
| 8. Chiều phụ thuộc | common hoặc infrastructure import cả API nghiệp vụ | module dùng common và infrastructure |

## HTTP và phép thử Bruno

Quản lý version tập trung bằng Spring MVC. Đường dẫn cụ thể là `/api/v1/contract` trong test. Không ánh xạ thiếu version hoặc v2 sang v1. JSON camelCase, bỏ trường tùy chọn khi vắng. MapStruct sinh mapper Spring, kiểm bằng phép chuyển record thực. Mã lỗi enum theo module triển khai ErrorCode. ApiException và GlobalExceptionHandler dùng cùng cách tạo lỗi với authentication entry point và access denied handler. Giữ HTTP status, không lộ exception, stack trace, dữ liệu nhạy cảm hoặc đáp án.

Owner chọn fixture đơn giản chỉ ở `src/test`, bind loopback khi chạy Bruno. Dùng xác thực giả cho hai principal cố định trong test, dùng chung xử lý lỗi và method security với ứng dụng. Không tạo profile auth hoặc tin header khai báo role. Đề xuất các mã và ví dụ sau.

| GET trong test | HTTP | Kết quả bắt buộc |
|---|---|---|
| /api/v1/contract, ẩn danh | 401 | `{"success":false,"error":{"code":"UNAUTHORIZED","message":"Authentication required"}}` |
| Cùng URL, đã xác thực thiếu quyền | 403 | `success=false`, `error.code=FORBIDDEN`, message an toàn |
| Cùng URL, có quyền qua @PreAuthorize | 200 | `{"success":true,"data":{"displayName":"Demo"}}`, có thể thêm meta |
| /v3/api-docs | 200 | OpenAPI có path v1, tag, summary, description, schema 200/401/403 và security requirement |

Bruno kiểm status, content type và cấu trúc từng dòng. JUnit kiểm thêm details tùy chọn, lỗi nghiệp vụ, validation 400, lỗi bất ngờ 500 đã ẩn nội dung, đường dẫn sai version và route chưa được cấp phép. Mô tả tham số và body khi có. OpenAPI dùng định dạng chuẩn riêng.

**Đề xuất cho JAR mặc định** — Chỉ cho phép GET /actuator/health trả UP không chi tiết. Tắt springdoc và Swagger UI ngoài test, không có user mặc định, form login hay endpoint mẫu. Từ chối mọi route khác. Giữ kiểm tra env/beans không được expose tại lớp mapping nếu security trả 401 trước MVC. Không thêm ngoại lệ công khai để giữ 404.

## Redis

Trong `infrastructure.cache.redis`, inject helper có kiểu. Mọi key cần tiền tố chính xác `bandup:` và phần tên có nội dung. Ghi cần TTL dương biểu diễn được ở độ phân giải của lệnh. Từ chối null, thiếu prefix, thiếu TTL, zero, âm hoặc làm tròn về zero trước I/O. Ghi giá trị và TTL trong một lệnh, không có overload ghi vĩnh viễn. Test xác nhận không gọi adapter khi sai và chuyển đúng key, giá trị, TTL khi hợp lệ. Health tiếp tục chạy khi chưa có Redis.

## Điều kiện bàn giao

Chạy `cd backend && ./mvnw -B -ntp clean verify` và collection Bruno theo [kế hoạch](../plans/2026-12-21-band-11-module-boundaries-api.md). PR tiếng Anh ghi kết quả, giới hạn và quyết định chờ duyệt. Owner review và merge.
