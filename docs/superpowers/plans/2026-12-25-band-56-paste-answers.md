# BAND-56, việc 1: dán kết quả từ AI bên ngoài

**25/12/2026** · Theo mục "Dán tay, không tốn AI" của [spec chung](../specs/2026-12-25-epic-exam-sources-design.md)

Người nhập tự nhờ ChatGPT, Gemini đọc ảnh sách rồi dán câu trả lời vào BandUp. BandUp không gọi AI, không có route mới, không có migration, `/privacy` không đổi vì BandUp không gửi gì đi.

## Backend: trần đề chưa xuất bản

- `TOO_MANY_DRAFTS`: từ 10 lên 100 đề nháp hoặc chờ duyệt mỗi người.
- Mã mới `DRAFTS_TOO_LARGE` (422): tổng file của các đề chưa xuất bản quá 2 GB. Một file dùng ở nhiều đề đếm một lần.
- Tổng 2 GB chỉ kiểm khi lần lưu **mang file mới lên**. Bản sửa từ đề đã xuất bản dùng lại file cũ nên có thể vượt tổng mà không tốn thêm đĩa; lúc đó vẫn phải lưu được chữ và gỡ được file.
- Admin là người có `user:manage`, quyền chỉ role `ADMIN` có, như `ProfileServiceImpl` đang dùng. Quyền của admin tắt khi chưa bật 2FA hoặc đăng nhập quá 12 giờ, nên lúc đó trần có hiệu lực lại.
- Controller tính cờ `limited` rồi truyền xuống, service không đọc phiên đăng nhập. Job nhập bằng AI (việc sau) không có phiên vẫn gọi được.

## Frontend

| File | Việc |
|---|---|
| `utils/ai-prompt.ts` | Câu lệnh tiếng Anh cho một phần: khuôn JSON có mỗi dạng câu một ví dụ, luật chép, luật từng dạng |
| `utils/read-answer.ts` | Lấy JSON ra khỏi câu trả lời, rồi `importSchema` |
| `utils/test-form.ts` | Thêm khung trống cho phần chưa có, thay một phần mà giữ file |
| `components/paste-answer.tsx` | Nút chép, ô dán, báo lỗi. Dùng ở hộp thoại nhập và trong trình soạn đề |

- **Làm từng phần một.** Chọn kỳ thi, loại đề, phần làm trước. Đề có nhiều phần thì bản nháp có sẵn khung các phần còn lại.
- **Đọc câu trả lời:** tìm khối JSON bằng cách đếm ngoặc có để ý chuỗi, không dựa vào dấu ` ``` `. Hết chữ mà ngoặc chưa đóng là bị cắt. Dán nhầm chính câu lệnh thì báo.
- **Số câu:** đánh lại số cho khớp cả đề. Nhưng nếu số trong câu trả lời nhảy cóc thì giữ nguyên, để kiểm tra sẵn có báo "số câu không liền", vì đó là dấu hiệu AI bỏ sót câu.
- **Thay phần đang mở:** hỏi trước nếu phần đã có chữ hoặc đáp án. File của phần ở lại phần; file của nhóm, của câu đi theo số câu; không còn chỗ thì chuyển lên phần. Đang tải file dở thì khoá nút dán.
- Chữ dán vào hiện qua `Markdown` sẵn có, HTML là chữ.

## Test

- Backend: 100 đề, 2 GB, file dùng chung, lưu chữ khi đã vượt, admin không bị, người duyệt vẫn bị.
- Frontend: câu lệnh của mọi phần thuộc hai kỳ thi đọc lại được bằng chính bộ đọc; rào, lời dẫn, bị cắt, sai trường, thiếu đáp án, HTML; giữ file; đi qua tự lưu.
- Trình duyệt: đề Viết VSTEP hai phần từ chép câu lệnh tới gửi duyệt, thêm một bài Đọc thiếu đáp án và có HTML.
