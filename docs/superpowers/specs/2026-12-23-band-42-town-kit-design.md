# BAND-42: Bộ lắp ghép và con hẻm khối trơn

**Owner đã duyệt Q1–Q5 theo đề xuất, đi thử và chốt kích thước (2026-12-23)** · 2026-12-23 · [Kaneo BAND-42](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/jt8ypib9otgij3fb6ip1hmds) · [Thiết kế chặng 1](2026-12-22-band-40-town-stage-1-design.md) · [Nền 3D BAND-41](2026-12-22-band-41-town-engine-design.md) · [Kế hoạch triển khai](../plans/2026-12-23-band-42-town-kit.md)

## Task này làm gì

Thay mảnh sân thử ở `/alley` bằng cả con hẻm, dựng bằng khối trơn. Owner đi hết hẻm trong khoảng 30 giây, ngồi thử vài chỗ, rồi chốt dài rộng. Sau đó BAND-43 trang trí và BAND-44 dựng quán mới bắt đầu.

Làm khối trơn trước vì lúc này đổi bề rộng một đoạn hẻm chỉ là sửa một con số. Trang trí xong mới đổi thì phải kê lại từng món.

**Xong khi:** owner đi từ đầu hẻm tới sân giếng, vào ngách, ngồi ở sân quán, và nói "chốt" về dài rộng.

## Bản đồ

![Bản đồ con hẻm](2026-12-23-band-42-alley-map.svg)

| Đoạn | Dài | Rộng | Có gì |
|---|---|---|---|
| 1. Đầu hẻm tới khúc cua | 26 | 3,6 | Bánh mì Cô Ba, góc phủ bạt, sân quán Mây, hiệu sách Dog-Ear, tiệm hoa Nắng ở cuối tầm nhìn |
| 2. Khúc cua, sau lưng quán | 12 | 3,4 | Cột điện, xe đạp |
| 3. Lên sân giếng | 20 | 3,2 | Tường rêu, cửa sổ có tiếng radio, bậc thang ở cuối tầm nhìn |
| Sân giếng | 10 | 10 | Giếng, cây, ghế đá, cổng khoá và bậc thang |
| Ngách nhỏ | 11 | 2 | Dây phơi, ghế và chỗ mèo ngủ ở cuối |

Đơn vị xấp xỉ mét. Có 13 chỗ ngồi, 1 cửa (quán Mây) và 2 chỗ đứng để sẵn cho Maggie và cô Ba.

Khác sơ đồ chặng 1 một chỗ: xe đạp dời từ đoạn tường rêu về sau lưng quán, vì đoạn 2 chưa có gì để dừng lại.

## Quyết định của owner

| # | Câu hỏi | Đề xuất | Nếu chọn khác |
|---|---|---|---|
| Q1 | Quán Mây quay mặt đi đâu? | Quay về đầu hẻm, sân nằm phía trước. Từ chỗ bắt đầu đã thấy cửa và một phần mặt tiền, càng đi càng mở ra. Ngồi trong quán sau này nhìn dọc ra hẻm | Quay sang hiệu sách: đúng kiểu hai tiệm đối mặt, nhưng đứng ở đầu hẻm không thấy mặt tiền quán |
| Q2 | Nâng tầng trệt từ 2,35 (spike) lên 3? | Nâng. Ban công cao hơn camera nên đi chỗ nào trong hẻm cũng nhìn thoáng | Giữ 2,35: nhà thấp, ấm hơn một chút. Đi gần tường thì camera giật vào, từ 5,4 còn 3,7, mỗi lần qua một ban công |
| Q3 | Đầu hẻm chặn bằng gì? | Dây thừng thấp. Nhìn ra được đường lớn, không đi ra được | Bức tường hoặc cổng: kín hơn, mất cảm giác hẻm nối với bên ngoài |
| Q4 | Cửa quán ở task này làm gì? | Lại gần thì hiện "Quán Mây chưa mở cửa". Bên trong và chuyển cảnh thuộc BAND-44 | Dựng tạm một phòng trống: thử được chuyển cảnh sớm, nhưng BAND-44 sẽ bỏ đi làm lại |
| Q5 | Quán nhìn từ ngoài to cỡ nào? Bên trong đã duyệt khoảng 11 x 8 | 8 x 5,4: cân với nhà bên cạnh rộng 3 đến 4. Vào trong thấy rộng hơn nhìn từ ngoài, chuyện thường trong game | 11 x 8 cho khớp bên trong: phải dời đoạn 2 và 3, đường tới giếng dài thêm khoảng 5 m (33 giây), quán thành khối to nhất hẻm. Chọn thì chọn bây giờ, để tới BAND-44 là vẽ lại nửa bản đồ |

