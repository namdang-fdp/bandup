# BandUp

BandUp v2 là nền tảng ôn **VSTEP** (bậc B1, B2, C1, thang điểm 10). Giao diện mặc định là tiếng Việt, có thể chọn tiếng Anh.

**Tinh thần:** vui, tròn trịa, kiểu hoạt hình như một người bạn học. Màu chính là **hồng BandUp**, chữ mực màu mận thay cho màu đen, điểm nhấn là màu vàng nắng. Chỉ phòng thi là tĩnh và trung tính.

Token giữ đúng tên biến shadcn mà frontend đang dùng (`background`, `primary`, `sidebar`…). Vì vậy `globals.css` chỉ cần đổi giá trị là cả app đổi theo.

## Năm nguyên tắc

1. **Vui ở ngoài, tĩnh trong phòng thi.** Trang chủ, từ vựng và luyện tập được dùng hồng, vàng, chip streak và mascot Bu. Phòng thi thử dùng theme `exam` (xám mận, không trang trí, không animation) và chỉ có những nút mà bài thi VSTEP trên máy có: chuyển câu, đánh dấu xem lại, nộp bài. Không thêm nút nào khác.
2. **Tự làm trước, gợi ý sau.** Ở "Biến ý thành câu", Viết và Nói: không nút "Gợi ý", không placeholder lộ đáp án, không panel từ vựng mở sẵn. Phản hồi chỉ xuất hiện sau khi bấm Nộp.
3. **Khen trước, sửa sau.** Phản hồi luôn theo thứ tự: giữ và khen phần đúng (`mark-keep`), sửa lỗi (`mark-fix`), điền chỗ dùng tiếng Việt (`mark-gap`), câu mẫu ở bậc mục tiêu, rồi bản nâng một bậc (`mark-upgrade`). Cuối cùng là nút "Lưu vào kho từ".
4. **Điểm AI luôn ghi "ước tính".** Điểm Viết/Nói do AI chấm luôn kèm chữ *ước tính* bằng `caption` `muted-foreground`. Điểm Nghe/Đọc quy đổi ra thang 10 cũng vậy.
5. **Bậc là điểm xuất phát, không phải án phạt.** Dưới 4.0 dùng `level-none` (xám), không dùng màu đỏ. Màu đỏ (`destructive`) chỉ dành cho câu sai cụ thể và ô "chắc mà sai".

## Logo

![BandUp logo](assets/Logos/bandup-horizontal-color.svg)

**Rising bu** (đã chốt 19/12/2026): chữ *b* và *u* dùng chung một nét, nét cuối của *u* vươn lên cao bằng chữ *b*, nghĩa là lên bậc. Mực màu mận (`foreground`). Nét vươn lên và chữ "up" màu hồng (`logo-accent`). Wordmark "bandup" là Baloo 2 ExtraBold đã chuyển thành path. Trong câu chữ thường, viết **BandUp**.

Bộ kit đầy đủ:
- **Logos:** bản ngang, xếp dọc, biểu tượng, chữ, mỗi loại 5 bộ màu (`color`, `reversed`, `on-pink`, `black`, `white`). Thêm bản cỡ nhỏ và sơ đồ khoảng trống.
- **Logo PNG**, **App icons** (favicon, apple-touch, PWA, manifest) và **Logo board** (5 slide mockup).
- Quy tắc khoảng trống, kích thước tối thiểu, bảng màu HEX/RGB/CMYK và những điều không nên làm: xem mục **Logo: hướng dẫn sử dụng**.

Nhắc nhanh:
- Nền sáng dùng `color`. Nền mận hoặc tối dùng `reversed`. Nền hồng dùng `on-pink`.
- Dưới 24px dùng `bandup-symbol-small`. Tab trình duyệt dùng favicon ô hồng.
- Phòng thi không có logo màu.
- Các concept đã thử nằm ở Assets → Logo concepts.

