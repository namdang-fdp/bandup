# BAND-43: Trang trí con hẻm

**Owner đã duyệt Q1–Q3 theo đề xuất, đi thử hai vòng và chốt (2026-12-23)** · 2026-12-23 · [Kaneo BAND-43](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/najuy08k6882xatpzij9ptw7) · [Thiết kế chặng 1](2026-12-22-band-40-town-stage-1-design.md) · [Hẻm khối trơn BAND-42](2026-12-23-band-42-town-kit-design.md) · [Kế hoạch triển khai](../plans/2026-12-23-band-43-alley-details.md)

## Task này làm gì

Biến con hẻm khối trơn thành con hẻm có người ở: nhà có cửa và ban công, tiệm có hàng, dây điện, chậu cây, đèn đêm, vài thứ để tình cờ bắt gặp. Dài rộng giữ nguyên như owner đã chốt ở BAND-42.

**Xong khi:** owner đi từ đầu hẻm tới sân giếng ở cả bốn buổi, cứ khoảng 5 giây lại có một thứ muốn dừng lại ngắm, và máy vẫn chạy từ 50 fps.

![Trái: hẻm hiện tại. Phải: bản nháp](2026-12-23-band-43-preview.jpg)

Trái là hẻm hiện tại, phải là bản nháp dựng thử ngoài repo. Ảnh để duyệt **hướng hình**, chưa phải thành phẩm.

## Quyết định của owner

| # | Câu hỏi | Đề xuất | Nếu chọn khác |
|---|---|---|---|
| Q1 | Mặt tiền quán Mây nhìn từ hẻm thuộc task nào? Kaneo mới chia sân trước và bên trong cho BAND-44 | Làm ở đây: mái sọc, cửa kính, ban công. Sân, giàn hoa, cửa mở được và bên trong vẫn là của BAND-44 | Để hết cho BAND-44: từ đầu hẻm nhìn vào, quán vẫn là khối trơn giữa dãy nhà đã trang trí |
| Q2 | Radio trong cửa sổ có kêu luôn không? | Ở đây chỉ có hình. Tiếng làm ở BAND-45, vì task đó làm "âm thanh theo chỗ" (lại gần thì to dần). Ô lò cò thì kêu ngay ở đây | Kêu luôn: phải làm trước phần âm thanh theo khoảng cách, BAND-45 dùng lại |
| Q3 | Thêm hai thứ chưa có trong thiết kế ở đoạn sau lưng quán: chữ sơn "khoan cắt bê tông" (không có số điện thoại) và bảng tin tổ dân phố ở cuối tầm nhìn? | Thêm. Đoạn này dài 12 m mà thiết kế chỉ có cột điện và xe đạp, cuối tầm nhìn là một mảng tường trống | Bỏ: cần một thứ khác thay vào |

## Những chỗ đáng dừng lại

Đi bộ 1,9 m mỗi giây, nên 5 giây là 9,5 m. Khoảng cách xa nhất trong bảng là 9 m.

| Mét | Giây | Có gì |
|---|---|---|
| 0 | 0 | **Bánh mì Cô Ba:** mái sọc đỏ, tủ kính sáng đèn, quầy bánh, bảng "bánh mì 20k". Đối diện là biển "Ngõ Bậc Thang" và xe máy dựng sát tường |
| 9 | 5 | **Góc phủ bạt** "mai mở nha", vẽ lại thành tấm bạt trùm. Đối diện là nhà số 24, cửa sắt và dãy chậu cây |
| 16 | 8 | **Ngã ba:** quán Mây một bên, hiệu sách Dog-Ear với thùng sách ngoài hiên và bảng "small talk" một bên |
| 19–23 | 10–12 | **Ô lò cò 1–6** giữa đường. Giẫm mỗi ô kêu một nốt nhạc |
| 26 | 14 | **Tiệm hoa Nắng:** ba bậc kệ hoa, thấy được từ đầu hẻm |
| 32 | 17 | Tường sau quán: vết vữa, rêu, chữ "khoan cắt bê tông", xe đạp dựng (Q3) |
| 38 | 20 | **Bảng tin tổ dân phố** ở cuối tầm nhìn, chỗ rẽ lên sân giếng (Q3) |
| 45 | 24 | **Cửa sổ có radio** và rèm, đối diện tường rêu có dây leo |
| 54–58 | 28–30 | **Sân giếng:** giếng, cây có tán, dây đèn, chậu cây, cổng khoá nhìn xuyên lên bậc thang |
| Ngách | thêm 4–8 | Quần áo phơi, dây leo hai bên tường, cuối ngách có ghế và cái giỏ của mèo (mèo tới ở BAND-45) |

