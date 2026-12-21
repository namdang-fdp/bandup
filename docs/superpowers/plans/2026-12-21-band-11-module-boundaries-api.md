# BAND-11 — Kế hoạch triển khai

Bản nháp đi kèm [spec](../specs/2026-12-21-band-11-module-boundaries-api-design.md). Mỗi mục là một thay đổi có thể kiểm tra độc lập trên `feature/band-11-module-boundaries-api`. Các đường dẫn dự kiến dưới đây tính từ [backend](../../../backend/). Chạy Maven từ thư mục đó.

## 1. Nhận diện module

- [ ] Thêm Modulith core, bộ test và ArchUnit vào pom.xml. Viết ModulesTest so sánh tập tên trong spec trước, chứng minh skeleton chưa đạt.
- [ ] Khai báo detection tường minh, package-info cho chín module và named interfaces. Kiểm tra cả api.dto và event.listener bằng fixture có type thật, tách khỏi scan production.
- [ ] Chạy `./mvnw -B -ntp -Dtest=ModulesTest test`. Kiểm verify, tập tên và phạm vi export. Nếu package chỉ có metadata chưa được nhận, kiểm bytecode và cách scan trước khi thêm marker. Không bỏ qua module trống.

## 2. Tám luật kiến trúc

- [ ] Tạo bộ luật trong src/test/java/com/bandup/architecture. Tách import production khỏi các cây fixture độc lập. Dùng cùng đối tượng luật cho cả hai lượt kiểm.
- [ ] Viết test âm và đối chứng theo từng dòng spec. Với vai trò chưa có trong production, chứng minh predicate chọn được fixture đúng. Không tắt kiểm tra rỗng toàn cục. Kiểm cả generic, chiều gọi, slice lạ và truy cập repository cùng module khác slice.
- [ ] Chạy `./mvnw -B -ntp -Dtest=ArchitectureRulesTest,ArchitectureFixturesTest test`. Kiểm thông báo vi phạm theo tên lớp và luật. Cập nhật [modules.md](../../architecture/modules.md) cùng test nếu owner chốt thêm ranh giới.

## 3. Chuẩn JSON và version

- [ ] Trong common/config, common/response và common/exception, thêm versioning, envelope, ErrorCode, ApiException và advice. Dùng chung hàm tạo lỗi an toàn. Kiểm serialization với ObjectMapper thật của ứng dụng.
- [ ] Khai báo MapStruct và annotation processor cho Java 25, kể cả test compile. Tạo mapper và service mẫu trong test. Kiểm mapper được inject và trường displayName được ánh xạ đúng.
- [ ] Chạy `./mvnw -B -ntp -Dtest=ApiContractTest clean test` với v1, thiếu version, v2, lỗi có và không có details, 400 và 500. Xác minh handler v1 không chạy cho URL sai.

## 4. Security và tài liệu API

- [ ] Trong common/security, thêm deny-by-default, method security, 401/403 JSON. Giữ CSRF cho thao tác ghi. Kiểm route không khai báo bị chặn cả khi đã xác thực. Giữ [HealthEndpointTest](../../../backend/src/test/java/com/bandup/HealthEndpointTest.java) và kiểm riêng danh sách mapping Actuator.
- [ ] Thêm springdoc tương thích Boot hiện tại. Tạo ContractTestApplication dưới src/test ngoài cây scan mặc định, import fixture tường minh. Chỉ bật docs, principal giả và GET mẫu khi chạy harness. Dùng lại filter chain chính, giới hạn ngoại lệ test đúng route. Dùng Basic trong test với hai tài khoản tổng hợp, lấy mật khẩu tạm từ môi trường, không ghi log.
- [ ] Chạy `./mvnw -B -ntp -Dtest=HealthEndpointTest,SecurityContractTest,OpenApiTest test`. Kiểm cả context mặc định và context test. Chứng minh 403 đến từ thiếu quyền trên GET, không do CSRF.

## 5. Redis độc lập với HTTP

- [ ] Thêm dependency Redis và helper ở infrastructure/cache/redis. Kiểm key và TTL trước khi gọi client. Test mock xác minh đúng một lệnh ghi kèm hạn và zero interaction cho từng đầu vào sai.
- [ ] Chạy `./mvnw -B -ntp -Dtest=RedisHelperTest,HealthEndpointTest test` khi không có Redis. Kiểm không sinh kết nối bắt buộc lúc khởi động. Không vô hiệu hóa toàn bộ health check.

## 6. Bruno và bằng chứng PR

- [ ] Tạo collection bruno/ và README. Cố định phiên bản Bruno CLI đã chạy thử. Ghi lệnh khởi động, biến môi trường, cách dọn tiến trình. Dự kiến chạy hai terminal từ backend, cùng biến môi trường test. Kiểm lại lệnh sau khi có launcher.
  1. `./mvnw -B -ntp test-compile spring-boot:test-run -Dspring-boot.run.main-class=com.bandupcontract.ContractTestApplication -Dspring-boot.run.arguments="--server.address=127.0.0.1 --server.port=18081"`.
  2. `cd bruno && bru run --env local` với base URL http://127.0.0.1:18081. Kiểm đủ bốn dòng bảng HTTP trong spec.
- [ ] Chạy `./mvnw -B -ntp clean verify` như CI từ cây sạch. Kiểm `jar tf target/backend-0.0.1-SNAPSHOT.jar` không chứa launcher, fixture hay tài khoản test. Chạy JAR thật và smoke test health, docs và endpoint mẫu.
- [ ] Kiểm link, đường dẫn, `git diff --cached --check` và nội dung staged. Ghi kết quả Maven, Bruno, smoke test và phần chưa chạy trong PR BAND-11. Chỉ push nhánh task lên origin namdang-fdp/bandup. Không merge.
