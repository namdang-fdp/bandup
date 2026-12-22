# HeroCard

Thẻ hero màu hồng ở đầu trang chủ: lời chào, việc hôm nay, điểm hiện tại → mục tiêu, thanh tiến độ, hai nút và Bu.

**Khi nào dùng:** đầu trang chủ và đầu trang Lộ trình. Mỗi trang một thẻ.

**Người dùng component cung cấp:**
- `title`: lời chào kèm việc hôm nay, theo giọng văn "mình – bạn".
- `description`: một câu, có thời lượng.
- `current`, `target`: điểm thang 10. Hoặc truyền thẳng `progress` dưới dạng tỉ lệ 0–1.
- `meta`: mảng chuỗi ngắn, ví dụ bậc mục tiêu và ngày thi.
- `primaryAction` và `secondaryAction`, mỗi cái có dạng `{label, onClick, icon}`.
- `mascotSrc`: URL của một biểu cảm Bu, thường là `bu-hello` hoặc `bu-happy` trong Assets → Mascot. Kèm `mascotAlt`.

**Lưu ý**
- Chữ trắng trên `brand` đạt 5.1:1. Thanh tiến độ dùng `sun` trên nền trắng 25%.
- Nhãn mặc định là "Hiện tại" và "Mục tiêu". Giao diện tiếng Anh thì truyền `currentLabel` và `targetLabel`.
- Đừng nhồi quá ba dòng `meta`, và đừng đặt hai Bu trong cùng một màn hình.