Con mèo, radio và ô lò cò là ba easter egg của thiết kế chặng 1.

## Đã thử trước khi viết

Tôi dựng nháp trong thư mục tạm bằng nền và bản đồ thật, trang trí sơ cả hẻm, rồi chạy bản build trong Chrome trên máy owner. Chưa có code nào vào repo.

**1. Luật đi vẫn đạt, và camera vẫn lùi đủ xa khi nhìn dọc hẻm.** Toàn bộ test bản đồ (`alley.test.ts`) của BAND-42 xanh với các món trang trí. Tôi cũng chạy thử test khe hẹp và test nhô ra: chúng bắt được khe gài thử, và chỉ ra ngay trong hẻm hiện tại tán cây và ba dây phơi đang chìa vào tầm camera.

**2. Trang trí làm hẻm nặng lên thấy rõ, nên phải có trần.** Mỗi tán lá, bông hoa là một khối tròn hàng trăm mặt. Giảm số mặt thì nhìn gần như nhau mà bớt hơn một nửa số tam giác:

| Bản | Số tam giác | GPU mỗi khung, đầu hẻm | Ngã ba |
|---|---|---|---|
| Hẻm hiện tại | 21.000 | 4,6 / 4,2 / 4,6 ms | 5,3 / 4,4 / 4,6 ms |
| Nháp, lá nhiều mặt như trang chủ | 260.000 | 8,4 / 6,9 / 8,5 ms | 7,2 / 5,9 / 6,1 ms |
| **Nháp, lá ít mặt (chọn)** | **120.000** | khoảng 5 ms, chưa chắc | khoảng 5 ms, chưa chắc |

Buổi trưa, vẽ ở 2397x1265, ba lượt xen kẽ. Trần 60 fps là 16,7 ms.

- Trước đó, lúc máy bận hơn, bản lá nhiều mặt lên 8–14 ms và có lúc còn 41–48 fps, nên không dùng được.
- Số của bản lá ít mặt giống hệt nhau ở cả hai điểm, bất thường, nên tôi chỉ coi là gợi ý. Số tam giác thì chắc.
- Một lượt thử khác cho thấy giấu biển chữ cũng nhẹ đi nhiều. Vì vậy chưa kết luận được lá hay biển nặng hơn. Đo lại trên đoạn 1 trước khi làm phần còn lại.

**3. Camera quyết định đồ được nhô ra ở đâu.** Góc nhìn mặc định đặt camera cao khoảng 2,65 m, sau lưng nhân vật:

| Độ cao | Được nhô ra khỏi mặt nhà |
|---|---|
| Dưới 2 m | Tới 0,95 m (mái sọc, quầy, thùng sách). Nhìn dọc hẻm thì camera ở phía trên |
| 2 tới 3 m | Áp sát tường, không quá 0,25 m. Nhô nữa thì camera xuyên qua. Biển tiệm nằm ở đây |
| Trên 3 m | Thoải mái: ban công, dây điện, dây đèn, tán cây |

Bản nháp sai luật này ở mái che nhà thường (cao 2,15, nhô 0,6). Bản thật hạ xuống dưới 2 m.

