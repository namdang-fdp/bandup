# BAND-59, BAND-60: rút đề, admin tự xuất bản, so sánh hai lần gửi

Theo [spec chung](../specs/2026-12-25-epic-exam-sources-design.md), mục "Rút lại", "So sánh" và Q9. Thứ tự làm: rút đề → admin tự xuất bản → so sánh. Mỗi việc một commit trở lên.

## 1. Rút đề (BAND-59)

- V5: thêm `WITHDRAW` vào `ck_test_review_action`, giữ `APPROVE`.
- `TestPublishingService.withdraw`: khoá dòng, không phải chủ thì 404, không ở `IN_REVIEW` thì 409 `TEST_NOT_EDITABLE`. `review` ghi lịch sử trong cùng transaction.
- Xuất bản và trả về khoá dòng trước. Đề đang là nháp và bước mới nhất là `WITHDRAW` thì trả 409 `TEST_WITHDRAWN`.
- `request-changes` nhận `RequestChangesRequest` (lý do, `submissionId`). Gỡ đề vẫn chỉ cần lý do.
- Giao diện: hộp hỏi lại dùng chung cho danh sách "Đề của tôi" và trang xem đề. Trang duyệt gặp `TEST_WITHDRAWN` thì đổi thành màn nói rõ đề đã được rút.

## 2. Admin tự xuất bản

- Nhận biết bằng `user:manage` trong phiên, như `ProfileServiceImpl`. Quyền này chỉ `ADMIN` có, và biến mất khi thiếu 2FA hoặc đăng nhập quá 12 giờ.
- Các bước khác giữ nguyên: gửi duyệt, `submissionId`, luật kỳ thi, lịch sử `PUBLISH`.

## 3. So sánh (BAND-60)

- V6: `test_snapshot` (nội dung JSON) và `test_snapshot_file` (mỗi file một dòng, có index), xoá theo đề.
- Gửi duyệt thì chụp, giữ hai bản. Xuất bản thì xoá hết. File không còn ai dùng được dọn sau khi commit.
- `deleteUnused` hỏi cả `media_asset` lẫn `test_snapshot_file`.
- `GET /admin/tests/{id}/previous` trả bản lần gửi trước và đề gốc (nếu là phiên bản mới), link đã ký, không lộ khoá file.
- So sánh là hàm thuần ở frontend, `utils/test-diff.ts`:
  1. Y hệt, cùng chỗ: không đổi. Y hệt, chỗ khác: chuyển chỗ.
  2. Cùng chữ nhưng khác đáp án, lời giải hoặc file: sửa, kể cả khi đã chuyển chỗ.
  3. Cùng chỗ, khác chữ: sửa.
  4. Còn lại: thêm, xoá.
- Đáp án được so theo cả nội dung lựa chọn, nên đổi chỗ hai lựa chọn mà giữ chữ cái vẫn hiện là đổi đáp án. Câu không có chữ riêng (điền chỗ trống) chỉ khớp theo vị trí, để đổi đáp án không bị hiểu là chuyển chỗ.
- Trang duyệt: chuyển giữa "Chỗ đã đổi" và "Cả đề", danh sách nhảy nhanh, nút mở đúng chỗ trong đề. Chữ cũ và mới hiện dạng chữ thường, không chạy HTML.

## Quyết định tự đưa ra

- Lần gửi bị rút: nếu còn bản cũ hơn thì bỏ bản chụp của lần rút. Nếu không, người đăng có thể sửa đáp án, gửi, rút rồi gửi lại, và người duyệt sẽ thấy "không có gì đổi" so với bản chưa ai đọc.
- Phiên bản mới gửi lại lần hai có cả hai mốc: mặc định so với lần gửi trước, đổi sang đề gốc được.
- Đề gửi trước khi có tính năng: nói rõ là không so được.
