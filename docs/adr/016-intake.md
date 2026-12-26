# ADR-016 — Một cổng nhận chung cho mọi nội dung

Accepted · 2026-12-26 · BAND-100, BAND-101

## Bối cảnh

BandUp cần nạp hàng trăm đề, sau này thêm bộ thẻ, câu hỏi và bài nghe. Người, agent, script và data pipeline phải cùng dùng một cách gửi, và nội dung của máy không tới người học khi chưa có người bấm đăng. Owner duyệt hướng này trong [thiết kế](../superpowers/specs/2026-12-26-intake-gate-design.md).

## Quyết định

Thêm module `intake`. Nó giữ lô, mục, lượt xem của người duyệt và hành động trên cả lô. Nó không biết nội dung là gì.

Mỗi loại nội dung là một bean `intake.api.IntakeHandler` nằm ở module sở hữu nội dung đó: kiểm, tạo nháp, xin đăng, đăng, trả về, gỡ. Interface này có **cả lệnh**, khác `identity.api.PageGuard` chỉ để hỏi. Code vẫn phụ thuộc một chiều, từ `content` xuống `intake`. Các luật duyệt nằm nguyên ở module cũ, cổng không chép lại.

`intake` đứng trên `identity` và `billing`, dưới `content`. Nó phải cao hơn `identity` một bậc vì có gọi API của module đó.

Cổng và module kia không chung transaction. Vì vậy `create` nhận mã mục, và gọi lại với cùng mã thì trả bản đã tạo.

## Hệ quả và kiểm chứng

- Thêm loại mới là viết một bean, không sửa `intake`. `PackageTest` chứng minh bằng một loại giả chỉ có trong code test.
- Trạng thái của nội dung luôn hỏi trực tiếp module sở hữu, nên đăng lẻ ở trang cũ thì lô vẫn hiện đúng.
- Schema `intake` phải có trước khi migration chạy trên server đã có dữ liệu: xem `deploy/README.md`.
- `ModulesTest` và `ArchitectureRulesTest` giữ ranh giới và thứ tự tầng.
