# BAND-130: Công cụ cho trang làm bài Viết

**Bản nháp ngày 30/12/2026, chờ owner duyệt** · Kaneo BAND-130

## Vấn đề

Trang làm bài Viết chỉ có đề và một ô gõ. So với phòng thi trên máy và với bài Đọc của BandUp:

- **Hình đứng trước đề.** `PaperSection` vẽ tệp của nhóm rồi mới tới câu hỏi, nên biểu đồ nằm trên câu "The chart below shows…".
- Hình bị giới hạn cao 384 px (`max-h-96`) và không phóng to được. Chú thích nhỏ khó đọc.
- Không có chỗ lập dàn ý, không tô được đề. Bài Đọc có cả hai (BAND-117).
- Không bật tính giờ lúc bắt đầu thì không biết đã viết bao lâu.
- Nộp bài 12 từ cho đề 150 từ mà không được nhắc.

## Kết quả cần có

Người học đọc đề, nhìn rõ biểu đồ, lập dàn ý rồi viết mà không rời trang, và biết mình đang ở đâu về giờ và số từ.

**Không làm:** AI gợi ý khi đang viết, kiểm tra chính tả (phòng thi không có), định dạng chữ, đổi cách chấm, bảng cụm từ gợi ý, kéo đổi độ rộng hai cột.

## Công cụ

| Công cụ | Luyện tập | Thi thử | Xem lại |
|---|---|---|---|
| Hình đứng sau đề, phóng to | Có | Có | Có |
| Dàn ý | Có | Có | Xem |
| Tô ba màu và ghi chú trên đề | Có | Có | Xem |
| Giờ đã viết | Có, khi không tính giờ | Không, đã có đồng hồ thi | Không |
| Số từ và mốc | Có | Có | Như hiện nay |
| Nhắc khi nộp thiếu từ | Có | Có | Không |

### Đề và hình

- Thứ tự trong cột đề: tên phần, hướng dẫn, đề bài, hình. Áp cho bài Viết ở cả màn làm bài, thi thử và xem lại, IELTS và VSTEP. Nghe và Đọc giữ thứ tự cũ.
- Hình rộng tối đa bằng cột, bỏ giới hạn 384 px trong bài Viết. Hình cao hơn màn hình thì cột đề tự cuộn.
- Bấm vào hình thì mở `Dialog` gần kín màn hình, hiện vừa khung, có nút phóng to tới cỡ thật rồi kéo bằng cuộn. `Esc` đóng và trả focus về hình. Hình là một `button` có tên cho màn hình đọc. Link hết hạn vẫn được xin lại như `MediaPlayer` đang làm.
- Cũng áp phóng to cho hình của bài Nghe và Đọc, vì bản đồ cần như biểu đồ. Không đổi thứ tự hay cỡ của chúng.

### Dàn ý

- Máy tính: ô `Dàn ý` ở cuối cột đề, đóng mở được. Không dùng ngăn kéo bên phải như bài Đọc vì nó che ô viết. Nhớ trạng thái đóng mở trên máy.
- Điện thoại: nút mở ngăn từ dưới lên.
- Dùng trường `scratch` của `practice.section_marks`, giới hạn 5.000 ký tự như cũ. Không tính vào số từ và không gửi cho AI chấm.

### Tô đề

- Dùng lại `MarkedPassage` cho chữ của câu hỏi. Thanh công cụ, phím tắt và cách lưu y như bài Đọc, không có nút lưu từ.
- Vị trí tính theo chữ của câu hỏi đầu tiên trong phần. Mỗi phần Viết chỉ có một câu; phần có nhiều hơn một câu thì tắt tô.
- Ô viết là `textarea`, nên phím `1` `2` `3` không được chặn khi đang gõ. `useKeys` đã bỏ qua ô nhập, cần test.

### Giờ và số từ

- Không tính giờ: đầu trang hiện giờ đã viết, chỉ đếm khi trang đang mở và nhìn thấy. Giữ trong `localStorage` theo lượt làm, tải lại không mất. Bấm vào thì ẩn, nhớ lựa chọn. Quá số phút của phần thì đổi sang màu cảnh báo, không có tiếng, không chặn gì.
- Dưới ô viết: `12 / 150 từ`. Đủ mốc thì có dấu tích và màu xanh. Màn hình đọc chỉ được báo một lần khi vừa đủ.

### Nộp bài

- `SubmitDialog` thêm một dòng cho mỗi phần Viết đã có chữ nhưng thiếu từ: "Bài 1 mới có 12 từ, đề yêu cầu 150". Vẫn nộp được. Bài trống thì giữ lời nhắc bỏ trống đang có.

### Xem lại

- Phần đề gấp lại như hiện nay, mở ra thấy chỗ tô và ghi chú. Dàn ý hiện dưới đề khi có chữ.

## Backend

- `MarksServiceImpl.check` nhận thêm `WRITING`. Với Viết, `struck` và `words` phải rỗng, có thì 400 như lỗi hiện nay.
- Sửa mô tả API đang nói "not a reading part". Không cần migration.
- Frontend chỉ tải và gửi marks khi bài có phần Đọc hoặc Viết.
- Kết luận "đã tìm ra chỗ" của BAND-117 chỉ đọc phần Đọc. Thêm test để chắc chỗ tô của bài Viết không lẫn vào.
- Trang quyền riêng tư đã kể chỗ tô, ghi chú và giấy nháp. Đổi chữ nếu câu đó chỉ nói về bài đọc.
- Xoá tài khoản (BAND-79) đã xoá `section_marks`, không cần thêm gì.

## Kiểm thử

- Backend: Viết lưu được dàn ý và chỗ tô, từ chối `struck` và `words`, Nghe vẫn bị từ chối, thi thử chỉ ghi phần đang mở, người khác không đọc được.
- Frontend: hình đứng sau đề ở ba màn; Nghe và Đọc giữ thứ tự; mở, phóng to, đóng hình và trả focus; dàn ý lưu rồi tải lại còn; gõ số trong ô viết ra số; đồng hồ dừng khi ẩn trang và còn sau khi tải lại; mốc từ; hộp nộp bài khi thiếu từ, đủ từ, trống, hai phần; lưu dàn ý lỗi không chặn nộp bài.
- Trong trình duyệt ở 1280 và 390 px: cả trang không cuộn, chỉ các cột cuộn (lỗi đã sửa ở BAND-128).
- Tạo lại `openapi.json` và `schema.d.ts`. Đủ vi và en. Fixture tự viết, không đưa đề Cambridge vào Git.
- Bộ kiểm thử đầy đủ để CI chạy.

## Tranh chấp với việc khác

- BAND-128 (PR #118) sửa `paper-section.tsx` và `marked-passage.tsx`. Bắt đầu sau khi PR đó merge.
- BAND-129 không đụng các file này, trừ `messages/*.json`, `openapi.json`, `schema.d.ts`.

Một nhánh, một PR tiếng Anh. Không cần khoá thật nào. Không tự merge.

## Owner cần quyết

1. Đồng hồ giờ đã viết hiện sẵn, bấm để ẩn. Đề xuất: có.
2. Nộp thiếu từ chỉ nhắc, không chặn. Đề xuất: có, như thi thật.
