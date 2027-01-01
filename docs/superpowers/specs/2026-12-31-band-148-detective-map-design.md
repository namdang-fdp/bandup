# BAND-148: Map 5, Thành Phố Thám Tử, bản chơi trọn vẹn

> Cách chơi ở trang này được thay bằng [khu phố đi lại được](2026-12-31-band-148-nam-mission-design.md) sau khi owner chơi thử.

Trạng thái: owner đã duyệt truyện, 14 màn, ảnh và cách làm ngày 31/12/2026, và yêu cầu làm luôn. Thuộc epic lộ trình (BAND-138).

## Mục đích

Owner chơi trọn một map trên máy thật để biết luật chơi có cuốn không, trước khi viết 7 map còn lại. Vì vậy ưu tiên cảm giác chơi. Chưa nối vào tài khoản, điểm hay quota.

Người chơi: học xong lớp 12, khoảng B1. Map dạy câu tường thuật, câu hỏi, mệnh đề quan hệ, must have, và từ về liên lạc, rắc rối.

## Nguồn

- **Lời thoại, câu hỏi, đáp án:** [kịch bản 14 màn](2026-12-31-band-148-detective-map-levels.md). Là nguồn duy nhất cho nội dung. Thấy sai tiếng Anh hay sai logic thì ghi vào PR, không tự đổi truyện.
- **Ảnh:** 20 ảnh PNG của owner, ở máy owner. Danh sách ở cuối trang.
- **Bu:** `characters/bu/sdk` của repo `namdang-fdp/bandup-studio`. Owner cho phép chép vào repo này. Chép nguyên các file cần dùng, ghi commit gốc, không sửa bên trong. Hình Bu ở các trang khác giữ nguyên.

## Các cách đã cân nhắc

| Cách | Vì sao chọn hoặc bỏ |
|---|---|
| **Three.js 2.5D và React đè lên (chọn)** | Three.js có sẵn trong web, hợp với ảnh vẽ, chữ và ô nhập vẫn là HTML |
| Godot | Tải nặng, nhập chữ và mic khó, phải nối riêng với dữ liệu học |
| PixiJS, Phaser | Thêm thư viện cho việc Three.js làm được |

## Đảo

- Ảnh đảo đứng giữa trời. Tách trời ra khỏi đảo, thêm lớp sương và mây trước sau. Camera di chuyển thì các lớp trôi lệch nhau.
- Lần đầu vào: camera bay từ xa tới đảo rồi dừng ở Bu. Bấm để bỏ qua.
- 14 nút trên đường. Đã qua thì xanh có dấu ✓, đang tới thì hồng và phập phồng, chưa tới thì kem. Màn 13 là ★. Boss là đầu lâu trên nền đỏ. Toạ độ khởi điểm, theo khung 1600 × 900:
  `(190,665) (300,620) (385,568) (500,552) (620,580) (735,630) (865,652) (1000,655) (1130,625) (1120,560) (1000,515) (1120,474) (1270,455) (1405,425)`
- Bốn nhánh phụ `(205,548) (620,700) (1335,652) (1272,543)`: chỉ hiện khi người chơi sai nhiều ở kỹ năng tương ứng. Ở bản này, sai từ 3 câu trong một màn thì hiện nhánh hợp với màn đó. Nội dung nhánh lấy lại từ các câu đã sai.
- Qua một màn, Bu đi bộ sang nút kế và một ngôi nhà sáng đèn. Mắt cáo chớp, đèn lồng lung linh.
- Kéo ngang và chụm hai ngón để xem đảo. Bàn phím: mũi tên để chọn nút, Enter để vào.
- Mọi nút cũng là nút HTML có tên đọc được, không chỉ là hình trong canvas.

Trong bản này mọi màn đều mở được để owner nhảy tới thử. Có nút chơi lại từ đầu và chọn thủ phạm, chỉ hiện khi chạy ở máy lập trình.

## Bên trong một màn

1. Cảnh và nhân vật hiện ra. Bu và nhân vật nói 2 đến 4 câu, chữ chạy trong bong bóng, chạm để qua. Chạm vào câu thì hiện nghĩa tiếng Việt.
2. Chơi, theo kiểu ghi trong kịch bản. Chạm vào đồ vật hay nhân vật thì Bu đi tới đó.
3. Manh mối bay vào bảng điều tra. Mở bảng được từ mọi màn và từ đảo.
4. Câu móc, rồi về đảo.

Màn có ngữ pháp mới mở bằng 3 câu thử. Đúng cả ba thì bỏ qua phần giải thích. Kịch bản chưa viết 3 câu thử này: lấy theo mẫu của các câu trong màn, tên và chuyện khác đi.

Mỗi hành động có phản hồi nhìn thấy và nghe thấy: đúng thì vật thể phản ứng, sai thì lắc nhẹ, Bu đổi nét mặt. Sai thì làm lại đúng câu đó. Không có tim, không trừ điểm, trừ lá chắn ở boss.

**Mười kiểu chơi** viết thành mười phần dùng lại được, nhận nội dung từ dữ liệu: Tin nhắn, Soi giấy tờ, Hỏi cung, Nhận mặt, Dò đài, Sổ tay, Phân loại, Viết thư, Bảng điều tra, Phiên xử. Không viết engine tổng quát hơn mức map này cần.

