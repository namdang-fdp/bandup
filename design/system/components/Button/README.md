# Button

Nút bấm dạng pill của BandUp. Nút chính có cái bóng đặc kiểu hoạt hình (`shadow-pop`) và lún xuống 2px khi bấm.

**Khi nào dùng**
- `primary`: hành động chính, mỗi khu vực chỉ một nút ("Vào thi thử", "Nộp bài").
- `secondary`: hành động phụ, nền hồng nhạt ("Đổi mục tiêu").
- `outline`: lựa chọn trung tính ("Xem lại").
- `ghost`: hành động nhẹ, dạng chữ ("Bỏ qua").
- `on-brand` và `on-brand-soft`: dùng trên nền hồng (thẻ hero, thanh bên).

**Người dùng component cung cấp:**
- `children`: nhãn ngắn, dạng động từ.
- `icon`: tuỳ chọn, một SVG Lucide 20px.
- `onClick`, `disabled`, `type`.

**Props**
- `variant`: `primary` (mặc định) | `secondary` | `outline` | `ghost` | `on-brand` | `on-brand-soft`
- `size`: `sm` (36px) | `md` (44px, mặc định) | `lg` (52px)
- `pop`: bật/tắt bóng hoạt hình. Mặc định bật với `primary` và `on-brand`.
- `aria-label`: bắt buộc khi nút chỉ có icon.

**Đừng**
- Đặt hai nút `primary` cạnh nhau.
- Dùng `primary` trong phòng thi. Theme `exam` tự đổi `primary` sang xám mận. Nút "Nộp bài" nên tắt `pop`.
- Dùng màu kỹ năng cho nút.