**Chưa chắc:** khi quay ngang hẻm hoặc hạ camera, camera xuống thấp hơn 2 m và luật hiện tại không biết có mái ở đó. Trong nháp, đứng trước tiệm bánh mì nhìn ngang sang thì mép mái che mất phần trên khung hình. Vòng 1 sẽ thử riêng việc này. Nếu khó chịu thì phải cho camera tránh cả mái thấp, tức là sửa luật camera, không chỉ sửa hình.

**4. Góc nhìn mặc định chỉ thấy tới khoảng 3 m khi đứng gần.** Tầng trên chỉ thấy từ xa hoặc khi ngửa camera. Vì vậy chi tiết dồn vào tầng trệt, tầng trên vẽ đơn giản.

## Phương án

| | Cách | Đánh giá |
|---|---|---|
| **A** | **Dùng chung bộ vẽ đã có của con dốc trang chủ** (`hill/props.ts`: nhà, mái sọc, cửa sổ, ban công, chậu cây, xe máy, dây đèn), chuyển vào `kit/` | Chọn. File đó đã ghi sẵn "khi hẻm có bộ riêng thì dùng chung". Bản nháp đi đường này |
| B | Viết bộ vẽ mới cho hẻm, để yên trang chủ | Không đụng trang chủ, nhưng có hai bản của cùng một căn nhà, khoảng 500 dòng lặp |
| C | Vẽ bằng Blender hoặc dùng ảnh dán | Đã loại ở chặng 1: phải gắn lại màu và mã nét cho từng món |

Rủi ro của A là làm trang chủ đổi hình. Cách giữ: so từng điểm của con dốc trước và sau khi chuyển, phải trùng tuyệt đối. Không trùng thì sửa cho trùng, không chụp lại ảnh trang chủ.

## Thiết kế

### Nhà

- **Tầng trệt** có năm kiểu mặt tiền: cửa cuốn, cửa gỗ hai cánh, cửa sổ chấn song, cửa sắt kéo, cửa sổ có radio. Bản đồ ghi rõ nhà nào kiểu gì, để hai nhà cạnh nhau không giống nhau.
- **Màu phụ** (cửa, lan can, hoa, kiểu mái) lấy ngẫu nhiên theo số riêng của từng nhà. Thêm một món không đổi nhà khác.
- **Tầng trên:** lan can, cửa sổ, vài ô sáng đèn, mái dốc hoặc mái bằng có bồn nước.
- **Bốn tiệm** dùng mặt tiền có sẵn. Quầy bánh mì, thùng sách, kệ hoa là khối chắn thật, không đi xuyên được.
- Trệt vẫn cao 3 m. Biển tiệm nằm trên mái sọc, áp vào tường.

### Đồ trong hẻm

Món mới: chậu cây, xe máy, bảng đứng, ô lò cò, dây điện, dây đèn, đèn đường, chữ sơn, bảng tin, giỏ mèo. Món vẽ lại: tấm bạt, tường (thêm kiểu cũ có rêu và dây leo), cây (tán cao trên 3 m), cổng, giếng, xe đạp, quần áo phơi.

Mọi thứ đặt sát tường. Giữa đường chỉ có ô lò cò, vì nó phẳng.

### Ban đêm

Cửa sổ, đèn và dây đèn sáng lên theo buổi như BAND-41. Thêm vệt sáng ấm trên mặt đất dưới mỗi ngọn đèn và trước cửa tiệm. Ban ngày vệt sáng không được vẽ.

### Ô lò cò

| Tình huống | Hành vi |
|---|---|
| Bước vào một ô | Kêu một nốt. Sáu ô là sáu nốt đi lên |
| Đứng yên trong ô | Không kêu lại |
| Nhảy ngang qua | Chỉ ô đáp xuống mới kêu |
| Đang tắt tiếng | Im |

Vị trí và số thứ tự ô nằm trong bản đồ, không gõ tay lần hai.

### Việc BAND-42 để lại

