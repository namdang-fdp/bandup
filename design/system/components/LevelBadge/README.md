# LevelBadge

Huy hiệu bậc VSTEP (B1, B2, C1 hoặc chưa đạt bậc), có thể kèm điểm thang 10 và chữ "ước tính".

**Khi nào dùng:**
- trang kết quả thi thử
- thẻ câu mẫu theo bậc trong "Biến ý thành câu"
- hồ sơ (bậc mục tiêu)
- danh sách lịch sử làm bài.

**Người dùng component cung cấp:** `level`, hoặc `score` để tự quy ra bậc theo bảng ULIS:
- 4.0–5.5 → B1
- 6.0–8.0 → B2
- 8.5–10 → C1
- dưới 4.0 → chưa đạt bậc.

Hàm `BandUp.levelFromScore(score)` làm đúng phép quy đổi này.

**Props**
- `level`: `B1` | `B2` | `C1` | `none`
- `score`: số, hiển thị một chữ số thập phân
- `estimated`: thêm chữ "ước tính" (`estimatedLabel` để đổi chữ khi giao diện tiếng Anh). Bắt buộc bật với mọi điểm do AI chấm.
- `label`: thay nhãn. Ví dụ "Điểm xuất phát" cho điểm dưới 4.0.
- `size`: `md` | `lg`

**Đừng**
- Tô đỏ bậc thấp. `none` luôn là xám.
- Bỏ chữ "ước tính" khỏi điểm Viết/Nói.
