# BAND-41: Nền 3D cho con hẻm trong Next

**Owner đã duyệt Q1–Q4 theo đề xuất** · 2026-12-22 · [Kaneo BAND-41](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/vltz56piycnexixflusu2b6q) · [Thiết kế chặng 1](2026-12-22-band-40-town-stage-1-design.md) · [Kế hoạch triển khai](../plans/2026-12-22-band-41-town-engine.md)

## Task này làm gì

Đưa chất hình và cảm giác đi của spike vào BandUp thật, chưa có con hẻm. Xong task, owner mở `/alley` và thấy một mảnh sân thử: đi, chạy, nhảy, xoay camera, đổi bốn bầu trời, nghe bước chân. Nét giống spike.

Phần nền này để BAND-42 đặt con hẻm lên mà không phải sửa lại, nên có ba yêu cầu mà spike chưa đạt:

1. Hẻm to gấp ba vẫn đủ mã nét.
2. Rời trang là dọn sạch, vào lại như mới.
3. Còn dư sức máy cho phần hẻm sẽ thêm vào.

## Quyết định của owner

| # | Câu hỏi | Đề xuất | Nếu chọn khác |
|---|---|---|---|
| Q1 | Tắt khử răng cưa 4x ở lớp màu? Nét mực không đổi. Các vạch mảnh không viền (rãnh cửa cuốn, vết trên đường) hơi gợn hơn khi nhìn sát, xem [ảnh](2026-12-22-band-41-antialias.png) | Tắt. Nhẹ đi khoảng 10 ms mỗi khung hình trên máy owner | Giữ như spike: hình mịn hơn một chút, nhưng spike đã chạm trần nên hẻm to gấp ba khó đạt 50 fps |
| Q2 | Giữ bốn nút đổi bầu trời trên màn hình? | Giữ suốt chặng 1 để bạn xem đủ bốn buổi. Mặc định vẫn theo giờ thật. Quyết lại trước khi mở link cho người khác | Chỉ theo giờ thật, muốn xem buổi khác phải đổi giờ máy |
| Q3 | BAND-41 có âm thanh gì? Thiết kế xếp âm thanh ở BAND-45, nhưng nghiệm thu của task này đòi không sót âm thanh | Gió, chim, dế, bước chân và nút tắt tiếng, viết lại từ spike. Tiếng trong quán, chuông cửa, radio, mèo để sau | Bỏ hết âm thanh: phải dời tiêu chí "không sót âm thanh" sang BAND-45 |
| Q4 | Merge xong thì `/alley` sẽ lên VPS ở lần phát hành kế tiếp (BAND-31). Có được không? | Được. Trang không có link, chặn công cụ tìm kiếm, không có dữ liệu cá nhân | Thêm một biến môi trường để tắt route trên VPS |

## Đã thử trước khi viết

Thử trên bản sao trong thư mục tạm, không có code nào vào repo. Máy owner (Intel Arrow Lake tích hợp), cửa sổ 1918x1012, buổi trưa. Đây là spike sửa thử, chưa phải nền mới: số liệu dùng để chọn cách làm, Task 6 của kế hoạch đo lại trên bản thật.

**Thời gian GPU mỗi khung, đổi xen kẽ các phương án trong cùng một trang, 6 lượt:**

| Phương án | Lớp màu | Lớp mã nét | Vẽ nét | fps (trần 60) |
|---|---|---|---|---|
| Spike | 12,6 ms | 2,0 ms | 1,8 ms | 47–60 |
| Mã nét tách đôi (chọn) | 12,6 ms | 1,9 ms | 1,7 ms | 49–60 |
| Mã nét số 32-bit | 12,9 ms | 6,5 ms | 2,5 ms | 41–52 |
| Spike, tắt khử răng cưa | 2,8 ms | 1,8 ms | 1,7 ms | 60 |

- **Spike đã dùng hết ngân sách.** 60 fps cho phép 16,7 ms mỗi khung, spike dùng khoảng 16,3. Phần lớn là khử răng cưa, không phải nét mực.
- **Mã nét tách đôi cho hình như cũ:** 0,008% điểm ảnh khác spike, kể cả khi số lên 100.000. Cách cũ ở mức 20.000 thì lệch 4% và mất viền thật.
- **React Three Fiber 9.8.2, Three.js 0.188, Next 16.5.3 và React 19.3.1 chạy được cùng nhau,** kể cả chế độ dev mount hai lần.
- **Trang chủ không nặng thêm:** JavaScript 244.171 byte trước, 244.178 sau. Gói 3D khoảng 268 KB sau nén, chỉ tải ở `/alley`.
- **Ra vào 18 lần trên bản build:** bộ lắng nghe phím về đúng số ban đầu, bộ vẽ được giải phóng. **Âm thanh vẫn chạy trên trang chủ**, phải sửa.
- **Chữ biển hiệu rơi về font có chân** vì Next đặt tên font khác. Phải sửa.

## Phương án