## Đã thử trước khi viết

Tôi dựng nháp bản đồ trong thư mục tạm rồi chạy bằng luật đi và va chạm thật của BAND-41. Chưa có code nào vào repo. **Chưa đo fps và chưa nhìn bằng mắt**, hai việc này nằm trong kế hoạch.

| Kiểm | Kết quả |
|---|---|
| Đi bộ từ đầu hẻm tới giếng | 57,8 m, 30,5 giây (spike: 9 giây) |
| Lọt ra ngoài | Không. Gỡ thử từng nhà, tường, cổng, dây: 42 trên 43 lần kiểm tra báo hở. Món còn lại là hàng rào thấp trong sân, không dùng để khép hẻm |
| Với tới chỗ ngồi, cửa, chỗ đứng | 16 trên 16 |
| Tầm nhìn | Đầu hẻm thấy quán. Sân quán không thấy giếng. Sân giếng thấy bậc thang |

**Luật camera hiện tại không hợp với hẻm hẹp.** BAND-41 chừa 1 m quanh mọi bức tường ở trên đầu người, để tránh ban công. Sân thử rộng nên không lộ ra. Trong hẻm rộng 3,2 đến 3,6 thì khoảng chừa đó gần như lấp kín lối đi:

| Nhân vật đi cách giữa hẻm | Camera lùi được, luật hiện tại | Luật mới |
|---|---|---|
| 0 | 5,4 | 5,4 |
| 0,8 | 2,2 | 5,4 |
| Sát tường | 0,6, nhân vật biến mất | 5,4 |

Số trên là khi nhìn dọc hẻm, góc nhìn mặc định, nhà trệt cao 3 (Q2). Ngửa camera cao hơn mặc định thì đi gần tường vẫn bị kéo vào còn khoảng 3,5 khi qua ban công.

## Phương án

Owner đã chọn bộ lắp ghép và bản đồ dữ liệu ở [chặng 1, mục 3](2026-12-22-band-40-town-stage-1-design.md). Còn lại là cách khai báo một món:

| | Cách | Đánh giá |
|---|---|---|
| **A** | **Mỗi món là một hàm: nhận tuỳ chọn, trả về hình, khối chắn, nền và chỗ dùng** | Chọn. Hình và khối chắn dùng chung một biến bề rộng nên không lệch nhau. TypeScript kiểm tuỳ chọn |
| B | Tự suy khối chắn từ hình đã vẽ | Không phải khai, nhưng không phân biệt được ban công (đi qua dưới được) với tường, và chậu hoa thành hộp vuông |
| C | File JSON cho mỗi món | Cần cho công cụ tự xây ở chặng 5. Bây giờ chỉ thêm một lớp đọc và kiểm |

## Thiết kế

```mermaid
flowchart TD
    K[Bộ món] --> L[Bản đồ hẻm]
    L --> P[Luật: tường, nền, chỗ dùng]
    L --> Z[Hình, gộp theo khu]
    P --> N[Đi, camera, lời nhắc E]
    Z --> S[Cảnh 3D]
```

### Một món

```ts
house({ w: 4, floors: 1 }) // => { draw, boxes, circles, floors, uses }
```

| Khai | Nghĩa |
|---|---|
| Hình | Hàm vẽ bằng bộ công cụ của BAND-41 |
| Khối chắn | Hình chữ nhật có đỉnh, hoặc hình tròn. Khối có đáy cao hơn đất (ban công, giàn hoa) chỉ chặn camera, người đi qua dưới được |
| Nền | Chỗ đi được và độ cao. **Ngoài nền là ngoài bản đồ**, kiểm tra "không lọt ra ngoài" dựa vào đây |
| Chỗ dùng | Ghế (hướng ngồi, độ cao), cửa (dẫn đi đâu), chỗ đứng (tên người) |

