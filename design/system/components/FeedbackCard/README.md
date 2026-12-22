# FeedbackCard

Thẻ phản hồi của "Biến ý thành câu" (cũng dùng cho Viết). Thẻ chỉ hiện **sau khi người học bấm Nộp**, theo thứ tự: khen → câu của bạn có đánh dấu → câu mẫu ở bậc mục tiêu → câu nâng một bậc → từ còn thiếu kèm nút lưu.

**Người dùng component cung cấp:**
- `praise`: lời khen phần đúng, một câu.
- `mascotSrc`: thường là `bu-proud`.
- `segments`: câu của người học, cắt thành đoạn `{kind, text, fix}`:
  - `keep`: phần đúng (nền `mark-keep`).
  - `fix`: lỗi bị gạch (`mark-fix`), theo sau là bản sửa.
  - `gap`: chỗ người học viết tiếng Việt, hiện "túi vải → a cloth bag" (nền `mark-gap`).
  - không có `kind`: chữ thường.
- `sample` và `upgrade`: mỗi cái có dạng `{level, en, vi, note}`. Câu mẫu luôn bằng tiếng Anh, có bản dịch tiếng Việt và giải thích.
- `missing`: mảng `{vi, en, saved?}`. `onSave(item)` được gọi khi bấm "+ Lưu". Thẻ tự đổi chip đã lưu thành "Đã lưu ✓".
- Nhãn các mục (`attemptLabel`, `sampleLabel`, `upgradeLabel`, `missingLabel`) đổi được khi giao diện tiếng Anh.

**Đừng**
- Hiện thẻ, hoặc bất kỳ phần nào của nó, trước khi người học nộp bài.
- Đảo thứ tự: luôn khen trước, sửa sau.
- Bỏ bản dịch tiếng Việt của câu mẫu.
