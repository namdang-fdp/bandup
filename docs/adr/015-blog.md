# ADR-015 — Blog và bình luận trong community

Accepted (owner chốt ngày 26/12/2026) · 2026-12-26 · BAND-29

## Bối cảnh

Bản cũ lưu HTML do người dùng gõ và đổ thẳng ra trang, nên dính XSS lưu trữ ([audit frontend 3.1](../audit/frontend.md)). [ADR-013](013-community-friends.md) để bài viết và bình luận chờ BAND-29, và F5 của [ADR-011](011-web.md) giữ blog đóng băng. Owner quyết định làm đủ tính năng.

## Quyết định

- **Nội dung là cây JSON, không phải HTML.** Backend từ chối khối, dấu và thuộc tính ngoài danh sách cho phép. Frontend vẽ cây bằng component React. Không có bước nào biến chữ của người dùng thành HTML.
- **Hai bảng cho hai bản.** `post` là bản tác giả đang sửa, `post_publication` là bản mọi người đọc. API công khai chỉ đọc bảng thứ hai. Gỡ bài là xoá dòng ở đó.
- **Ảnh có địa chỉ cố định do Spring trả lời.** Spring kiểm bài còn công khai rồi chuyển hướng 302 sang URL ký ngắn hạn. Giữ nguyên bucket riêng tư và cách cấp URL của [ADR-006](006-storage.md). Backend bỏ metadata của ảnh trước khi lưu.
- **Trang công khai không phụ thuộc phiên.** Server Next gọi Spring không cookie. Phần riêng của từng người tải ở trình duyệt.
- **Bình luận dưới bài viết ai cũng đọc được.** Khách chỉ nhận tên người viết. Muốn viết, trả lời, báo cáo hay thả cảm xúc thì phải đăng nhập.
- **Bình luận dưới đề theo từng phần đã nộp.** `community` hỏi `PracticeApi` người đó đã nộp phần nào.
- **Tiptap chỉ nằm ở trang soạn.** Trang đọc không tải nó. Test khói kiểm điều này.
- **`community` không có mảng con.** Bài viết, bình luận và bạn bè cùng dùng bảng `block`. Module vẫn gọi xuống `practice`, `content`, `identity` qua API, và nói với `engagement` bằng event.

## Phương án khác

- *Lưu HTML đã lọc:* mỗi chỗ hiển thị phải tin rằng chỗ lưu đã lọc đúng, và danh sách cho phép đổi thì phải lọc lại dữ liệu cũ.
- *Markdown như nội dung đề:* không có khung ghi chú, và người viết blog không quen cú pháp.
- *Mở công khai một thư mục của bucket:* đơn giản hơn, nhưng ảnh của bài đã gỡ còn mãi.
- *Cho ảnh chạy qua Spring:* địa chỉ cố định thật, nhưng tốn băng thông và bộ nhớ của backend.

## Hệ quả và kiểm chứng

Thêm loại khối thì sửa ba nơi: `RichTextPolicy`, component vẽ và trình soạn. Trình duyệt nhớ được chuyển hướng nhưng URL ký đổi mỗi lần, nên ảnh bị tải lại nhiều hơn một địa chỉ tĩnh.

Test: tải XSS qua API, quyền ở từng trạng thái bài với khách, tác giả, người khác, người duyệt và quản trị viên, thả cảm xúc song song, hai tab cùng lưu, trang đọc khi tắt JavaScript.