## Giọng văn

Xưng "mình – bạn", ngắn, ấm áp, hơi tinh nghịch như Duolingo nhưng không trẻ con.

| Chỗ dùng | Ví dụ |
| --- | --- |
| Lời chào trên hero | "Chào Mai, hôm nay mình ôn chủ đề Môi trường nhé!" |
| Chip tóm tắt | "Vào thi thử", "Ôn tiếp 12 từ", "Còn 2 nhiệm vụ" |
| Hoàn thành | "Xong hết rồi, giỏi quá!" · "Chuỗi 7 ngày, giữ lửa nha 🔥" |
| Nhắc học (email, sau này là push) | "12 từ đang đợi bạn đó. 5 phút thôi là xong!" |
| Khi sai | "Gần đúng rồi! Chỗ này mình dùng *cut down on* sẽ tự nhiên hơn." |
| Trước khi nộp | Không có gợi ý. Chỉ có đề bài và một câu khích lệ ngắn: "Cứ viết theo cách bạn nghĩ, chỗ nào chưa biết thì gõ tiếng Việt cũng được." |

- **Ngôn ngữ giải thích của AI** do từng người tự chọn (Việt/Anh). **Câu mẫu** luôn bằng tiếng Anh, có bản dịch tiếng Việt và giải thích cụm từ ngay bên dưới:
  > ✨ **B2:** I usually bring a cloth bag to cut down on single-use plastic.
  > 🇻🇳 Em thường mang túi vải để hạn chế đồ nhựa dùng một lần.
  > *Giải thích:* "cut down on" = cắt giảm, tự nhiên hơn "reduce".
- Emoji chỉ dùng trong lời khen, lời nhắc và phản hồi của AI. Không dùng trên nút, nhãn hay trong phòng thi.
- Tên kỹ năng: **Nghe, Đọc, Viết, Nói**. Trên giao diện tiếng Anh: Listening, Reading, Writing, Speaking. Bậc luôn viết B1, B2, C1. Điểm luôn có một chữ số thập phân (6.0, không viết 6).

## Màu

- **Nền và mực:** `background` là màu giấy ấm gần trung tính, để các thẻ `card` trắng nổi lên. Chữ dùng `foreground` mận (14.6:1). Chữ phụ dùng `muted-foreground`.
- **Hồng BandUp:** `primary` cho nút chính và tab đang chọn, chữ trắng trên đó đạt 4.6:1. `brand` là hồng pastel cho thẻ hero và panel nổi bật, `sidebar` là hồng rất nhạt cho thanh bên, chữ trên hai nền này màu mận. `brand-text` cho chữ màu và link. `brand-deep` dùng khi bấm và cho bóng `shadow-pop`. `secondary` (hồng nhạt) dùng cho nút phụ. Logo và mascot giữ hồng #ba4374.
- **Vàng nắng:** `sun` cho huy hiệu PRO (`pro-bg` + `pro-text`), ngôi sao và confetti. Chỉ dùng làm nền, không làm màu chữ trên nền trắng.
- **Thói quen:** chip streak (`streak-*`, hồng) và chip xu/điểm (`coin-*`, vàng) đặt trên thanh đầu trang.
- **Kỹ năng:** `skill-listening` (xanh dương), `skill-reading` (xanh lá), `skill-writing` (cam) và `skill-speaking` (tím, để không lẫn với hồng thương hiệu). Mỗi màu có một ô `-soft` pastel đặt sau icon (`icon-tile`). Bốn màu này gần nhau về độ sáng, nên luôn đi kèm tên hoặc icon.
- **Bậc VSTEP:** `level-b1` (teal), `level-b2` (chàm), `level-c1` (vàng kim, "vương miện") và `level-none` (xám, dưới 4.0). Huy hiệu bậc dạng pill: chữ là token bậc, nền là `-soft`.
- **Ma trận độ tự tin** (trang kết quả):
  - `conf-sure-right`: chắc – đúng, màu xanh.
  - `conf-sure-wrong`: chắc – sai, màu đỏ. Ô này to nhất và đứng đầu thứ tự đọc.
  - `conf-unsure-right`: phân vân – đúng, màu vàng.
  - `conf-unsure-wrong`: phân vân – sai, màu xám.
