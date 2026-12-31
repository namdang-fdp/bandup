# BAND-112: Nghe rồi gõ

Trạng thái: chờ owner duyệt. Phần "nút mở bộ thẻ của bài" đã xong ở BAND-131. Bộ thẻ chính tả Listening là nội dung, làm sau khi chế độ này lên web.

## Mục đích

Trong IELTS Listening, nghe ra từ mà viết sai một chữ là mất điểm. Chế độ này tập đúng việc đó: nghe một từ, gõ lại cho đúng chính tả.

## Người học thấy gì

Trang bộ thẻ có thêm ô **"Nghe rồi gõ"**, chữ nhỏ "Nghe từ, gõ đúng chính tả". Vào đó, mỗi lượt 20 từ như các chế độ khác:

1. Máy đọc từ. Giữa thẻ là một nút loa lớn để nghe lại, bấm bao nhiêu lần cũng được.
2. Gõ từ rồi Enter. Con trỏ luôn ở ô gõ.
3. Hiện đúng hay sai, từ đúng, phiên âm, nghĩa và câu ví dụ. Sai thì thấy cả chữ mình đã gõ, chỗ khác được đánh dấu.
4. Từ sai gặp lại trong lượt, như chế độ Gõ từ.

**Nút "Xem nghĩa"** hiện nghĩa tiếng Việt trước khi gõ, vì có từ đọc giống nhau (principal, principle). Bấm nút này không bị trừ gì.

**Không có giọng tiếng Anh trên máy** thì không hiện ô này. Mở thẳng đường dẫn thì có một câu báo và nút về bộ thẻ. Trình duyệt chặn tự phát tiếng thì nút loa vẫn dùng được, không báo lỗi.

Dùng giọng có sẵn trên máy, như nút loa hiện nay. Không gọi Azure.

**Thẻ chơi được:** từ chỉ gồm chữ cái, khoảng trắng, gạch nối và dấu nháy. Thẻ tự tạo có số, dấu gạch chéo hay ngoặc thì bỏ qua, và ô ghi "12 trên 15 thẻ chơi được" như Điền chỗ trống. Cả 1.336 từ công khai đều chơi được.

## Thế nào là đúng

- Sai một chữ là sai. Không có mức "gần đúng".
- Không tính hoa thường, khoảng trắng thừa, kiểu dấu nháy, dấu chấm cuối. Gạch nối và khoảng trắng coi như nhau, vì nghe không phân biệt được.
- Cách viết Anh và Mỹ đều đúng: colour và color, centre và center, organise và organize. Dùng danh sách cặp từ cố định, không dùng quy tắc đuôi, vì quy tắc sẽ nhận nhầm "exercize". Danh sách tự soạn, khoảng 100 cặp hay gặp trong bài thi, không chép từ nguồn khác.

## Tính vào việc học thế nào

| Trả lời | Lịch ôn |
|---|---|
| Đúng | Tính nhẹ, như Trắc nghiệm: nghe rồi viết đúng chưa chắc đã nhớ nghĩa |
| Lệch một chữ | Vẫn hiện là sai và gặp lại trong lượt. Lịch ôn tính là "khó", như chế độ Gõ từ, nên từ đã thuộc không thành từ quên |
| Sai hẳn, hoặc bỏ qua | Từ quay lại sớm |

Ghi vào chiều Việt sang Anh, nên cũng tính vào số từ "đã thuộc" của bộ thẻ, như Trắc nghiệm và Gõ từ. Số đó dùng cho lời mời làm lại bài đọc khi thuộc 80%. Phút học, XP và chuỗi ngày vẫn tính như các chế độ khác.

## Các cách lưu đã cân nhắc

| Cách | Được | Mất |
|---|---|---|
| **A. Vẫn là `TYPING`, thêm cột `heard` (tôi đề xuất)** | Bản web trước đọc được, một lần phát hành | Thêm một cột |
| B. Giá trị mới trong `ReviewActivity` | Tên rõ hơn | Bản trước gặp giá trị lạ thì lỗi, phải chia hai lần phát hành |
| C. Không lưu, như Ghép cặp | Không sửa backend | Không có XP, không nhớ từ nào hay sai, lượt sau gặp lại đúng 20 từ cũ |

## Kỹ thuật

- Migration kế tiếp của `vocabulary`: `review_log` thêm `heard boolean NOT NULL DEFAULT false`.
- `ReviewItemsRequest.Review` thêm `heard`, không bắt buộc. Chỉ hợp lệ với `TYPING`, chiều `VI_EN`, mọi mức trừ `EASY`.
- `SchedulePolicy`: trả lời đúng có `heard` tính như đoán đúng ở `CHOICE`. Tính lại lịch từ lịch sử cũng phải đọc `heard`, để ra cùng kết quả. Không tăng `VERSION`, vì lịch sử cũ không đổi.
- Frontend: trang `decks/[id]/listen`, dùng lại `StudyPage`, `StudyFrame`, `useRound`, `useVoice`, `Verdict`. Tách phần chung của `TypeQuestion` khi cần, không chép lại. Hàng đợi trả lời khi mất mạng giữ được `heard`.
- Hàm chấm mới đặt cạnh `judge` trong `utils/text.ts`. `judge` và các chế độ cũ không đổi.
- Tiếng dừng khi sang từ khác hoặc rời trang.

## Kiểm thử

- Chấm: sai một chữ, hoa thường, dấu nháy, gạch nối, cụm từ, cặp Anh và Mỹ theo cả hai chiều, "exercize" là sai, "for" không thay được "four".
- Backend: `heard` thiếu thì như cũ; sai chỗ thì bị từ chối; gửi lại cùng câu trả lời không tính hai lần; tính lại lịch cho đúng kết quả cũ.
- Giao diện: không có giọng, giọng tới muộn, xem nghĩa, nghe lại, bàn phím từ đầu tới cuối lượt, mất mạng rồi gửi lại.
- Ô gõ tắt tự sửa, gợi ý và kiểm tra chính tả của bàn phím.
- Từ đúng không nằm trong nhãn, tiêu đề hay chữ cho trình đọc màn hình trước khi trả lời.
- Trong trình duyệt ở 1280 và 390 px, đủ vi và en.

## Không làm

Đọc chậm, chọn giọng, đọc cả câu, giới hạn số lần nghe, thêm vào trang Ôn từ mỗi ngày.

## Làm cùng lúc với BAND-147

Hai task cùng thêm migration cho `vocabulary` và cùng sửa `messages`, `openapi.json`, `schema.d.ts`. BAND-147 lấy V12, task này lấy V13. Ai merge sau thì cập nhật từ main, đổi sang số trống kế tiếp và tạo lại hai file sau.

## Tôi tự chọn, owner sửa nếu không đúng

- Trả lời đúng ở đây cũng làm từ thành "đã thuộc", dù chưa hỏi nghĩa.
- Lệch một chữ thì màn hình báo sai, nhưng lịch ôn chỉ tính là khó.
- Xem nghĩa không bị trừ gì. Gạch nối và khoảng trắng coi như nhau.
- Lưu bằng cột `heard`, không thêm loại trả lời mới.