Món nhô ra khỏi mặt nhà được bao xa ở từng độ cao: xem [BAND-43, mục 3](2026-12-23-band-43-alley-details-design.md#đã-thử-trước-khi-viết).

Các món ở task này: nền, nhà (có kiểu tiệm và ban công), tường, rào thấp, cổng, bậc thang, cột điện, giàn hoa, dây phơi, bàn kèm ghế, ghế đá, tấm bạt, xe đạp, giếng, cây, biển tên.

### Bản đồ

Một danh sách món và vị trí, đúng dạng đã duyệt ở chặng 1:

```ts
{ piece: 'house', at: [-5.8, -19], turn: 0, seed: 1, options: { w: 8, d: 5.4, floors: 1, shop: 'cafe' } }
```

- `turn` là số lần quay 90 độ. Món có khối chữ nhật chỉ nhận số nguyên, có test giữ luật này. Món chỉ có khối tròn quay góc nào cũng được.
- Hình và khối chắn quay bằng cùng một phép tính.
- Mỗi món có bộ số ngẫu nhiên riêng theo `seed`. Thêm hay bớt một món không đổi hình món khác.
- Bề rộng mỗi đoạn là một hằng số ở đầu file. Hai dãy nhà bám theo hằng số đó. Muốn đoạn 1 dài ra thì sửa `BEND`, nhà trong dãy tự dãn theo. Số nào làm hở tường thì `alley.test.ts` báo.

### Camera

Bỏ khoảng chừa 1 m. Camera tránh đúng hình của từng khối, chừa 0,15. Mặt cắt gần của camera giảm từ 0,2 xuống 0,1 để không nhìn xuyên tường. Màn hình cực rộng (32:9) áp sát tường thì đôi lúc vẫn cắt vào mặt nhà.

Chừa ít thôi chưa đủ: thân người 0,2 trừ 0,15 chỉ còn dư 5 cm, nên đang chạm tường mà quay lệch ra 3 độ là camera sập vào còn 0,6 và nhân vật biến mất. Vì vậy camera nhìn về phía sau bằng chín tia song song rồi nhích sang phía thoáng hơn, nên khi đi sát tường nhân vật hơi lệch khỏi giữa màn hình. Mô phỏng 200 lượt đi lắc góc nhìn trong 15 độ: số lượt có cú giật trên 1 m giảm từ 47 còn 5 (đều là lúc rẽ qua góc nhà), số khung hình mất nhân vật từ 1,4% còn 0.

Quay camera vuông góc với tường trong hẻm hẹp thì nó vẫn phải lại gần, và khi quá gần thì nhìn bằng mắt nhân vật, như spike.

### Vẽ theo khu, trời và bóng đi theo người

- Bản đồ chia ô 12 x 12 m theo vị trí món, khoảng 15 ô. Mỗi ô gộp thành một cụm hình. Three.js tự bỏ qua cụm ngoài tầm nhìn, không viết thêm luật ẩn hiện.
- Bóng đổ phủ 26 m quanh người chơi (sân thử: 13 m quanh gốc bản đồ). Tâm bóng nhảy theo bước 5 m và chỉ vẽ lại khi nhảy. Bản đầu phủ 20 m: lúc chiều tà, mặt tiệm hoa cuối đoạn 1 đổi từ cam sang nâu trong một khung hình khi đi tới. Muốn mọi nền đất trong tầm nhìn đều có bóng thì cần khoảng 25,8 m lúc chiều tà và 23,7 m lúc trưa, nên chọn 26; `alley.test.ts` giữ điều này khi hẻm đổi kích thước. Đổi lại, bản đồ bóng thô đi từ 6 xuống 13 mm mỗi điểm, nhìn gần thấy mép bóng hơi răng cưa.
- Sao và mây đi theo người chơi. Hiện chúng đứng quanh gốc bản đồ, đi tới sân giếng sẽ thấy lệch. Mây dời ra xa và cao hơn mái nhà.

### Ngồi và lời nhắc

| Tình huống | Hành vi |
|---|---|
| Lại gần ghế trống | Hiện "E ngồi xuống" |
| Bấm E | Ngồi đúng hướng ghế, vẫn xoay camera được. Hiện "E đứng dậy" |
| Đang ngồi, bấm E hoặc phím đi | Đứng dậy về đúng chỗ vừa đứng, nên không bị đẩy xuyên tường |
| Bấm E khi vẫn giữ phím đi | Ngồi yên. Phím đang giữ không tính, phải thả ra rồi bấm lại mới đứng dậy |
| Đang ngồi, bấm Space | Không nhảy |
| Giữ phím E | Chỉ tính một lần |
| Lại gần cửa quán | "Quán Mây chưa mở cửa" (Q4), không có phím E |
| Chỗ đứng của Maggie và cô Ba | Không hiện gì. Chỉ giữ chỗ cho BAND-43 và 45 |

Chữ có tiếng Việt và tiếng Anh. Dòng hướng dẫn phím thêm "E ngồi".

### "Khối trơn" trông thế nào

Nhà là hộp một màu, có mái, có khối ban công và biển tên tiệm, để owner biết đang đứng ở đâu. Chưa có cửa sổ, mái hiên, chậu hoa, dây điện, vết xước. Màu lấy từ bảng màu có sẵn. Nét mực, bốn bầu trời và âm thanh giữ như BAND-41.

BAND-43 cần nhớ: mái hiên và biển thấp hơn 3 m nhô ra bao nhiêu thì camera mất bấy nhiêu.

## Nghiệm thu

| Yêu cầu trên Kaneo | Bằng chứng |
|---|---|
| Owner đi hết hẻm, chốt dài rộng | Owner đi thử, nói chỗ nào hẹp hay dài, tôi sửa số rồi đi lại. Test giữ thời gian đi trong 28 đến 33 giây |
| Tới được mọi ghế, cửa, chỗ đứng | Test loang từ điểm bắt đầu trên bản đồ thật, bằng luật va chạm thật |
| Không lọt ra ngoài | Cùng phép loang: mọi chỗ tới được đều có nền dưới chân. Test thứ hai gỡ từng bức tường và đòi phải thấy hở |
| Khối chắn quay đúng | Test so khối chắn với hình vẽ ra, cả bốn hướng |
| Thêm một món không đổi hình món khác | Test dựng hai lần, so từng điểm |
| Đo fps ở đầu hẻm, ngã ba, sân giếng | Bản build thật, cửa sổ tối đa, buổi trưa và chiều tà. Mục tiêu từ 50 fps |
| Không hỏng thứ BAND-41 đã đạt | Đo lại ra vào 18 lần. `lint`, `check-types`, `test`, `build`, `test:smoke` |

**Cần owner tự thử:** cảm giác hẹp hay rộng với chuột khoá thật.

## Kết quả

Ngày 2026-12-23 owner đi hết hẻm và chốt kích thước như bảng ở trên, không đổi số nào. Owner thấy chi tiết còn sơ sài: đó là việc của BAND-43.

![Đầu hẻm, ngã ba, sân giếng lúc trưa](2026-12-23-band-42-alley.jpg)

Đo cùng ngày trên máy owner, bản build thật, cửa sổ 1918x1012 (vẽ ở 2397x1265), nhìn theo hướng đi tới, ba lượt xen kẽ trưa và chiều tà:

| Chỗ đứng | GPU mỗi khung lúc trưa | Lúc chiều tà | fps (trần 60) |
|---|---|---|---|
| Đầu hẻm | 5,1 / 5,1 / 6,2 ms | 5,3 / 4,2 / 5,2 ms | 60 |
| Ngã ba | 5,1 / 4,3 / 4,0 ms | 5,5 / 4,1 / 4,1 ms | 60 |
| Sân giếng | 5,2 / 5,2 / 5,2 ms | 5,2 / 5,2 / 5,2 ms | 60 |

- **Đang chạy dọc đoạn 1 lúc chiều tà:** 4,0–4,2 ms khi đi vào, 5,2–5,5 ms khi đi ra, 60 fps. Đi tới đi lui sáu lượt không nặng dần.
- **Khi máy bận** (một bản build khác chiếm 6 nhân CPU): lên 6,9–9,2 ms, 56–59 fps.
- **Ra vào 18 lần:** bộ lắng nghe 157 trước và 157 sau, 18 âm thanh đều `closed`, 18 bộ vẽ đều `lost`.
- **Mặt đất lem mực khi hạ camera sát đất:** owner thấy khi xem lần hai, có từ BAND-41. Bộ vẽ nét so độ sâu ở hai điểm không cách đều điểm giữa, nên đất phẳng trong 28 hàng điểm ảnh sát chân trời bị coi là có mép. Đã sửa. Shader không có test tự động, chỉ so ảnh trước và sau. Trang chủ (BAND-46) dùng chung bộ vẽ nét, đã xem lại và không thấy khác.
- **Sau khi sửa camera và nét mực, gộp với main:** bản build thật vẫn 60 fps ở đầu hẻm, sau ngã ba và sân giếng (cửa sổ 1437x793, buổi trưa). Không đo lại thời gian GPU.
- **Chưa kiểm được:** máy yếu, Firefox, Safari.

## Không làm ở đây

Trang trí (43). Trong quán, chuyển cảnh, bốn chỗ đứng sau quầy (44). Maggie, mèo, radio, ô lò cò kêu, tự giảm độ phân giải (43 và 45). Công cụ sửa bản đồ và đọc bản đồ từ server (chặng 5).

## Rủi ro và giới hạn

- Kéo dài một đoạn hẻm thì vùng bóng phải rộng theo và bóng thô thêm. Đoạn 1 dài thêm nửa mét đã cần phủ hơn 28 m.
- Hẻm khối trơn nhẹ hơn hẻm đã trang trí, nên fps đo ở đây là mức tốt nhất, BAND-43 chỉ làm nặng thêm. BAND-41 đo cả hẻm của spike ở 7,1 ms mỗi khung, trần là 16,7 ms.
- Merge xong, `/alley` trên VPS sẽ hiện hẻm chưa trang trí. Trang vẫn không có link và chặn công cụ tìm kiếm, như owner đã duyệt ở BAND-41.
