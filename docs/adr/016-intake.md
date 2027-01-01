# ADR-016 — Một cổng nhận chung cho mọi nội dung

Accepted · 2026-12-26, bổ sung 2026-12-27 và 2026-12-29 · BAND-100 đến BAND-103, BAND-105, BAND-106, BAND-120

## Bối cảnh

BandUp cần nạp hàng trăm đề, sau này thêm bộ thẻ, câu hỏi và bài nghe. Người, agent, script và data pipeline phải cùng dùng một cách gửi, và nội dung của máy không tới người học khi chưa có người bấm đăng. Owner duyệt hướng này trong [thiết kế](../superpowers/specs/2026-12-26-intake-gate-design.md).

## Quyết định

Thêm module `intake`. Nó giữ lô, mục, lượt xem của người duyệt và hành động trên cả lô. Nó không biết nội dung là gì.

Mỗi loại nội dung là một bean `intake.api.IntakeHandler` nằm ở module sở hữu nội dung đó: kiểm, tạo nháp, xin đăng, đăng, trả về, gỡ. Interface này có **cả lệnh**, khác `identity.api.PageGuard` chỉ để hỏi. Code vẫn phụ thuộc một chiều, từ `content` xuống `intake`. Các luật duyệt nằm nguyên ở module cũ, cổng không chép lại.

`intake` đứng trên `identity` và `billing`, dưới `content`. Nó phải cao hơn `identity` một bậc vì có gọi API của module đó.

Cổng và module kia không chung transaction. Vì vậy `create` nhận mã mục, và gọi lại với cùng mã thì trả bản đã tạo.

**Mỗi loại tự nói ai được duyệt** (`reviewPermission`): đề, bộ thẻ, bài nghe là `content:review`; câu hỏi là `idea:manage`; bài blog là `blog:review`. Loại chỉ dành cho quản trị viên (câu hỏi, bài nghe) khai báo `bulkOnly`: quyền của ADMIN không bao giờ theo token ([ADR-002](002-session.md)), nên token nạp lớn, chỉ quản trị viên có, là thứ chứng minh.

**MCP là một cửa vào nữa của cùng cổng này**, ở `/api/v1/mcp`, không phải một service riêng. Lớp `intake.mcp` gọi đúng các service mà controller gọi, nên luật chỉ có một chỗ. Công cụ trong `intake.mcp` dùng chung cho mọi loại; thêm loại mới thì MCP tự có. Công cụ chỉ có nghĩa với một loại nằm ở module của loại đó, như `append_cards` và `lookup_terms` ở `vocabulary.mcp`. Không công cụ nào đăng được. Bản stateless: không giữ phiên, không cần đổi proxy.

**Người gửi nói được chỗ mình không chắc** (BAND-105). Ghi chú là một `IntakeFinding` không chặn, mã `SENDER_NOTE`, nên mục có ghi chú tự rơi vào nhóm cần xem lại và không đăng theo cả lô. Ghi chú trống không vào hash, để lô gửi từ trước vẫn khớp.

**Nội dung riêng của người gửi chỉ người đó biết** (BAND-105). `check` nhận `IntakeCheck.ownerId`: có thì so thêm với nháp và bộ thẻ của người đó, báo `DUPLICATE_OWN`. Lô xin duyệt thì để null, vì người duyệt đọc kết quả của lô; khi đó người gửi chỉ biết qua `check_package`.

**Người gửi sửa được nội dung chưa đăng** (BAND-106). Trước đây sai một chỗ thì phải gửi lô mới và nháp cũ nằm lại. Loại nào cho sửa thì bean của nó là `IntakeEditor`, một `IntakeHandler` có thêm đọc lại, thay và xoá; hiện là `TEST`, `DECK` và `POST`. Các luật:

- Chỉ người gửi, và chỉ khi chưa đăng. Đã đăng hoặc đã gỡ thì sửa trên web; riêng đề đã đăng xem BAND-120 bên dưới.
- `update_item` phải kèm `version` lấy từ `get_item`. Nội dung đã đổi trên web từ lúc đó thì bị từ chối, không ghi đè.
- Dữ liệu mới bị kiểm như một mục mới. Không đạt thì không có gì thay đổi.
- Mục đang chờ duyệt được rút về và gửi lại thành lần gửi mới, nên người duyệt không đăng nhầm bản chưa đọc.
- `delete_draft` chỉ xoá bản nháp. Vẫn không công cụ nào đăng được.
- Bài viết được đọc lại thành Markdown từ bản đang lưu. Markdown không nói đủ thứ web đã thêm, như khung ghi chú, thì `version` là null và chỉ sửa được trên web, để không mất gì (BAND-113).

**Đề đã đăng thì sửa thành phiên bản mới** (BAND-120, [thiết kế](../superpowers/specs/2026-12-29-band-120-mcp-edit-published-design.md)). `IntakeEditor` có thêm `revisable` và `revise`; hiện chỉ `TEST` dùng. Các luật:

- `update_item` trên đề đã đăng tạo một phiên bản mới và gửi duyệt. Người học thấy bản cũ cho tới khi người duyệt đăng bản mới trên web.
- Mỗi người gửi có một phiên bản mới cho mỗi đề. Gọi lại thì sửa đúng bản đó, kể cả bản tạo trên web.
- Tạo, thay nội dung và gửi duyệt nằm trong một transaction, nên lỗi giữa chừng không để lại gì.
- Phiên bản mới dùng chung file trong kho với bản đang đăng. Dữ liệu gửi lên được gọi tên file bằng mã của bản nào cũng được.
- `IntakeContent.newVersion` cho biết có bản mới. Mục vẫn tính là đã đăng, và bản mới được duyệt ở trang đề, không theo lô.
- `IntakeItemApi.change` không tạo phiên bản mới: module khác vẫn bị từ chối khi đề đã đăng.

**Danh sách mục gửi được dưới dạng chuỗi JSON** (BAND-106), ở tham số `content`. Có app điền được một chuỗi từ file, nhờ vậy AI không phải viết lại từng chữ.

## Hệ quả và kiểm chứng

- Thêm loại mới là viết một bean, không sửa `intake`. `PackageTest` chứng minh bằng một loại giả chỉ có trong code test. Năm loại thật: `TEST`, `DECK`, `IDEA_QUESTION`, `LESSON`, `POST`.
- `lookup_terms` chỉ tìm trong bộ thẻ của người hỏi và thư viện chung, không lộ bộ thẻ riêng của người khác.
- Token nay đọc lại, sửa và xoá được nháp mà chủ token đã gửi. Lộ token thì mất được những nháp đó, nên thu hồi ngay.
- File không đi qua MCP. `prepare_upload` trả form đã ký để AI tự tải thẳng lên kho; AI không gọi được HTTP thì dùng [script](../../tools/intake/README.md).
- Trạng thái của nội dung luôn hỏi trực tiếp module sở hữu, nên đăng lẻ ở trang cũ thì lô vẫn hiện đúng.
- Schema `intake` phải có trước khi migration chạy trên server đã có dữ liệu: xem `deploy/README.md`.
- `ModulesTest` và `ArchitectureRulesTest` giữ ranh giới và thứ tự tầng.
