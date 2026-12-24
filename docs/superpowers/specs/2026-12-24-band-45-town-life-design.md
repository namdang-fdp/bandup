# BAND-45: Maggie, mèo, âm thanh và máy yếu

**Owner đã duyệt Q1–Q4 theo đề xuất (2026-12-24)** · 2026-12-24 · [Kaneo BAND-45](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/m46fbkg9ttixgan2qz238o00) · [Thiết kế chặng 1](2026-12-22-band-40-town-stage-1-design.md) · [Quán Mây BAND-44](2026-12-23-band-44-may-cafe-design.md) · [Kế hoạch triển khai](../plans/2026-12-24-band-45-town-life.md)

## Task này làm gì

Con hẻm đã đẹp nhưng chưa có ai và nghe chỗ nào cũng giống nhau. Task này cho hẻm sống: Maggie nhìn theo và vẫy tay, con mèo ngủ mỗi buổi một chỗ, mỗi buổi và mỗi chỗ có tiếng riêng. Máy yếu thì tự vẽ nhẹ đi. Đây là task cuối của chặng 1.

**Xong khi:** owner đi trọn một vòng từ đầu hẻm tới sân giếng, rẽ vào quán, nghe bằng tai thật, và muốn khoe.

![Bản nháp: Maggie và bốn chỗ ngủ của mèo](2026-12-24-band-45-preview.jpg)

Bản nháp dựng ngoài repo để duyệt **hướng hình**, chưa phải thành phẩm. Từ trên xuống, trái sang phải:

1. Đi dọc hẻm, Maggie vẫy (trưa). Vừa ra khỏi cửa quán (chiều tà).
2. Mèo trên yên xe máy, thấy ngay khi mở trang (sáng). Trong thùng sách cạnh Maggie (trưa).
3. Trên tấm bạt "mai mở nha" (chiều tà). Trong giỏ cuối ngách (tối).

## Quyết định của owner

| # | Câu hỏi | Đề xuất | Nếu chọn khác |
|---|---|---|---|
| Q1 | Maggie đứng ở đâu? BAND-42 chừa chỗ dưới mái hiên | **Ra khỏi mái, sát mép đường**, lấn vào lòng hẻm khoảng 0,45 m. Đi từ đầu hẻm vào là thấy cả mặt lẫn tay vẫy | Đứng dưới mái: gọn hơn, nhưng đi dọc hẻm thì mái che mất tóc và tay vẫy |
| Q2 | Radio trong cửa sổ phát nhạc gì? Cả hai đều tự soạn nên không dính bản quyền. [Nghe thử](2026-12-24-band-45-nghe-thu.html) | **Đàn bầu**, ngẫu hứng nên không lặp lại. Tôi không nghe được, chỉ chọn theo cách hoạt động | Bolero: có hoà âm và nhịp rõ hơn, nhưng lặp lại sau mỗi 10 giây |
| Q3 | Bốn chỗ ngủ của mèo | Như ảnh: yên xe máy, thùng sách, tấm bạt, giỏ mèo | Đổi chỗ nào cũng được, miễn nằm trên một món đã chắn đường sẵn |
| Q4 | Thử "máy yếu" trên máy nào? Ở đây chỉ có máy của owner | **Owner mở thử trên một máy yếu hơn nếu có** (laptop cũ, máy văn phòng). Tôi giả lập trước bằng cách bắt máy này vẽ gấp nhiều lần | Không có máy: chỉ giả lập, PR ghi rõ là chưa thử máy yếu thật |

## Đã thử trước khi viết

**1. Vừa đủ chỗ dưới trần 150.000 tam giác.** Dựng Maggie y như người chơi thì riêng cái đầu đã gần 4.800, vì mắt và má cũng là khối tròn 520 mặt. Bản ít mặt nhìn không khác:

| | Tam giác |
|---|---|
| Hẻm hiện tại | 145.056 |
| Maggie, bản ít mặt | 3.686 |
| Mèo | 1.008 |
| **Tổng** | **149.750** |

Người chơi (6.690) chưa bao giờ tính vào trần này. Hình người chơi dùng chung với trang chủ nên giữ nguyên.

**2. Luật đi không đổi.** Cho Maggie chắn đường thật rồi chạy toàn bộ test của hẻm: 268 trên 269 xanh. Test còn lại đòi đứng được đúng vào chỗ của Maggie, nên phải sửa.

