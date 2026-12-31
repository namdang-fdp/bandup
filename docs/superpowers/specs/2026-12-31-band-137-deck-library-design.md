# BAND-137: Kho bộ thẻ chia theo mục tiêu

**Owner đã chốt giao diện ngày 31/12/2026 qua wireframe** · Kaneo BAND-137

## Vấn đề

- Kho có 161 bộ công khai. Tab Khám phá chỉ tải 100 bộ mới nhất, nên các bộ theo sách không hiện ra.
- 100 bộ viết cho BAND-136 không có `kind`, dồn hết vào kệ "Khác".
- Người học không thấy kho lớn cỡ nào và không biết chọn bộ nào.

## Giao diện

### Tab Khám phá

1. Số bộ và số thẻ của cả kho, rồi ô tìm.
2. **Học bộ này** và kệ **Đang học**: giữ như BAND-129.
3. **Chọn theo mục tiêu**: năm lối vào, mỗi lối có số bộ và "Đã học 3/31 bộ". Chưa học bộ nào thì không có dòng tiến độ.

| Lối vào | Gồm | Nhóm bên trong |
|---|---|---|
| Mới bắt đầu | `BEGINNER_*` | Làm quen và trò chuyện · Ăn uống · Nhà cửa và đồ dùng · Mỗi ngày · Đi ra ngoài · Vui chơi và sức khoẻ |
| Đi làm | `WORK_*` | Ở văn phòng · Tìm việc và nhân sự · Kinh doanh và quản lý · Tiền bạc · Dịch vụ và du lịch · Kỹ thuật và chuyên môn |
| Luyện thi | `EXAM_*` | Bài Viết · Từ học thuật · Cụm từ và thành ngữ · Chủ đề hay ra thi |
| B1 theo chủ đề | `B1_TOPICS` | Không chia |
| Theo sách | không có `shelf`, có `kind` | Từ trong bài đọc · Cụm từ cho Viết và Nói · Paraphrase · Chính tả |

Bộ không có cả `shelf` lẫn `kind` nằm ở lối vào thứ sáu, **Bộ khác**. Lối vào không có bộ nào thì không hiện.

### Trang của một mục tiêu

`/decks?goal=WORK`: nút về, tên, số bộ, hàng nút lọc, rồi từng nhóm. Lọc theo cấp độ; "Theo sách" lọc theo chủ đề vì các bộ đó không có cấp. Nhóm trống thì không hiện. Bấm một bộ mở khung xem trước của BAND-129, bộ đã lưu thì mở bản của tôi.

Bìa trong một nhóm cùng màu. Nhãn trên bìa là cấp độ; bộ không có cấp thì là chủ đề.

### Tìm

Gõ từ hai ký tự: hiện các bộ có tên khớp và các từ khớp kèm nghĩa và bộ chứa từ đó. Từ trùng khít đứng đầu. Từ khoá nằm trong địa chỉ để nút Back trả lại đúng chỗ.

`/decks?kind=…` của BAND-129 không còn, mở ra thì về tab Khám phá. Gợi ý sau bài đọc giờ trỏ tới `/decks?goal=BOOKS&group=PARAPHRASE`, trang tự cuộn tới nhóm đó.

## Dữ liệu

`vocabulary.deck` và `vocabulary.deck_submission` thêm cột `shelf`, được để trống, có CHECK. Một mã nói cả lối vào lẫn nhóm.

- Migration đặt `shelf` cho 100 bộ của BAND-136 theo tên, chỉ với bộ gửi qua cổng nhận bài và không có `kind`.
- Bản sao lúc gửi duyệt chép `shelf`. Bản người học lưu về thì không, để bộ họ tự đăng không lên kệ của kho.
- MCP và intake nhận `shelf`. Người duyệt thấy nó ở trang duyệt. Form trên web không có.
- Bản backend trước không biết cột này: bộ nó đăng nằm ở "Bộ khác", không lỗi.

Cấp độ của một bộ là cấp có nhiều thẻ nhất, bằng nhau thì lấy cấp thấp hơn. Tính lúc đọc, không lưu.

## API

- `GET /shared-decks`: mỗi bộ thêm `shelf` và `level`.
- `GET /shared-decks/words?query=`: tối đa 20 từ trong kho, mỗi từ có nghĩa, `deckId` và tên bộ.
- Trang đọc đủ mọi trang của hai danh sách, mỗi trang 100 bộ, không dừng ở trang đầu.

## Khác wireframe

Đầu trang ghi số **thẻ** (cộng số thẻ của các bộ), không phải số từ khác nhau. Số này có sẵn, không cần API mới.

## Không làm

Đổi cách chọn bộ gợi ý, mục tiêu "Học tiếng Anh chung" trong hồ sơ, form sửa `shelf` trên web, tìm theo nghĩa tiếng Việt.

## Kiểm thử

- Backend: migration đặt đúng 100 bộ và không đụng bộ của người học; mã trong CHECK khớp enum; `shelf` đi từ gửi tới kho và không theo bản lưu; cấp độ, kể cả khi bằng nhau và khi không có; tìm từ: thứ tự, ký tự `%`, bộ chưa đăng không lộ.
- Frontend: đọc quá 100 bộ, từng lối vào, bộ khác, lọc, tiến độ, tìm theo từ, bộ đã lưu.
- CI chạy bộ kiểm thử đầy đủ.
