# ADR-016 — Một cổng nhận chung cho mọi nội dung

Accepted · 2026-12-26, bổ sung 2026-12-27 · BAND-100 đến BAND-103, BAND-105

## Bối cảnh

BandUp cần nạp hàng trăm đề, sau này thêm bộ thẻ, câu hỏi và bài nghe. Người, agent, script và data pipeline phải cùng dùng một cách gửi, và nội dung của máy không tới người học khi chưa có người bấm đăng. Owner duyệt hướng này trong [thiết kế](../superpowers/specs/2026-12-26-intake-gate-design.md).

## Quyết định

Thêm module `intake`. Nó giữ lô, mục, lượt xem của người duyệt và hành động trên cả lô. Nó không biết nội dung là gì.

Mỗi loại nội dung là một bean `intake.api.IntakeHandler` nằm ở module sở hữu nội dung đó: kiểm, tạo nháp, xin đăng, đăng, trả về, gỡ. Interface này có **cả lệnh**, khác `identity.api.PageGuard` chỉ để hỏi. Code vẫn phụ thuộc một chiều, từ `content` xuống `intake`. Các luật duyệt nằm nguyên ở module cũ, cổng không chép lại.

`intake` đứng trên `identity` và `billing`, dưới `content`. Nó phải cao hơn `identity` một bậc vì có gọi API của module đó.

Cổng và module kia không chung transaction. Vì vậy `create` nhận mã mục, và gọi lại với cùng mã thì trả bản đã tạo.

**Mỗi loại tự nói ai được duyệt** (`reviewPermission`): đề, bộ thẻ, bài nghe là `content:review`; câu hỏi là `idea:manage`; bài blog là `blog:review`. Loại chỉ dành cho quản trị viên (câu hỏi, bài nghe) khai báo `bulkOnly`: quyền của ADMIN không bao giờ theo token ([ADR-002](002-session.md)), nên token nạp lớn, chỉ quản trị viên có, là thứ chứng minh.

**MCP là một cửa vào nữa của cùng cổng này**, ở `/api/v1/mcp`, không phải một service riêng. Lớp `intake.mcp` gọi đúng các service mà controller gọi, nên luật chỉ có một chỗ. Bảy công cụ dùng chung cho mọi loại; thêm loại mới thì MCP tự có. Không công cụ nào đăng được. Bản stateless: không giữ phiên, không cần đổi proxy.

**Người gửi nói được chỗ mình không chắc** (BAND-105). Ghi chú là một `IntakeFinding` không chặn, mã `SENDER_NOTE`, nên mục có ghi chú tự rơi vào nhóm cần xem lại và không đăng theo cả lô. Ghi chú trống không vào hash, để lô gửi từ trước vẫn khớp.

**Nội dung riêng của người gửi chỉ người đó biết** (BAND-105). `check` nhận `IntakeCheck.ownerId`: có thì so thêm với nháp và bộ thẻ của người đó, báo `DUPLICATE_OWN`. Lô xin duyệt thì để null, vì người duyệt đọc kết quả của lô; khi đó người gửi chỉ biết qua `check_package`.

## Hệ quả và kiểm chứng

- Thêm loại mới là viết một bean, không sửa `intake`. `PackageTest` chứng minh bằng một loại giả chỉ có trong code test. Năm loại thật: `TEST`, `DECK`, `IDEA_QUESTION`, `LESSON`, `POST`.
- File không đi qua MCP. `prepare_upload` trả form đã ký để AI tự tải thẳng lên kho; AI không gọi được HTTP thì dùng [script](../../tools/intake/README.md).
- Trạng thái của nội dung luôn hỏi trực tiếp module sở hữu, nên đăng lẻ ở trang cũ thì lô vẫn hiện đúng.
- Schema `intake` phải có trước khi migration chạy trên server đã có dữ liệu: xem `deploy/README.md`.
- `ModulesTest` và `ArchitectureRulesTest` giữ ranh giới và thứ tự tầng.