- **Dấu sửa bài:**
  - `mark-keep`: nền xanh nhạt sau phần đúng.
  - `mark-fix`: gạch hoặc gạch chân đỏ, bản sửa viết ngay sau.
  - `mark-gap`: nền vàng nhạt sau từ tiếng Việt và từ tiếng Anh điền vào. Các từ này được gom thành danh sách "Từ bạn còn thiếu".
  - `mark-upgrade`: nền chàm nhạt cho thẻ câu nâng bậc.
- **Transcript phần Nói:** `pron-miss` là gạch lượn sóng dưới từ phát âm sai. `speech-hesitation` đánh dấu khoảng lặng, "ờ/um" và chỗ tự sửa.
- **Trạng thái:** `success`, `warning`, `info` và `destructive`, mỗi màu có `-soft`.
- **Theme:** chỉ có `light` và **`exam`**, không có giao diện tối. Theme `exam` chỉ dùng trong phòng thi thử: nền trắng, xám mận trung tính, thanh bên không hồng, logo một màu. Mọi màu kỹ năng và trạng thái vẫn giữ để chấm điểm sau bài thi.

## Chữ

- **Baloo 2** (tròn, mập, có tiếng Việt) cho tiêu đề và điểm số. **Nunito** (bo tròn, có tiếng Việt) cho chữ thường. **Geist Mono** cho đồng hồ và số đếm từ. Cả ba lấy từ Google Fonts nên không cần kèm file font.
- Tiêu đề dùng `line-height` 1.2 để dấu chồng như Ỗ, Ẩ, Ữ không đụng dòng trên. Đừng giảm xuống dưới 1.15.
- Lời chào hero dùng `display`, tiêu đề mục dùng `h2`, tiêu đề thẻ dùng `h3`. Chữ giao diện dùng `body` (15px, đậm 500). Nút, tab và chip dùng `label` (800). Điểm dùng `score`.
- Trong phòng thi, bài đọc dùng `body` cỡ 16–17px để dễ đọc lâu, không dùng Baloo 2.

## Hình khối và chiều sâu

- **Nút luôn là pill** (`radius-full`), cao `control-md` 44px. Nút ở hero cao `control-lg` 52px. Nút hồng chính có `shadow-pop`: một bóng đặc 4px màu `brand-deep`. Khi bấm, nút dịch xuống 2px như một phím bấm.
- **Thẻ** dùng `radius-lg` 24px, đệm `space-6`, bóng `shadow-sm` ánh hồng. Thẻ hero và panel chat dùng `radius-xl` 32px.
- **Icon tile:** ô `icon-tile` 48px, góc `radius-md`, nền pastel `-soft`, icon Lucide 20px màu kỹ năng tương ứng.
- Khoảng cách theo bước 4px. Giữa các thẻ là `space-8`.

## Icon, minh hoạ, mascot

- **Lucide** (`lucide-react`), nét 2, cỡ `icon-md` 20px, đặt trong icon tile pastel.
- **Mascot: Bu**, chú thỏ có hai tai là hai nét của logo. Có 10 biểu cảm gắn với các trạng thái trong app (chào, vui, lên bậc, khen, phân vân, ồ, tiếc quá, buồn ngủ, đang nghe, đang viết) và avatar giản lược cho "Hỏi BandUp AI". Mỗi màn hình chỉ một Bu. Không có Bu trong phòng thi, và Bu không gợi ý trước khi người học nộp bài. Chi tiết ở mục **Mascot: Bu**, file ở Assets → Mascot.
- Ảnh tham khảo chủ dự án gửi chỉ dùng để lấy tông màu và cảm giác. Không dùng logo, mascot hay minh hoạ của sản phẩm khác.