| | Cách | Đánh giá |
|---|---|---|
| **A** | **Viết lại bằng TypeScript, tách luật (đi, va chạm, trời, âm thanh) khỏi phần hiển thị** | Chọn. Luật có test, BAND-42 gắn vào được |
| B | Chép spike sang, sửa cho qua kiểm tra | Nhanh hơn, nhưng trạng thái nằm rải ở cấp file nên rời trang không dọn được, và không test được cách đi |
| C | Dùng thêm thư viện có sẵn (drei, rapier) cho camera và va chạm | Thêm hai thư viện, phải chỉnh lại cảm giác đi mà owner đã duyệt |

## Thiết kế

```mermaid
flowchart TD
    P[Trang /alley] --> G{Máy đủ điều kiện?}
    G -->|không| M[Lời báo]
    G -->|có| L[Tải gói 3D và font]
    L --> S[Cảnh 3D và nút bấm]
    S -->|rời trang| D[Dọn sạch]
```

### Trước khi vào cảnh

Kiểm điều kiện trước khi tải gói 3D, nên điện thoại không phải tải thừa.

| Tình huống | Hiện gì |
|---|---|
| Không có chuột (điện thoại, máy tính bảng) | Lời báo cần máy tính có chuột và bàn phím. Cắm chuột vào thì tự chuyển sang cảnh |
| Có chuột, thiếu WebGL 2 hoặc bộ đệm màu số thực | Lời báo trình duyệt không vẽ được 3D và cách thử lại |
| Đủ | Câu chờ, rồi vào cảnh |

Trình duyệt không cho biết có bàn phím hay không, nên chỉ kiểm chuột.

### Nét mực

Giữ nguyên cách vẽ và độ đậm của spike. Mỗi mảng hình có một số riêng, hai số cạnh nhau khác nhau thì có viền. Spike cất số này trong một kênh chỉ chính xác tới 2.048. Bản mới nén hướng bề mặt từ ba kênh còn hai, dùng kênh dư để tách số thành hai nửa. Trần tăng lên hơn 4 triệu, nên không cần thuật toán né trùng.

Hình dựng từ **hạt giống riêng của từng lần dựng**. Spike dùng một dãy số ngẫu nhiên chung, nên vào lại trang là vết xước trên đường đổi chỗ.

### Bầu trời

Bốn buổi, màu và ánh sáng như spike: sáng từ 5 giờ, trưa từ 10, chiều tà từ 16, tối từ 19. Đang mở trang mà sang buổi mới thì trời tự đổi, trừ khi người chơi đã bấm chọn. Có mây trôi và sao. Máy đặt chế độ giảm chuyển động thì mây đứng yên.

### Đi và nhìn

Giữ nguyên số của spike: đi 1,9, chạy 3,6 đơn vị mỗi giây, lực nhảy 3,1, độ nhạy chuột, camera theo sau và tránh tường. Kéo chuột để xoay vẫn dùng được khi trình duyệt không cho khoá chuột.

| Tình huống | Hành vi |
|---|---|
| Đang bật bộ gõ tiếng Việt | Vẫn đi bình thường, vì đọc vị trí phím chứ không đọc chữ |
| Giữ W rồi Alt-Tab | Dừng lại, không tự đi tiếp khi quay về |
| Ctrl, Alt hoặc Cmd kèm phím | Bỏ qua, để phím tắt của trình duyệt hoạt động |
| Đang chọn một nút bằng Tab rồi bấm Space | Bấm nút, nhân vật không nhảy |
| Tab ẩn lâu rồi quay lại | Nhân vật ở chỗ cũ, không vọt đi |

### Dọn khi rời trang

Mọi thứ có trạng thái (âm thanh, phím, bộ vẽ, vật liệu) thuộc về lần mở trang đó. Rời trang thì đóng âm thanh và mọi hẹn giờ, thả chuột, gỡ bộ lắng nghe, giải phóng bộ vẽ. Tab bị ẩn thì tạm dừng âm thanh.

### Màn hình

Kiểu nút của spike, font Baloo 2. Góc trái trên có link "Về trang chủ", góc phải là bốn nút bầu trời và nút tiếng. Chữ có tiếng Việt và tiếng Anh. Tên "Hẻm Bậc Thang" giữ nguyên ở cả hai.

### Mảnh sân thử

```text
   ┌──────── tường cao 3, biển "Ngõ Bậc Thang", ô cửa sáng đèn ────────┐
   │  vỉa hè cao hơn đường (thử bước lên, tiếng bước chân khác)        │
   │──────────────────────────────────────────────────────────────────│
   │  cây       hai thùng gỗ                     tường thấp cao 1      │
   │                        ◄ bắt đầu                                  │
   └──────────────────────────────────────────────────────────────────┘
```

Chỉ để thử: viền giữa hai món, bóng đổ, đèn ban đêm, chữ có dấu, camera né tường. BAND-42 thay sân này bằng bản đồ hẻm.

## Lấy gì từ spike

