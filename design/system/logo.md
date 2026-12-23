# Logo: hướng dẫn sử dụng

![Logo BandUp, bản ngang màu](assets/Logos/bandup-horizontal-color.svg)

**Ý tưởng — Rising bu.** Chữ *b* và *u* dùng chung một nét. Nét cuối của *u* vươn lên cao bằng chữ *b*: từ chân dòng lên tới đỉnh, nghĩa là **lên bậc**. Đầu nét bo tròn cho cảm giác vui và thân thiện. Chỉ nét vươn lên mang màu, nên logo vẫn đứng được khi in một màu.

Đã chốt ngày 19/12/2026. Mọi file nằm trong Assets: **Logos** (SVG), **Logo PNG**, **App icons** và **Logo board**.

## 1. Các phiên bản

| Phiên bản | File | Dùng khi |
| --- | --- | --- |
| Ngang (chính) | `bandup-horizontal-*` | Header web, email, slide: mặc định |
| Xếp dọc | `bandup-stacked-*` | Chỗ hẹp và vuông: trang đăng nhập, màn chờ, áo, sticker |
| Biểu tượng | `bandup-symbol-*` | Avatar, chỗ đã có tên BandUp bên cạnh |
| Biểu tượng cỡ nhỏ | `bandup-symbol-small` | Từ 16 đến 32px: nét dày hơn để chữ không bị lấp |
| Chữ | `bandup-wordmark-*` | Văn bản dài, chân trang, khi biểu tượng đã xuất hiện gần đó |
| App icon | `bandup-app-icon`, bộ App icons | Màn hình điện thoại, PWA, tab trình duyệt |

Mỗi phiên bản có 5 bộ màu:

| Bộ màu | Nền nên dùng |
| --- | --- |
| `color`: mực mận + hồng | Nền sáng: trắng, `background`, `card` |
| `reversed`: trắng + hồng phấn | Nền mận, nền tối |
| `on-pink`: trắng + vàng nắng | Nền hồng BandUp (`brand`), thanh bên, thẻ hero |
| `black` | In một màu, fax, khắc |
| `white` | Ảnh tối hoặc nền màu khác khi không dùng được `reversed` |

Bản `reversed`, `on-pink` và `white` có nét mảnh hơn một chút (27 thay vì 30), vì chữ trắng trên nền tối luôn trông dày hơn thực tế.

## 2. Khoảng trống

![Khoảng trống quanh logo](assets/Logo%20PNG/bandup-clearspace-1200.png)

Chừa tối thiểu **một độ rộng nét** (bằng một thân chữ *b*) ở mọi phía. Khoảng này co giãn theo logo, không dùng một khoảng cố định.

## 3. Kích thước tối thiểu

| Phiên bản | Màn hình | In |
| --- | --- | --- |
| Ngang | rộng 96px | rộng 25mm |
| Xếp dọc | rộng 64px | rộng 18mm |
| Biểu tượng | 24px (dưới 24px dùng `bandup-symbol-small`, dưới 20px dùng favicon ô hồng) | 6mm |

## 4. Màu

| Tên | HEX | RGB | CMYK (ước tính) | Token |
| --- | --- | --- | --- | --- |
| Hồng BandUp | `#ba4374` | 186 67 116 | 0 64 38 27 | `brand`, `logo-accent` |
| Mận (mực) | `#351d2d` | 53 29 45 | 0 45 15 79 | `foreground` |
| Vàng nắng | `#fbd452` | 251 212 82 | 0 16 67 2 | `sun` |
| Hồng phấn | `#f2a3c0` | 242 163 192 | 0 33 21 5 | Không có, nằm sẵn trong logo `reversed` |
| Nền hồng nhạt | `#fdf6f9` | 253 246 249 | 0 3 2 1 | `background` |

CMYK ở đây được quy đổi bằng công thức, chưa qua hồ sơ màu của nhà in. Trước khi in số lượng lớn, nhờ nhà in đối màu và chọn mã Pantone gần nhất. Tôi chưa chọn mã Pantone vì không kiểm chứng được.

**Các cặp logo và nền đã duyệt:**
- `color` trên trắng hoặc hồng nhạt
- `reversed` trên mận
- `on-pink` trên hồng BandUp
- `black` trên trắng
- `white` trên ảnh tối

Trên ảnh sáng hoặc nền rối: đặt logo trong một ô `card` trắng bo `radius-lg`.

## 5. Chữ

- Wordmark vẽ từ **Baloo 2 ExtraBold**, đã chuyển thành path. Đừng gõ lại chữ "bandup" bằng font.
- Chữ đi kèm logo trên web: Baloo 2 cho tiêu đề, Nunito cho chữ thường (xem mục Chữ của design system). Cả hai dùng giấy phép SIL Open Font License, được phép dùng trong logo.
- Trong câu chữ thường, viết **BandUp**. Wordmark trong logo luôn viết thường: "bandup".

## 6. Đừng

- Kéo dãn, bóp méo, xoay hoặc nghiêng logo.
- Đổi màu ngoài bảng trên, kể cả đổi nét vươn lên sang màu kỹ năng hay màu bậc.
- Thêm bóng đổ, viền, gradient hay hiệu ứng.
- Dùng bản `color` trên nền hồng hoặc nền tối: mực mận sẽ chìm. Hãy dùng `on-pink` hoặc `reversed`.
- Tách biểu tượng và chữ rồi tự ghép lại với tỉ lệ khác, hoặc đổi vị trí của chúng.
- Đặt logo trong phòng thi thử. Theme `exam` chỉ dùng bản `black` cỡ nhỏ ở góc, hoặc không có logo.

## 7. Icon cho web và app

Bộ **App icons** gồm:
- `favicon.svg` và `favicon-16/32/48.png`: ô hồng, để đọc rõ trên cả tab sáng và tab tối.
- `apple-touch-icon.png` (180px) và `maskable-512.png`: ô vuông kín, vì hệ điều hành tự bo góc. Mark nằm trong vùng an toàn 80%.
- `icon-192.png` và `icon-512.png`: ô đã bo góc.
- `site.webmanifest.json`.

Đoạn `<head>`:

```html
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#ba4374">
```

`favicon.ico` (16/32/48) không tải lên đây được vì design system không nhận đuôi `.ico`. Có thể dựng lại từ `favicon-16/32/48.png` bằng bất kỳ công cụ tạo ICO nào. Khi đưa vào Next.js, đặt các file vào `frontend/public/`. Đổi tên `site.webmanifest.json` thành `site.webmanifest`.

## 8. Đã kiểm tra

- **Cỡ nhỏ:** thang kích thước 16 đến 256px. Bản small đọc rõ ở 16px.
- **Màu và nền:** bản một màu đen và trắng, bản thang xám (nét hồng vẫn tách được khỏi mực), nền ảnh, nền hoạ tiết.
- **Nheo mắt (blur):** vẫn nhận ra hình dáng.
- **Lật và xoay:** lật gương ra "dw", xoay 180° ra "mq", không thành nghĩa xấu.
- **Đặt cạnh logo giáo dục khác:** Codecademy, Coursera, Khan Academy, Treehouse, O’Reilly… Không logo nào dùng hồng hay chữ ghép tương tự.
- **Pháp lý:** chưa tra cứu nhãn hiệu. Nếu sau này mở public hoặc đăng ký nhãn hiệu, cần tra cứu chuyên nghiệp (cơ sở dữ liệu nhãn hiệu của Cục SHTT và tìm kiếm hình ảnh ngược).