| Việc | Cách làm |
|---|---|
| Khe hẹp 0,25–0,39 m người đi lách qua được dù hẹp hơn thân | Test tìm mọi khe cỡ này rồi đẩy người vào thử. Lọt là báo lỗi |
| Tấm nền dưới hẻm kéo theo cả khu của nó, không bao giờ được bỏ qua khi khuất | Cho tấm nền một khu riêng |
| Sân giếng lát đá mà bước chân kêu như đường nhựa | Nâng nền sân 1 cm, vì tiếng bước chân đã theo độ cao nền |
| Tấm bạt che mất nhân vật | Bạt trùm thấp hơn (1,3 m thay vì 1,8) |
| Tán cây và dây phơi chìa vào tầm camera (mới phát hiện) | Tán cây lên trên 3 m, dây phơi xuống dưới 2 m |

## Nghiệm thu

| Yêu cầu trên Kaneo | Bằng chứng |
|---|---|
| Mỗi 5 giây có một thứ đáng dừng lại | Bảng ở trên, và owner đi thử |
| Owner xem đủ bốn buổi | Owner đi hai vòng: sau đoạn 1, và sau khi xong cả hẻm |
| Test bản đồ vẫn xanh | Test của bản đồ giữ nguyên. Riêng test "khối chắn khớp hình" của nhà đổi cách so, vì nhà giờ có mái và quầy nhô ra. Thêm test: khe hẹp, không có gì nhô vào chỗ người đi hay camera, tổng số tam giác dưới 150.000 |
| Từ 50 fps ở 1920x1080 | Bản build thật, trưa và chiều tà, ở đầu hẻm, ngã ba, đoạn 3, sân giếng, và lúc đang đi. Đo xen kẽ với bản trước |
| Không hỏng thứ đã đạt | Ra vào 18 lần. Trang chủ trùng từng điểm. `lint`, `check-types`, `test`, `build`, `test:smoke` |

## Thứ tự làm

1. Test bảo vệ và bốn việc BAND-42 để lại.
2. Chuyển bộ vẽ dùng chung, chứng minh trang chủ không đổi.
3. Trang trí **đoạn 1** cho xong hẳn, đo độ nặng. **Owner đi thử, góp ý.**
4. Áp góp ý, làm phần còn lại. **Owner đi thử bốn buổi.**
5. Đo lần cuối, tài liệu, PR.

Dừng ở đoạn 1 để góp ý về chất hình chỉ phải sửa một đoạn, không phải cả hẻm.

## Kết quả

Ngày 2026-12-23 owner đi hai vòng. Vòng 1 (đoạn 1): không sửa gì. Vòng 2 (cả hẻm): dời ghế trong sân sang bên để thân cây không chắn trước mặt, thêm vệt sáng giữa sân vào ban đêm. Đã làm cả hai.

![Sáu chỗ trong hẻm, buổi trưa rồi buổi tối](2026-12-23-band-43-alley.jpg)

Đo cùng ngày trên máy owner, bản build thật, Chrome, cửa sổ 1918x1012 (vẽ ở 2397x1265), ba lượt, xen kẽ với bản trước (hẻm khối trơn của BAND-42). Mỗi ô là thời gian GPU mỗi khung, tính bằng ms:

| Chỗ đứng | Trưa, bản mới | Trưa, bản trước | Chiều tà, bản mới | Chiều tà, bản trước |
|---|---|---|---|---|
| Đầu hẻm | 4,8 / 5,8 / 8,2 | 4,2 / 4,8 / 6,9 | 5,7 / 8,0 / 6,8 | 4,2 / 4,3 / 6,7 |
| Ngã ba | 7,7 / 8,2 / 7,5 | 4,9 / 7,1 / 7,1 | 5,5 / 8,2 / 7,5 | 4,4 / 6,2 / 6,9 |
| Đoạn 3 | 5,7 / 9,7 / 8,9 | 5,3 / 8,4 / 7,5 | 5,9 / 8,6 / 7,0 | 5,2 / 6,2 / 7,4 |
| Sân giếng | 6,8 / 8,6 / 7,2 | 6,2 / 8,2 / 8,2 | 5,5 / 9,1 / 8,0 | 5,0 / 6,2 / 7,9 |

