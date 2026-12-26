# BAND-55: thông báo trong web

Theo [spec chung](../specs/2026-12-25-epic-exam-sources-design.md), mục "Thông báo".

## Lỗi 403 khi vừa tải trang xong (sửa trước, commit riêng)

- Nguyên nhân: `sessionCreationPolicy(STATELESS)` làm Spring coi mỗi request có phiên là một lần đăng nhập mới, nên **mọi GET đều đổi `XSRF-TOKEN`**. Lệnh ghi gửi lúc một GET vừa trả lời sẽ mang header cũ, cookie mới.
- Đo trong Chrome trước khi sửa: 9/140 lệnh ghi bị 403, trình duyệt chưa có cookie là 11/32. Sau khi sửa: 0/186.
- Backend không đổi token nữa. Riêng loạt GET đầu tiên của trình duyệt mới vẫn nhận mỗi cái một token, nên frontend gửi lại **một lần** khi 403 và cookie đã khác lúc gửi. Request bị CSRF chặn chưa chạy gì, nên gửi lại an toàn.

## Backend

- `content/event`: `TestPublishedEvent`, `TestReturnedEvent`, `TestArchivedEvent`. `id` là dòng lịch sử duyệt. Có `byAuthor`, không có người duyệt. Phát trong giao dịch của `TestReviewServiceImpl`.
- Bản cũ bị thay khi xuất bản bản mới không có dòng `ARCHIVE`, nên không phát `TestArchivedEvent`.
- `engagement` V5, bảng `notification`: khoá chính là id nguồn, nên event đến hai lần không ra hai dòng. Mỗi thứ cần hiện là một cột thật, có `CHECK` theo loại.
- `TestReviewListener` và `PlanListener`. Thông báo gói lấy giờ nhận làm giờ xảy ra, vì event không có.
- `NotificationClearJob` mỗi giờ xoá dòng quá 90 ngày, theo kiểu `@Recurring` sẵn có.
- API `/notifications`: danh sách phân trang, `/unread-count`, `POST /{id}/read`, `POST /read`. Không phải của mình thì 404.
- Xoá tài khoản: repo chưa có nút xoá (BAND-79), các bảng `engagement` khác cũng chỉ giữ `user_id` để xoá theo đó. `notification` làm y như vậy.

## Frontend

- Chuông nằm trên menu tài khoản trong thanh bên; trên điện thoại có thêm ở đầu trang, vì thanh bên bị ẩn. Cùng `DropdownMenu`.
- Bấm vào: đánh dấu đã đọc rồi mở `/my/tests/{id}` hoặc `/account/plan`. Đề đã xoá thì trang báo 404 sẵn có nói rõ.
- `/account/plan` nằm ở nhánh BAND-62, chưa có trên nhánh này. Hai epic phải cùng lên `main` trước khi có người nhận được thông báo gói.
- Số chưa đọc đọc lại mỗi phút khi tab đang mở, và khi quay lại tab.