**3. Độ phân giải là thứ đáng giảm.** Bắt GPU vẽ 8 lần mỗi khung rồi chia ra, bốn lượt, buổi trưa, cửa sổ 1918x1012:

| Độ phân giải | Đầu hẻm, ms mỗi khung | Ngã ba, ms mỗi khung | Hình |
|---|---|---|---|
| 125% (đang dùng) | 7,9–8,5 | 8,3–9,0 | Chuẩn |
| 100% | 5,8–6,5 | 5,8–6,5 | Gần như không khác |
| **75%** | **4,0–4,4** | **3,9–4,9** | Nét hơi răng cưa, vẫn đẹp |
| 50% | 2,8–3,5 | 2,6–2,8 | Nhoè, mất nét mực |

![Cùng một góc ở 125%, 100%, 75% và 50%](2026-12-24-band-45-resolution.jpg)

Xuống 75% thì GPU nhẹ đi một nửa. Dừng ở đó, vì 50% phá nét mực owner đã duyệt. Lúc đổi mức, khung chậm nhất khoảng 20 ms, bằng lúc bình thường, nên không khựng.

**4. Thư viện 3D tự trả độ phân giải về như cũ** mỗi khi lời nhắc "E" hiện hoặc tắt, nếu chỉ chỉnh từ bên trong. Phải để mức vẽ trong trạng thái của trang.

**5. Luật tự hạ mức chạy đúng trên các máy giả:** máy mạnh, máy yếu, máy yếu một lúc rồi khoẻ lại, máy bị khoá 30 fps, máy khựng từng khung.

**6. Phép kiểm "đang nhìn thấy mèo" phải viết riêng.** Mượn luật tường của camera thì sót 4–43% góc thật sự thấy mèo, vì mái hiên và ban công chắn camera rộng hơn hình vẽ. Luật mới không sót góc nào trong tầm 15 m, so với hình vẽ thật ở khoảng 330 chỗ đứng, 12 hướng, 3 độ cao, ở mức zoom mặc định. Lượt review cuối kéo camera ra xa hơn thì thấy vẫn sót, xem phần Kết quả.

**7. Chưa thử:** nghe bằng tai, máy yếu thật, Firefox, Safari.

## Phương án

| Phần | Chọn | Đã loại |
|---|---|---|
| Nhân vật | Dựng bằng code từ thân người chơi, thêm tóc xoăn, kính, váy, sách như Maggie của spike | Blender: đã loại ở chặng 1, xét lại ở chặng 2 khi cần nét mặt |
| Âm thanh | Tổng hợp bằng code như hiện nay, mỗi tiếng khoảng 10 dòng | File thu âm: nghe thật hơn, nhưng phải tìm bản có giấy phép và tải thêm vài MB. Nếu owner nghe thấy giả quá thì đổi riêng tiếng đó |
| Máy yếu | Tự đo và tự hạ độ phân giải | Thêm thư viện `drei` chỉ để lấy một bộ đo. Bỏ bóng đổ: đổi cả hình, trong khi bóng vốn chỉ vẽ lại khi đi sang vùng mới |

## Thiết kế

### Maggie

| Tình huống | Hành vi |
|---|---|
| Bạn lại gần dưới 6 m | Quay người và đầu nhìn theo, vẫy tay một lần trong 2 giây |
| Vẫn ở gần | Tiếp tục nhìn theo, không vẫy lại |
| Đi xa quá 8 m rồi quay lại | Vẫy lần nữa |
| Từ quán bước ra | Cách cửa 5 m, đúng hướng mặt bạn, nên Maggie vẫy ngay |
| Bạn đang trong quán | Coi như đi xa, Maggie đứng yên |
| Đi vào người Maggie | Bị chặn như mọi đồ vật |
| Bấm E | Không có gì. Không hiện "sắp nói chuyện được" |

Maggie có mặt cả bốn buổi. Nếu tối Maggie về nhà thì người học buổi tối không bao giờ gặp.

### Con mèo