- **56–61 fps ở mọi lượt** (trần 60). Bản mới nặng hơn khoảng 1 ms mỗi khung. Lượt sau chậm hơn lượt đầu ở cả hai bản vì máy đang chạy việc khác.
- **Đang đi dọc đoạn 1 buổi trưa:** 6,6 / 6,1 ms, bản trước 5,3 / 5,7 ms. 95% số khung dưới 8,9 ms. 60 fps.
- **Biển chữ và lá không phải phần nặng.** Giấu hết từng thứ ở đoạn 1 thì chênh lệch nhỏ hơn sai số, nên không cần gộp biển chữ.
- **Khoảng 137.000 tam giác** trên trần 150.000. Riêng nhà chiếm 74.000. BAND-44 và BAND-45 còn khoảng 13.000.
- **Lúc vào trang**, trình duyệt bận khoảng 0,5 giây, bản trước khoảng 0,25 giây.
- **Ra vào 18 lần từ trang chủ:** bộ lắng nghe sau lần đầu và sau lần 18 giống hệt nhau, không dư cái nào so với lúc đầu. 18 âm thanh đều `closed`, 18 bộ vẽ của hẻm đều `lost`.
- **Trang chủ không đổi:** con dốc trùng từng điểm. Ảnh chụp ở năm chỗ cuộn lệch nhiều nhất 75 điểm ảnh trên 1,4 triệu, còn bản trước tự so với chính nó cũng lệch 47, vì cảnh đang chuyển động.
- **Chưa kiểm được:** Firefox, Safari, máy yếu. Nốt lò cò mới có test, chưa nghe bằng tai.

Khác với thiết kế ở trên:

| Thiết kế | Bản thật | Vì sao |
|---|---|---|
| Dưới 2 m nhô tối đa 0,95 m | Mái sọc ba tiệm nhô 1,0–1,13 m | Dùng chung hình với trang chủ. Mái cao gần 2 m nên người đi dưới được. Test không kiểm khoảng 1,4–2,1 m |
| Từ 2 tới 3 m nhô tối đa 0,25 m | Test cho tới 0,3 m | Hình được uốn nhẹ còn khối chắn thì thẳng, nên món nhô đúng 0,25 vẫn đo ra tới 0,3 |
| Camera có thể phải tránh mái và quầy thấp | Giữ luật cũ | Owner thấy không vướng. Hạ camera thấp nhất cạnh quầy bánh mì hoặc hàng rào quán Mây thì nó vẫn chui vào |
| Dây đèn toả ra từ quán Mây | Chăng từ tường sang tường, thêm một cột điện ngoài đầu hẻm | Bản nháp treo đầu dây vào khoảng không |
| Một đèn đường ở đoạn 3 | Không có | Nhà nào ở đó cũng có ban công đúng chỗ treo đèn. Đèn trước cửa nhà đã đủ sáng |

## Không làm ở đây

- Sân quán, giàn hoa, trong quán, mở cửa (BAND-44).
- Maggie, mèo, tiếng radio, âm thanh theo chỗ, tự giảm độ phân giải (BAND-45).
- Thứ gì chuyển động thêm: cánh hoa rơi, quần áo đung đưa, khói. Chưa có trong phạm vi task.
- Đổi dài rộng, đổi độ đậm nét mực.

## Rủi ro và giới hạn

- **"Đẹp" chỉ owner chấm được.** Test chỉ giữ luật đi, camera và độ nặng.
- **Còn ít chỗ dưới trần tam giác.** Task sau cần nhiều hơn 13.000 thì giảm mặt của nhà trước, rồi mới nghĩ tới nâng trần.
- Chưa thử máy yếu, Firefox, Safari. Phần máy yếu thuộc BAND-45.
- Merge xong, lần phát hành kế tiếp đưa hẻm mới lên VPS. Trang vẫn không có link và chặn công cụ tìm kiếm.
