# Mascot: Bu

![Bu và 10 biểu cảm](assets/Mascot/bu-character-sheet.png)

**Bu** là chú thỏ của BandUp. Hai tai chính là hai nét dọc của logo, tai hồng cao hơn là nét "lên bậc". Đôi tai là công cụ biểu cảm chính:
- dựng thẳng khi vui
- vươn cao khi ăn mừng
- gập một bên khi phân vân
- nghiêng khi buồn ngủ
- cụp xuống khi buồn.

**Tính cách:** một người bạn học cùng bàn, chăm chỉ, hay khen, không bao giờ chê bai. Bu nói chuyện đúng giọng văn của BandUp: xưng "mình – bạn", ngắn và ấm.

## 1. Biểu cảm và chỗ dùng

| File | Biểu cảm | Dùng ở |
| --- | --- | --- |
| `bu-hello` | Chào (vẫy tay) | Trang chủ, đăng nhập, onboarding, trạng thái trống |
| `bu-happy` | Vui | Hoàn thành nhiệm vụ, câu đúng, lưu từ thành công |
| `bu-celebrate` | Lên bậc | Đạt bậc mới, mốc streak (7, 30, 100 ngày), xong bài thi thử |
| `bu-proud` | Khen | Phản hồi AI: phần "giữ và khen" (`mark-keep`) |
| `bu-thinking` | Phân vân | Bước xác nhận độ tự tin, đang chấm bài, đang tải |
| `bu-wow` | Ồ! | Từ mới, mẹo hay, ô "chắc mà sai" trên trang kết quả |
| `bu-sad` | Tiếc quá | Mất streak, bài chưa đạt. Luôn đi kèm một lời động viên |
| `bu-sleepy` | Buồn ngủ | Email nhắc học, lâu chưa vào, có từ đến hạn ôn |
| `bu-listening` | Đang nghe | Luyện Nghe, dictation, phòng nói 2D lúc giám khảo đang nghe |
| `bu-writing` | Đang viết | Luyện Viết, "Biến ý thành câu", trạng thái AI đang sửa bài |
| `bu-avatar`, `bu-avatar-on-pink` | Đầu giản lược trong ô tròn | Avatar "Hỏi BandUp AI", bong bóng chat, thông báo, cỡ 16–48px |

Mỗi biểu cảm có bản SVG (dùng trong app) và PNG 512px (dùng cho email, slide, mạng xã hội). Tất cả nằm ở Assets → Mascot.

## 2. Cách dùng

- **Kích thước:** biểu cảm đầy đủ từ 64px trở lên, thường dùng 96–160px. Dưới 64px dùng `bu-avatar`.
- **Một Bu mỗi màn hình.** Đặt cạnh lời nhắn mà Bu đang "nói", không dùng làm hoạ tiết rải khắp nơi.
- **Nền:** Bu có thân kem và viền mận, nên đứng tốt trên `background`, `card`, nền hồng `brand` và nền mận. Trên nền tối, viền mận chìm đi nhưng thân kem vẫn nổi, nên vẫn dùng được.
- **Đi cùng chữ:** Bu luôn đi kèm một câu ngắn. Ví dụ:
  - "Xong hết rồi, giỏi quá!" cạnh `bu-happy`
  - "12 từ đang đợi bạn đó" cạnh `bu-sleepy`.
- **Chuyển động:** nảy nhẹ khi xuất hiện, tai rung khi ăn mừng. Khi bật `prefers-reduced-motion`, hiện thẳng tư thế tĩnh.

## 3. Không dùng Bu ở đâu

- **Phòng thi thử (theme `exam`):** không có Bu. Bu chỉ xuất hiện lại ở trang kết quả.
- **Trước khi nộp bài** ở "Biến ý thành câu", Viết và Nói: không dùng Bu để gợi ý. Lúc này Bu chỉ được cổ vũ chung chung.
- **Thông báo lỗi kỹ thuật** (mất mạng, lỗi máy chủ): dùng icon Lucide và chữ, đừng để Bu gánh lỗi của hệ thống.
- **Điểm dưới 4.0:** dùng `bu-hello` hoặc `bu-proud` kèm câu "Đây là điểm xuất phát", không dùng `bu-sad`.

## 4. Đừng

- Đổi màu tai hồng sang màu kỹ năng hay màu bậc. Tai hồng luôn là `brand`.
- Kéo dãn, xoay, cắt mất tai, hoặc tự vẽ thêm biểu cảm bằng cách ghép mảnh từ các file khác nhau.
- Tự vẽ biểu cảm mới khi chưa làm theo các bộ phận chuẩn trong `bu.py` (tai, đầu, mắt, miệng, phụ kiện).
- Đặt Bu cạnh mascot của sản phẩm khác, hoặc tạo dáng bắt chước mascot của họ.

## 5. Dựng hình

- **Bảng màu:** kem `#fffaf7` (thân), mận `#351d2d` (viền 9/256, mắt, miệng), hồng `#ba4374` (tai phải, mũi), hồng phấn `#f2a3c0` (má, đệm chân), hồng nhạt `#ffe7f0` (lòng tai trái), vàng nắng `#fbd452` (sao, bút).
- **Tai:** pill rộng 40 trên canvas 256. Tai trái đặt tại x = 84, tai phải tại x = 172. Tai phải luôn cao hơn tai trái khoảng 14 đơn vị.
- **Đầu:** đường cong khép kín rộng 160, đỉnh y = 100, đáy y = 238.
- **Bộ phận:** mọi biểu cảm được ghép từ các bộ phận chuẩn: 5 dáng tai, 8 kiểu mắt, 8 kiểu miệng, phụ kiện. Nguồn là `bu.py` trong bộ kit.
- **Không có chữ thật:** chữ "?" và "zzz" đã chuyển thành path.
