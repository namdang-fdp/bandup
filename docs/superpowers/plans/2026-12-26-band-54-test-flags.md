# BAND-54: báo lỗi đề

Theo [spec chung](../specs/2026-12-25-epic-exam-sources-design.md), mục "Báo lỗi" và các dòng 54 trong bảng mặc định.

## Dữ liệu (`content` V7)

- `question_flag` thêm `test_id` (bắt buộc), `reporter_id`, `note` (tối đa 500 ký tự). `question_id` trống là báo cả đề.
- Lý do mới: `WRONG_ANSWER`, `TYPO`, `BROKEN_MEDIA`, `COPYRIGHT`, `INAPPROPRIATE`. Bốn lý do cũ giữ nguyên trong ràng buộc cho BAND-58. "Sai đáp án" luôn phải kèm câu.
- Chỉ mục duy nhất trên (người, đề, câu, lý do) cho dòng đang mở, tính cả câu trống. Hai lần bấm cùng lúc vẫn ra một dòng.
- `practice` không cần migration.
- Xoá tài khoản: repo chưa có nút xoá (BAND-79). Các bảng khác giữ id người dùng để xoá theo đó, `reporter_id` làm y như vậy.

## Người học: `POST /attempts/{id}/flags`

1. Bài phải của mình, không thì 404.
2. Câu phải nằm trong bài (đúng đề và đúng phần đã chọn), không thì 400.
3. "Sai đáp án" khi bài chưa nộp: 409 `ATTEMPT_NOT_SUBMITTED`, bất kể câu nào. Bài đã bỏ cũng tính là chưa nộp.
4. Rồi mới đếm giới hạn: 10 lần mỗi phút, 50 lần mỗi ngày.
5. `ContentApi.flag` ghi dòng. Báo trùng khi còn mở trả lại dòng cũ, cùng mã 200.

Câu trả lời chỉ có id, câu, lý do, giờ báo.

## Người duyệt: `GET /admin/flags`, `POST /admin/flags/{id}/resolve`, `POST /admin/flags/{id}/dismiss`

- Chỉ dòng đang mở. Bản quyền và nội dung không phù hợp lên đầu, rồi cũ trước.
- Đề của mình: 409 `OWN_FLAG`, trừ người có `user:manage`. Danh sách cũng che ghi chú của đề mình với người duyệt thường, vì họ chính là người đăng.
- Đã đóng rồi: 409 `FLAG_CLOSED`. Khoá dòng nên hai người bấm cùng lúc chỉ một người được ghi.
- Đề đã có bản mới xuất bản: `replaced = true`, dòng vẫn mở.
- Không API nào trả về người báo. Người duyệt không cần tên để xử lý; người vận hành vẫn tra được trong DB khi có người phá.
- Gỡ đề dùng lại nút ở trang đọc đề.

## Người đăng: `GET /my/tests/{id}/flags`

Các cặp câu và lý do đang mở, không trùng, không ghi chú, không người báo, không giờ, không số lượt.

## Giao diện

- Nút báo ở mỗi câu trên trang làm bài và trang xem lại; hộp thoại cho chọn "câu này" hoặc "cả đề". Trang kết quả có nút báo cả đề.
- `/admin/tests/flags`: mở từ nút có số lượng ở hàng chờ duyệt. Bấm vào câu mở `/admin/tests/{id}?question=…` ngay tại câu đó.
- Trang đề của người đăng có khung "Người học báo lỗi", bấm là tới câu.
- Ghi chú hiện bằng chữ thuần, không qua Markdown.

## Test

Backend: chặn "sai đáp án" trước khi nộp, câu của đề khác và của phần khác, bài người khác, báo trùng (tuần tự và đồng thời), giới hạn tần suất, quyền, đề của mình, bản mới, JSON của người đăng. Frontend: hộp thoại, danh sách duyệt, khung của người đăng. Trình duyệt: hai ngôn ngữ, bàn phím, 390 px, hai tài khoản.
