# ADR-008 — Dữ liệu học của người học

Accepted · 2026-12-25 · BAND-4, BAND-78

## Bối cảnh

Domain event nộp bài không thể tái dựng thời gian do dự, số lần đổi đáp án hay cách một bài viết hình thành. Dữ liệu không thu thì về sau không lấy lại được. Ngày 25/12/2026 owner quyết định thu tối đa, để sau này đưa qua một pipeline dữ liệu phục vụ cá nhân hoá.

## Quyết định

**Thu gì.** Mọi thao tác học bên trong BandUp:

| Nguồn | Dữ liệu |
|---|---|
| Làm bài | Mở câu, chọn, đổi đáp án (trước và sau), quay lại câu, đánh dấu, rời tab, thời gian từng câu |
| Nghe | Phát, dừng, tua, tốc độ, số lần nghe lại |
| Viết | Bản nháp cả bài, cách nhau ít nhất 10 giây, cộng một bản khi rời trang hoặc nộp; khoảng dừng (BAND-26) |
| Từ vựng | Từng câu trả lời, chữ đã gõ, thời gian (`review_log` đã có) |
| Nghe chép, nói theo | **Mọi lần thử**, không chỉ lần gần nhất: chữ đã gõ, điểm, âm sai |
| Ngữ cảnh | Loại thiết bị, cỡ màn hình, ngôn ngữ, phiên bản app |

**Không thu:** mật khẩu, token, từng phím bấm, nội dung ngoài bài học, vị trí. Bản ghi giọng nói không được lưu, theo quyết định của BAND-85.

**Bản thô chỉ thêm, không sửa.** Mỗi dòng có UUID v7, `user_id`, `received_at` của server, `client_ts` và phiên bản cấu trúc. Pipeline sau này đọc nối tiếp theo thứ tự nhận mà không cần hỏi từng module. Kết quả tính ra nằm ở bảng riêng và luôn tính lại được từ bản thô. Chưa dựng pipeline cho tới khi có task riêng.

**Giữ bao lâu.** Tới khi người học xoá tài khoản hoặc yêu cầu xoá. BAND-79 phải xoá cả bản thô lẫn mọi bản pipeline đã sao ra. Dữ liệu rời khỏi Postgres phải thay `user_id` bằng mã khác.

**Nhận thế nào.** Frontend đệm lô nhỏ, giữ nguyên id qua retry. `analytics` kiểm chủ bài qua `PracticeApi`, giới hạn kích thước và chỉ nhận loại sự kiện đã khai báo. `user_id` lấy từ phiên. Lỗi gửi không chặn việc lưu đáp án. Khoá chính chống trùng.

**Dùng thế nào.** Sau khi nộp, kết hợp kết quả với thao tác để tính `question_signal` theo phiên bản luật. Tính lại khi lô đến muộn, giữ xác nhận của người học. Không dùng `client_ts` để quyết định hạn thi.

## Hệ quả và kiểm chứng

- **Trang `/privacy` phải nói rõ trước khi thu từng loại mới:** thu gì, để cá nhân hoá, giữ bao lâu. Thay đổi trang và bật thu đi cùng một đợt phát hành.
- Dung lượng tăng theo số người học. BAND-26 đo số byte mỗi bài làm và ghi vào PR.
- Tín hiệu có thể thiếu. Không suy đoán khi thiếu mẫu.
- Test lô trùng, đảo thứ tự, khác chủ, sai loại, quá cỡ, và nộp bài khi đường gửi hỏng.
