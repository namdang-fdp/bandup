# BAND-160: bốn màn chọn bài theo kiểu Luyện đề

## Mục đích

Thi thử, Luyện nghe, Phòng nói và Biến ý thành câu đang là một lưới phẳng: người học không biết làm gì tiếp, và không thấy được kho nội dung. Làm trước đợt import dữ liệu lớn.

Owner chốt wireframe ngày 2027-01-01 và bảo làm luôn.

## Cách đã cân nhắc

1. Tủ sách bìa, bấm bìa mới thấy đề. Gọn nhưng giấu nội dung. Loại.
2. Mục lục hai cột (kiểu Notion). Lộ nhiều nhất nhưng ít hình. Không chọn.
3. **Chọn:** một card "làm tiếp" to, bên dưới là các hàng ngang có số lượng và "Xem tất cả", giống trang Luyện đề đang có. Dùng lại `Shelf` và bố cục của `Today`.

## Thiết kế

Chung: card "làm tiếp" là một component tách từ `Today` (Luyện đề dùng lại luôn). Hàng dùng `Shelf`. "Xem tất cả" là tham số trên địa chỉ, nên nút Back của trình duyệt quay lại được.

Chỉ hiện dòng ghi chú trên card khi có dữ liệu thật để nói.

| Màn | Card | Hàng | Xem tất cả |
|---|---|---|---|
| Thi thử | đề chưa thi đầu tiên của cuốn đang làm | một hàng mỗi bộ (mọi cuốn Cambridge IELTS chung một hàng, owner chốt khi nghiệm thu); nhãn Đã thi / Đang thi | lưới đề của bộ, lọc theo cuốn, phân trang |
| Luyện nghe | bài đang nghe dở, chưa có thì bài ngắn đầu tiên | Thành ngữ, Ngữ pháp, IELTS, VSTEP; tab Tất cả / Bài ngắn / IELTS / VSTEP | lưới và bộ lọc cũ |
| Phòng nói | chủ đề chưa nói đầu tiên | Part 1, 2, 3; chọn đề thi và kiểu Luyện tập / Thi | lưới chủ đề của Part |
| Biến ý | câu chưa trả lời đầu tiên | một hàng mỗi chủ đề; lọc theo loại câu | danh sách cũ theo chủ đề |

Phòng nói: bấm một chủ đề thì vào `/speaking/new` ở bước chọn giám khảo, đã có sẵn đề và Part. "Thi đủ 3 phần" chọn ngẫu nhiên một đề. Bước chọn đề cũ vẫn giữ cho các nút "nói lại đề này".

Biến ý: trang trả lời chuyển ra ngoài khung có menu, chỉ còn câu hỏi và ô viết.

## API (chỉ thêm, bản cũ vẫn chạy)

- `GET /attempts?mode=MOCK_EXAM`: biết đề nào đã thi.
- `GET /listening/clips?practised=true`: bài của tôi, mới nghe nhất trước.
- `GET /listening/clips`: trong cùng một đề xếp Part 1 → 4.
- `GET /tests/parts?examCode=IELTS&speaking=true`: tên các phần nói.

Không có migration.

## Khác wireframe, và vì sao

- Thi thử VSTEP chỉ có đề đủ 4 kỹ năng. Đề một kỹ năng không thi thử được (`TEST_NOT_FULL`), wireframe vẽ nhầm.
- Thi thử không hiện điểm trên thẻ: điểm tổng chỉ tính ở trang kết quả.
- Thi thử giữ ô tìm đề và băng "đang thi dở" đã có.
- Luyện nghe chưa lọc được theo chủ đề: bài nghe từ đề chưa có chủ đề trong dữ liệu.
- Phòng nói hiện hình theo kỹ năng, chưa theo chủ đề, vì lý do trên. Khi phần thi được gắn chủ đề thì hình tự đổi.
- Phòng nói VSTEP hiện tên đề, vì tên phần thi VSTEP chỉ là "Social Interaction"…
- Biến ý giữ phần "từ còn thiếu" ở cuối trang và nút thêm, xoá câu của người quản lý.

## Ngoài phạm vi

- Gom cuốn đề đang suy từ tên đề (`"… – Test 3"`). Cần một trường thật trước đợt import lớn; đây là task riêng.
- Gắn chủ đề cho phần thi trên production: chờ owner duyệt bảng phân loại.
- Import dữ liệu mới, video, VOA thêm.

## Nghiệm thu

CI xanh. Owner xem bốn màn, trên máy tính và điện thoại.