## Thủ phạm

Bốc ngẫu nhiên một trong ba khi bắt đầu map và giữ tới hết. Chơi lại thì bốc trong hai người còn lại. Chỉ màn 10, 11, 14 và đoạn kết đổi theo.

## Nói

- Chọn giữa vài câu biết trước bằng [TinyASR](https://github.com/dkaraush/tinyasr) chạy trong trình duyệt, model `en-ru-uk`, giấy phép Apache 2.0. Chỉ tải model khi người chơi bấm mic lần đầu, có hiện tiến độ. Âm thanh không rời máy và không được lưu.
- So câu nghe được với các câu cho sẵn, lấy câu gần nhất nếu đủ gần. Không chấm phát âm, không nói "bạn phát âm sai".
- Luôn có nút chọn câu thay cho nói. Hai lần không khớp, không có mic hay từ chối quyền thì tự chuyển sang chọn câu.
- File model không vào Git. Ghi trong PR model nên để ở đâu khi lên web.

Màn 13 ở bản này chỉ có bản lời thoại sẵn, không gọi AI.

## Âm thanh

- Giọng nhân vật tạo sẵn thành file bằng Amazon Polly, dùng lại `PollyReader` của `ai-service`. Mỗi nhân vật một giọng, nói rõ vừa sức B1. Tổng cộng tối đa 10.000 ký tự, kể cả tạo lại. Script tạo nằm trong repo để dùng cho map sau.
- Lời của màn 5 và 12 chỉ hiện chữ sau khi trả lời xong.
- Tiếng mưa, tiếng radio và tiếng động nhỏ tạo bằng Web Audio, không lấy file ngoài. Có nút tắt tiếng, nhớ lựa chọn.

## Kỹ thuật

- Code ở `frontend/src/features/journey`. Nội dung map là dữ liệu có kiểu, tách khỏi phần vẽ. Chữ của giao diện vào `messages` (vi, en); lời truyện nằm trong dữ liệu map.
- Đường dẫn `/journey/detective-town`. Khi chạy `next dev` thì mở được không cần đăng nhập hay backend. Trên production chỉ admin vào được, không có liên kết ở menu.
- Tiến độ lưu trong `localStorage`, có số phiên bản.
- Ảnh đổi sang WebP, có bản nhỏ cho điện thoại. Tách nền xanh bằng script, sạch viền xanh. Mỗi dáng nhân vật và mỗi đồ vật thành một ảnh riêng. Chỉ tải ảnh của màn sắp chơi.
- Dùng một canvas. Không vẽ khi tab ẩn. Giải phóng texture khi rời màn.
- Chạy mượt ở 390 px và trên điện thoại tầm trung là yêu cầu, không phải việc làm sau. Không có WebGL thì hiện ảnh tĩnh và vẫn chơi được mọi câu.
- `prefers-reduced-motion`: bỏ bay camera, rung và nhấp nháy.
- Điện thoại dọc: cảnh ở trên, phần chơi ở dưới, bàn phím ảo không che ô gõ.

## Chỗ ảnh khác kịch bản

- Tiệm giao hàng có ba lô xanh; ba lô của Nam màu vàng. Đổi màu ba lô trong cảnh hoặc che đi.
- Ảnh đồ vật có đôi dép và không có ba lô. Cắt hình ba lô từ ảnh của Nam cho camera màn 10.
- Nhà hát ở khung mở đầu 4 không có hình đầu cáo. Để nguyên.

## Kiểm thử

- Dữ liệu: mọi câu có đáp án; ba thủ phạm đều phá án được; người bị vu luôn vô tội; mọi manh mối dùng ở boss đã hiện trước đó.
- Chấm chữ: hoa thường, dấu nháy, dạng rút gọn (*hadn't*, *had not*), các đáp án được nhận thêm.
- Chọn câu từ lời nói: câu đúng, câu gần giống, im lặng, không khớp.
- Thủ phạm: giữ khi tải lại trang, đổi khi chơi lại.
- Trong trình duyệt: chơi hết map với cả ba thủ phạm, thua boss rồi luyện lại, 390 px và 1280 px, chỉ dùng bàn phím, từ chối mic, không WebGL, giảm chuyển động.
- Đo khung hình và dung lượng tải lần đầu, ghi vào PR.

## Không làm

Lưu tiến độ trên máy chủ, chọn màn theo từng người, XP, bài chấm AI, các map khác, Nhà ga, bài đầu vào. Làm sau khi owner chơi và góp ý.

## Ảnh

`thanh-pho-tham-tu-03` (đảo) · `cao-bay`, `giao-hang`, `hang-xom`, `bao-ve` (ba dáng mỗi ảnh, nền xanh) · `do-vat` (tám đồ vật, nền xanh) · `mo-dau-1` tới `mo-dau-4` · `canh-tiem-giao-hang`, `canh-nha-co-hoa`, `canh-chot-bao-ve`, `canh-bang-dieu-tra`, `canh-cuoc-goi`, `canh-san-khau` · `ket-nam`, `ket-co-hoa`, `ket-chu-tu`, `ket-tiec`