- Ngủ, thở nhè nhẹ. Lại gần dưới 1,7 m thì ngẩng đầu, mở mắt nhìn bạn, kêu một tiếng rồi gừ. Đi ra thì ngủ lại. Kêu cách nhau ít nhất 8 giây, như spike.
- **Không bao giờ biến mất trước mắt bạn.** Đổi buổi mà bạn đang nhìn thấy mèo hoặc chỗ ngủ mới thì mèo ở yên, chờ bạn nhìn đi chỗ khác mới dời. Ngoài trời, xa quá 15 m thì coi như không thấy, vì mèo chỉ còn cao khoảng 35 điểm ảnh. Bấm 1–4 để thử thì phải quay đi mới thấy mèo đổi chỗ.
- Chiều tà ngồi trong quán nhìn ra cửa sổ thấy mèo trên tấm bạt.
- Mèo luôn nằm trên một món đã chắn đường, nên luật đi giống nhau ở cả bốn buổi.

### Âm thanh theo buổi

Mỗi buổi có một tiếng nền và một tiếng hiếm để tình cờ bắt gặp.

| Buổi | Nền | Hiếm |
|---|---|---|
| Sáng | Chim hót dày | Gà gáy xa, 25–45 giây một lần |
| Trưa | Ve kêu, chim thưa | |
| Chiều tà | Chim thưa | Chuông xe đạp, 25–45 giây |
| Tối | Dế | Tắc kè, 30–60 giây |

Gió giữ như cũ.

### Âm thanh theo chỗ

| Chỗ | Nghe gì |
|---|---|
| Radio trong cửa sổ, đoạn cuối hẻm | To dần từ 12 m, nghe được từ khúc cua trước khi thấy. Tiếng lệch trái phải theo hướng bạn nhìn |
| Giếng | Giọt nước, nghe từ 8 m |
| Mèo | Kêu và gừ khi ở cạnh |
| Trong quán | Tiếng ngoài hẻm đục và nhỏ lại. Ly thìa, máy pha, tủ lạnh rì rì. Radio cũ trên kệ sách phát cùng một đài với radio ngoài hẻm |

- Vị trí tiếng lấy từ chính món đồ trong bộ lắp ghép, nên dời giếng thì tiếng dời theo.
- Nút tắt tiếng, tab ẩn, rời trang: giữ luật cũ, áp dụng cho mọi tiếng mới.
- Tự tính to nhỏ và trái phải bằng một phép tính ngắn, không dùng bộ âm thanh 3D của trình duyệt. Phép tính này test được và chạy như nhau ở mọi trình duyệt.

### Máy yếu

```mermaid
stateDiagram-v2
    [*] --> Full
    Full: 125%
    Mid: 100%
    Low: 75%
    Full --> Mid: dưới 50 fps
    Mid --> Low: dưới 50 fps
    Low --> Mid: mượt 20 giây
    Mid --> Full: mượt 20 giây
```

| Tình huống | Hành vi |
|---|---|
| Trung bình 2 giây dưới 50 fps | Xuống một mức |
| Mượt (trên 55 fps) suốt 20 giây | Thử lên một mức. Không giữ nổi thì xuống lại, lần sau chờ lâu gấp đôi |
| Xuống tới 75% mà không nhanh hơn được 10% | Trả về mức cao nhất: nghẽn không nằm ở độ phân giải, hoặc trình duyệt đang khoá 30 fps để tiết kiệm pin. Chờ rồi mới thử lại |
| Đã giảm mà không lúc nào mượt suốt một phút | Vẽ lại đầy đủ và đo lại từ đầu, lần sau chờ lâu gấp đôi |
| Khựng một khung, vừa mở trang, vừa quay lại tab | Không tính |
| Màn hình nét cao | Đang vẽ 150% thì ba mức là 150%, 120%, 90% |

Không hiện thông báo gì. Máy không có WebGL 2 vẫn thấy lời báo như cũ.

### Giảm chuyển động

Khi hệ điều hành bật "giảm chuyển động":

| Đứng yên | Vẫn chạy |
|---|---|
| Mây, chuyển cảnh qua cửa (đã có) | Bước đi, nhảy, ngồi, camera theo tay bạn |
| Mặt trời và bóng đổ: tới chỗ mới ngay, không trượt 3 giây | Âm thanh |
| Người chơi thở và lắc đầu khi đứng | |
| Maggie: không quay, không vẫy. Giơ sẵn tay khi bạn ở gần | |
| Mèo: ngủ yên | |

## Nghiệm thu