## Chuyển động

- Có vui có thưởng: confetti hoặc nảy nhẹ khi xong nhiệm vụ hay giữ streak, vòng tiến độ chạy đầy, nút nhún khi bấm.
- **Phòng thi: không có animation**, chỉ có đồng hồ đếm ngược.
- Khi bật `prefers-reduced-motion: reduce`: tắt mọi vòng lặp và confetti, hiện thẳng trạng thái cuối.

## Màn hình chính (mẫu bố cục)

- **Trang chủ:**
  - Thanh trái `sidebar` hồng. Mục đang chọn là pill trắng `sidebar-primary`.
  - Thanh đầu trang có chip streak và chip xu.
  - Thẻ hero hồng: lời chào `display` màu mận, điểm hiện tại → mục tiêu bằng `score`, thanh tiến độ và nút pill trắng.
  - Thẻ "Nhiệm vụ hôm nay" có vòng tiến độ và các dòng tick `success`.
- **Từ vựng:**
  - Ôn hai chiều.
  - Chiều Việt → Anh là ô gõ chữ, không phải lật thẻ.
  - Thẻ từ có phiên âm, nút nghe, câu ví dụ, cụm đi kèm và huy hiệu nguồn.
- **Biến ý thành câu:**
  - Đề bài và một ô viết hoặc nói, không có gợi ý.
  - Sau khi nộp mới hiện phản hồi theo đúng thứ tự ở nguyên tắc 3.
  - Kèm chip "Từ bạn còn thiếu" có nút "+ Lưu".
- **Phòng thi thử:**
  - Theme `exam`.
  - Đầu trang chỉ có tên phần, đồng hồ `timer` và nút Nộp.
  - Dưới là dải số câu (đã làm / đánh dấu / chưa làm).
  - Audio Nghe chỉ phát một lần, không có nút tua.
- **Kết quả:**
  - Điểm từng kỹ năng bằng `score`, huy hiệu bậc và chữ "ước tính".
  - Ma trận độ tự tin 2×2.
  - Bước xác nhận một lần: "Hệ thống đoán bạn phân vân ở các câu này". Người dùng bỏ chọn những câu đoán sai rồi bấm Xác nhận.
- **Phòng nói 2D:**
  - Thẻ giám khảo và chỉ báo phần (Part 1/2/3).
  - Sóng âm dùng màu `skill-speaking`.
  - Chấm xong mới hiện transcript có `pron-miss` và `speech-hesitation`.

## Components

**Đã có component chạy trực tiếp** (`window.BandUp`, React 18, CSS chỉ dùng token):
- **Button:** pill, bóng hoạt hình trên nút chính.
- **LevelBadge:** huy hiệu B1/B2/C1, kèm điểm và chữ "ước tính".
- **HeroCard:** thẻ hero hồng trên trang chủ, có Bu.
- **FeedbackCard:** thẻ phản hồi "Biến ý thành câu", chỉ hiện sau khi người học nộp bài.

Đây là component viết tay theo design system. Chúng không phải code trong repo BandUp, nhưng tên token trùng nên có thể chuyển sang shadcn và Tailwind.

Frontend hiện dùng shadcn/ui (style "new-york") trên Radix: accordion, alert, alert-dialog, avatar, badge, breadcrumb, button, calendar, card, chart, checkbox, collapsible, command, dialog, dropdown-menu, form, input, input-otp, label, popover, progress, radio-group, scroll-area, select, separator, sheet, sidebar, skeleton, slider, switch, table, tabs, textarea, toggle, toggle-group, tooltip. Toast dùng goey-toast. Phong cách mới chủ yếu là đổi token. Riêng nút cần thêm biến thể `pop` và mặc định dạng pill, đúng như component Button ở đây.