| File spike | BAND-41 | Để sau |
|---|---|---|
| `ink`, `batch`, `materials`, `palette` | Toàn bộ | |
| `sky` | Màu, ánh sáng, sao, mây | Vệt đèn trên đất: 43 |
| `player` | Đi, chạy, nhảy, camera | Ngồi, cửa, lời nhắc E: 42. Lò cò: 43. Mèo: 45 |
| `walk` | Luật va chạm và camera | Danh sách khối chắn gõ tay, 42 tự suy ra |
| `body` | Nhân vật của bạn | Maggie: 45 |
| `sound` | Theo Q3 | Trong quán: 44. Còn lại: 45 |
| `town` | Khung dựng hình, biển chữ | Nhà, tiệm: 42 và 43 |
| `cafe`, `site`, `neighbour` | | 44, 43, 45 |
| `maggie`, `talk` | | Chặng 2 |

**Cũng không làm ở đây:** bóng đổ đi theo người chơi (42), tự giảm độ phân giải (45), khôi phục cảnh khi trình duyệt mất GPU giữa chừng (45, hiện phải tải lại trang).

## Nghiệm thu

| Yêu cầu trên Kaneo | Bằng chứng |
|---|---|
| Đi được trên sân, nét giống spike | Owner đi thử. Ảnh cùng góc, cùng buổi của spike và nền mới |
| Đo fps so với spike trong cùng điều kiện | Sân trống nhẹ hơn hẻm spike nên so thẳng là không công bằng. Tạm nạp hẻm của spike vào nền mới (không commit), đo xen kẽ với spike: cùng máy, cửa sổ, góc nhìn, buổi. Đạt khi thời gian GPU không cao hơn spike. Đo thêm sân thử, từ 50 fps |
| Rời trang rồi vào lại không sót gì | Công cụ đo đếm trước và sau 18 lần ra vào: số bộ lắng nghe bằng nhau, âm thanh `closed`, bộ vẽ `lost`, chuột không khoá |
| Trang chủ không nặng thêm | So JavaScript trước và sau. Smoke test chặn Three.js lọt vào `/` |
| Báo khi thiếu WebGL 2 hoặc chuột | Unit test từng dòng trong bảng, thử giả lập điện thoại |
| Chữ vi và en | Test hai file cùng khoá, xem cả hai ngôn ngữ |
| Kiểm tra xanh | `lint`, `check-types`, `test`, `build`, `test:smoke` và build image trong CI |

**Cần owner tự thử:** khoá chuột thật và nghe bằng tai. Trình duyệt điều khiển tự động không làm được hai việc này.

## Kết quả

Đo ngày 2026-12-22 trên máy owner, bản build thật, cửa sổ 1918x1012 (vẽ ở 2397x1265).

**Cùng con hẻm của spike, buổi trưa, đo xen kẽ ba lần** ([ảnh so sánh](2026-12-22-band-41-compare.jpg), trên là spike, dưới là nền mới):

| | GPU mỗi khung (trung vị) | fps (trần 60) |
|---|---|---|
| Spike | 16,6 / 17,2 / 17,6 ms | 53 / 50 / 46 |
| Nền mới | 7,1 / 7,0 / 7,1 ms | 60 / 60 / 60 |
| Nền mới, bật lại khử răng cưa 4x (đo riêng, ngay sau đó) | 16,7 / 16,4 / 16,4 ms | 51 / 54 / 54 |

Phần nhẹ đi đến từ việc tắt khử răng cưa (Q1), không phải từ việc viết lại. Đổi Q1 thì nền mới nặng ngang spike.

Hẻm nạp tạm để đo, không commit. Hai bên đều bỏ quán, Maggie, quạt, cánh hoa và vệt đèn.

- **Sân thử:** 59–60 fps ở cả bốn buổi, GPU 5,3–5,8 ms.
- **Ra vào 18 lần:** bộ lắng nghe 156 trước và 156 sau, 18 âm thanh đều `closed`, 18 bộ vẽ đều `lost`.
- **Trang chủ:** JavaScript 244.171 byte trước, 244.589 sau (nén). 418 byte này do Next chia lại các gói dùng chung khi có thêm một trang, không có code 3D. HTML thêm 430 byte vì chữ mới.
- **Giả lập điện thoại:** hiện lời báo, không tải gói 3D.
- **Giảm chuyển động:** mây đứng yên hẳn sau 8 giây, bình thường thì trôi.
- **Chưa kiểm được:** khoá chuột thật, thả chuột khi rời trang, và nghe bằng tai. Trình duyệt tự động từ chối khoá chuột, ở spike cũng vậy.

## Rủi ro và giới hạn

- fps trên máy owner dao động theo việc máy đang bận, nên báo cáo dùng thời gian GPU đo xen kẽ, fps chỉ để tham khảo.
- Chữ mới trong `messages/` được gửi kèm mọi trang, trang chủ thêm vài trăm byte HTML. Đây là cách BAND-18 đã chọn cho cả app.
- BAND-36 cũng sửa `messages/`, `smoke.ts` và `package.json`. Task merge sau sẽ phải gộp tay.
- Chưa thử máy yếu, Firefox và Safari.