| Yêu cầu trên Kaneo | Bằng chứng |
|---|---|
| Maggie nhìn theo và vẫy tay | Test: vẫy một lần mỗi lần gặp, nhìn đúng hướng, đang trong quán thì thôi. Owner xem |
| Mèo đổi chỗ ngủ theo buổi | Test trên hẻm thật: bốn chỗ đều có mặt đỡ phía dưới, tới gần được, không dời khi đang trong tầm nhìn |
| Âm thanh theo buổi và theo chỗ | Test: đúng tiếng đúng buổi, to nhỏ và trái phải theo chỗ đứng. **Hay hay dở chỉ owner nghe được** |
| Tự giảm độ phân giải | Test bằng chuỗi khung giả. Trên trình duyệt: bắt máy vẽ gấp 3, phải tự xuống mức rồi tự lên lại |
| Đi trọn một vòng, nghe bằng tai thật | Owner, ở vòng 1 và vòng 2 |
| Chuột khoá thật | Owner: khoá, qua cửa hai chiều, Esc, khoá lại. Trình duyệt tự động không khoá được chuột |
| Tab ẩn rồi quay lại, rời trang rồi vào lại | Test, và ra vào trang 18 lần: bộ lắng nghe như đầu, âm thanh đều đóng, bộ vẽ đều được trả lại |
| Đo lại fps ở bốn điểm | Bản build thật, trưa và chiều tà: đầu hẻm, ngã ba, sân giếng, trong quán. Từ 50 fps, đo xen kẽ với `main` lúc máy rảnh |
| Tắt chuyển động | Test: hai khung cách nhau 1 giây giống hệt nhau khi đứng yên |
| Không hỏng thứ đã đạt | Hẻm cộng Maggie và mèo dưới 150.000 tam giác. Trang chủ không đổi. `lint`, `check-types`, `test`, `build`, `test:smoke` |

## Thứ tự làm

1. Maggie, rồi mèo.
2. Âm thanh theo buổi, rồi theo chỗ. **Vòng 1: owner đi một vòng, nghe và góp ý.**
3. Tự giảm độ phân giải, giảm chuyển động.
4. Áp góp ý, đo. **Vòng 2: owner đi trọn vòng theo danh sách nghiệm thu, và mở trên máy yếu nếu có (Q4).**
5. Tài liệu, PR. Merge xong là hết chặng 1.

## Không làm ở đây

- Nói chuyện với Maggie, mic, AI (chặng 2). Cô Ba vẫn chưa có mặt.
- Trái tim bay lên khi lại gần mèo, có trong spike. Muốn thì nói, khoảng 15 dòng.
- Tiếng quán vọng ra sân, tiếng xèo ở tiệm bánh mì, cánh hoa rơi, quần áo đung đưa.
- Đổi luật camera, dài rộng của hẻm, độ đậm nét mực, hình ở trang chủ.
- Nút chọn chất lượng hình. Máy tự lo.

## Rủi ro và giới hạn

- **Âm thanh tổng hợp có thể nghe giả**, nhất là gà gáy và tắc kè. Tôi chỉ đo được độ to, nên trang nghe thử có từ bây giờ để loại sớm.
- **Trần tam giác còn chưa tới 200.** Chặng 2 thêm người thì phải giảm mặt của nhà trước (nhà chiếm 74.000).
- Máy nghẽn ở CPU thì hạ độ phân giải không giúp được. Hẻm vẫn chạy nhưng giật.
- Bật "giảm chuyển động" giữa chừng thì phải vào lại trang mới có tác dụng.
- Firefox thử được bằng bản tải tạm. Safari không có máy để thử.
- Merge xong, lần phát hành kế tiếp đưa bản này lên VPS. Trang vẫn không có link và chặn công cụ tìm kiếm.

## Kết quả

Ngày 2026-12-24. **Owner nhận bản build thật kèm danh sách đi thử của cả hai vòng và báo ổn hết, không yêu cầu sửa gì.** Mọi số dưới đây do máy đo.

![Maggie vẫy và đứng cạnh mèo (trưa), mèo trên xe máy (sáng), trên bạt (chiều tà), trong giỏ (tối), nhà có radio (chiều tà)](2026-12-24-band-45-town-life.jpg)

Đo trên máy owner, bản build thật, Chrome, cửa sổ 1918x1012 (vẽ ở 2397x1265), ba lượt xen kẽ với `main`. Mỗi ô là thời gian GPU mỗi khung, tính bằng ms:

| Chỗ đứng | Trưa, bản mới | Trưa, `main` | Chiều tà, bản mới | Chiều tà, `main` |
|---|---|---|---|---|
| Đầu hẻm | 4,6 / 4,5 / 4,6 | 4,5 / 4,6 / 4,6 | 4,6 / 4,5 / 4,5 | 4,6 / 4,5 / 4,7 |
| Ngã ba | 4,7 / 4,8 / 5,3 | 4,7 / 4,7 / 4,8 | 4,8 / 4,7 / 4,8 | 4,8 / 4,8 / 5,0 |
| Sân giếng | 5,5 / 5,6 / 5,4 | 5,6 / 5,5 / 5,5 | 5,3 / 5,5 / 5,5 | 5,5 / 5,3 / 5,5 |
| Trong quán | 4,1 / 4,1 / 4,1 | 4,1 / 4,1 / 4,4 | 4,0 / 4,0 / 4,1 | 4,1 / 4,0 / 4,3 |

- **60 fps ở mọi lượt.** Thêm người, mèo và tiếng không làm chậm hơn `main`.
- **Giả card yếu, vẽ gấp 8:** trong 3 giây hình xuống còn 60%, chạy 53–60 fps ở bốn điểm. Hết nặng thì nét lại sau 34–39 giây. Vẽ gấp 3 thì máy này đứng quanh mốc 50 fps: có lượt giữ nguyên ở 54 fps, có lượt xuống 80% rồi đạt 60.
- **Giả CPU chậm 6 và 20 lần:** vẫn 60 fps, hình giữ nguyên độ nét. Nhánh "giảm điểm ảnh không giúp gì" vì thế chỉ được kiểm bằng test.
- **Số tam giác:** 149.822 gồm cả Maggie và mèo, trên trần 150.000.
- **Giảm chuyển động:** hai ảnh cách nhau 1,5 giây giống hệt nhau. Trời đổi ngay.
- **Ra vào trang 18 lần, qua cửa 10 lần rồi rời trang:** 19 âm thanh đều `closed`, 19 bộ vẽ của hẻm đều `lost`, ba lượt ra vào nữa thì bộ lắng nghe trở về y như trước.
- **Tiếng, đo ở đầu ra loa:** radio nổi hơn gió 3–10 dB tuỳ chỗ, lệch đúng phía. Tiếng gừ nổi hơn gió khoảng 4 dB ở dải trầm. Tắt tiếng là im hẳn.
- **Firefox 162** (chạy không màn hình): đi, đổi bốn buổi, vào quán rồi ra, rời trang đều chạy, 60 fps, không có lỗi.
- **Máy không kiểm được:** nghe bằng tai và khoá chuột thật, hai việc này nằm trong danh sách owner đi thử. **Chưa có kết quả nào** từ Safari và máy yếu thật.

Khác với thiết kế ở trên:

| Thiết kế | Bản thật | Vì sao |
|---|---|---|
| Mèo xa quá 15 m thì coi như không thấy | Chỉ áp dụng ngoài trời | Từ cửa sổ quán nhìn ra tấm bạt là hơn 16 m |
| Mức tiếng của mèo là 1 | 2 | Đứng cách 1 m, tiếng gừ chìm dưới tiếng gió |
| Khi xét có thấy mèo không, nhà thu vào 15 cm mỗi phía, nhìn vào giữa và hai đầu con mèo | Thu vào 30 cm, nhìn thêm vào lưng | Thấy tai và lưng mèo qua đầu tường mà luật bảo không, hầu hết khi kéo camera ra xa hơn mặc định: 110 trong 2.844 góc thử ngẫu nhiên. Sau khi sửa còn 1 trong 2.551 (nhìn qua nóc mái, camera cách 19 m). Ở mức mặc định trở vào: 0 trong 240 |
| Mức vẽ khi đủ nét chỉ đo một lần | Đo lại khi lâu không mượt | Năm giây đầu chậm bất thường, sau đó trình duyệt khoá 30 fps, thì hình mờ cả buổi |
| Maggie nhìn theo trong 6 m | Bắt đầu ở 6 m, thôi ở 8 m | Cùng một mốc với lúc quên bạn, đầu không giật ở mép |

**Thấy thêm, không sửa ở đây:** ngọn đồi 3D ở trang chủ không trả hẳn bộ vẽ khi rời trang, chờ trình duyệt tự thu hồi. Có từ trước task này.
