# Thành Phố Thám Tử: chương 1, 2 (phần còn lại), 3 và 4

Bổ sung cho [kế hoạch của epic](2027-01-01-detective-town-epic-design.md); mọi "Luật chung" ở đó vẫn áp dụng. Owner duyệt ý chính của bốn chương ngày 01/01/2027. Chi tiết dưới đây là của điều phối, owner xem khi chơi. Lời gốc nằm ở [lời thoại 14 bài](2026-12-31-band-148-detective-map-levels.md).

Mẫu để theo là màn Nam ([spec](2026-12-31-band-148-nam-mission-design.md)): vừa làm vừa sợ, câu tiếng Anh là thứ gỡ cho mình. **Chơi màn đó trước khi viết code.**

## Cả vụ án nằm trong một buổi tối

| Giờ | Chương | Kết thúc ở |
|---|---|---|
| 8:20 | 1. Gói hàng mất | Bu thấy dấu giày ở thềm nhà |
| 8:25 | 2. Ba nghi phạm | Một trong ba lời khai không thể đúng |
| 8:40 | 3. Cả xóm giấu gì? | Có người đang dùng nhà hát bỏ hoang |
| 8:50 | 4. Tám giờ mười | Biết ai, chưa biết vì sao; 9 giờ, nhà hát, cửa sau |
| 9:00 | Boss | Tiệc sinh nhật |

- Đồng hồ trong cảnh và trên điện thoại theo bảng này. Giờ không chạy để phạt người chơi.
- Cùng một con phố, cùng vị trí nhà cửa. Cuối chương này nối vào đầu chương sau, cùng chỗ đứng.
- Thủ phạm do `logic/progress.ts` chọn cho cả lượt chơi. Chương 1, 2, 3 giống nhau ở mọi lượt; **chỉ chương 4 và boss đổi theo thủ phạm**. Trước chương 4, không câu hay hình nào làm ai giống thủ phạm hơn hai người kia.
- Hai dữ kiện đã sửa trong `data/culprit.ts` cho khớp giờ: chú Tư nói "I've been in my booth ever since", và khách của Nam nhắn lúc 8:25.

## Chung cho cả bốn chương

- Mở đầu bằng phim ngắn, tối đa 20 giây, bỏ qua được. Chỉ dùng tranh đã có trong `public/journey`. **Không tạo ảnh mới**; cần ảnh thì ghi vào PR.
- Mục tiêu luôn hiện. Vào chương là đi lại được ngay. Không quá 10 giây chỉ đọc hay chờ.
- Làm sai thì người trong cảnh hiểu lầm và phản ứng, không hiện chữ "Sai". Sai hai lần thì sổ tay nhấp nháy ở đúng trang ngữ pháp.
- Câu đố bằng tiếng Anh không hiện nghĩa tiếng Việt trước khi giải xong. Lời truyện thì hiện như ở màn Nam.
- Ghép câu có giờ theo màn Nam: câu đầu không tính giờ, hết giờ chỉ phạt một lần, có "Không tính giờ".
- Mỗi câu ghép xong gọi `keepBuilt`. Xong chương thì hiện màn kết ba phần "Đã biết, Chưa biết, Tiếp theo", gọi `finishPlace`, có nút về bản đồ.
- Tải lại trang giữa chừng thì tiếp từ đoạn đang chơi.
- Khi nhiều câu đều đúng thì nhận hết. Dấu câu và viết hoa không tính.

---

## Chương 1. Gói hàng mất (BAND-154) · `play-1` · 6 đến 8 phút

**Hồi hộp:** bão làm sóng chập chờn, phải trả lời xong trước khi mất sóng.
**Lấy lại:** ghép câu có giờ, đọc chỉ dẫn để chọn chỗ. **Kiểu mới:** săn sóng, khớp ảnh.

**Phim:** hai khung đầu của phim hiện nay (`room`, `doorstep`). Phim của chương 2 giữ hai khung sau (`footprint`, `silhouettes`); ai làm chương 2 thì cắt phần đó.

### 1. Săn sóng (khoảng 3 phút)

Bu đứng ở thềm, cầm điện thoại. Góc màn hình có chiếc điện thoại: bốn vạch sóng và khung chat với tiệm giao hàng. Bu: "No signal! The storm is too strong."

- Có sóng trong một vùng tròn nhỏ. Điện thoại kêu "bíp" nhanh dần khi tới gần, mặt đất trong vùng có gợn sáng nhẹ.
- Đứng trong vùng thì tin của tiệm tới và thanh chọn từ hiện ra. Vùng sóng **nhỏ dần** trong khoảng 20 giây. Trả lời đúng thì nó nở lại một chút.
- Ra khỏi vùng hoặc hết sóng: "We were cut off!", tin đang soạn còn nguyên, tìm lại chỗ đó. Không mất câu đã xong.
- Xong một cụm, sét đánh, sóng nhảy đi chỗ khác. Một người trong xóm chỉ chỗ mới. Nghe đúng giới từ thì tới thẳng, nghe ẩu thì tới chỗ giả: có một vạch sóng rồi tắt.

| Cụm | Người chỉ chỗ | Chỗ đúng / chỗ giả |
|---|---|---|
| A | (không ai, ngay trước nhà, để học cách chơi) | |
| B | Auntie: "Try next to the drinks machine, not under the lantern!" | cạnh máy bán nước / dưới đèn lồng |
| C | Uncle: "Stand on the boxes behind the red scooter!" | đứng lên thùng sau xe đỏ, phải nhảy / cạnh xe máy khác |
| D | Noodle seller: "Come in from the rain! Stand between the two stools." | giữa hai ghế ở quán mì / trước quầy |

Bảy câu của bài 1, chọn từ, giữ nguyên lời và đáp án:
- A: câu 1 (contact), câu 2 (cut off), câu 3 (signal)
- B: câu 4 (hang up), câu 5 (image)
- C: câu 6 (clear)
- D: câu 7 (call back)

Chọn sai thì tiệm hiểu lầm, và sóng nhỏ đi một chút:
- "Who should I whisper?" → Shop: "Whisper? I can't hear you at all!"
- "Who should I pause?" → Shop: "Pause what? Your order?"
- "The image is very weak..." → Shop: "Which image? I haven't sent one yet."
- Các ca khác: Shop: "Sorry, I don't understand. Can you write that again?"

### 2. Khớp ảnh (khoảng 2 phút)

Tiệm gửi ảnh Nam chụp lúc 8:05. Ảnh này **máy tự chụp từ chính cảnh 3D** lúc vào chương, từ góc đã định, với gói hàng ở thềm, đèn nhà hát sáng. Không phải ảnh mới.

- Shop: "The driver stood across the street, in front of the blue bin. He held the phone low." Đặt thêm thùng rác xanh, và một thùng xanh lá ở chỗ khác làm chỗ giả.
- Tới chỗ đó, giữ E để giơ điện thoại: góc nhìn đổi thành khung ngắm. Ảnh cũ hiện mờ chồng lên cảnh thật. Phím trái phải xoay, lên xuống để nâng hạ. Khớp dần thì nghe tiếng nét dần; khớp thì "tách".
- Khớp xong, hai lớp tách ra: "lúc 8:05" và "bây giờ". Người chơi bấm vào ba chỗ rồi ghép câu:
  1. gói hàng → "The parcel **was** at the door." (is / has)
  2. mặt đường → "The ground was **already** wet." (yet / never)
  3. nhà hát → "The lights **were** on in the old theatre." (was / are)
- Bu: "Nobody has used that theatre for years. So why are the lights on?" Camera liếc về nhà hát.

### 3. Đơn hàng (khoảng 1,5 phút)

Tiệm gửi đường link. Mở đơn hàng ngay trên điện thoại, đọc và chạm vào dòng đúng, bằng dữ liệu bài 2:
1. Chạm vào điều Bu đã yêu cầu → "Please ring the bell." Bu: "I didn't hear a bell."
2. Chạm vào dòng lạ → "Weight at our shop: 480 g" (đặt hàng 200 g).
3. Gửi báo mất, chọn cách viết:
   - "I would like to report a missing parcel." → Shop: "Thank you for your report. We will look into it."
   - "Hey, my parcel's gone!" → Shop: "Haha, good one! Is this a real report?" rồi chọn lại.

**Móc:** Bu: "The hat is only 200 grams. What else is in that box?" Sét sáng lên, trước thềm hiện dấu giày bùn. Bu quay lại nhìn. Hết chương.

**Kết:** Đã biết: gói hàng ở cửa lúc 8:05, nặng hơn món Bu đặt. Chưa biết: ai lấy nó, sao nhà hát sáng đèn. Tiếp theo: đi theo dấu giày.

---

## Chương 2. Ba nghi phạm (BAND-155) · `play-2` · nối sau màn Nam, thêm 5 đến 7 phút

Màn Nam giữ nguyên tới lúc Nam phóng xe đi. Thay màn kết bằng câu của Bu: "Ms. Hoa and Mr. Tu live on this street. Maybe they saw something." rồi chơi tiếp. Người đã lưu xong màn Nam thì bắt đầu từ đây.

**Hồi hộp:** mất điện cả phố, gõ nhầm cửa thì bị tạt nước.
**Lấy lại:** đèn pin, đọc lời tả để chọn cửa. **Kiểu mới:** dò đài và bắt đúng câu lúc đang nghe.

### 1. Tìm người bằng đèn pin (khoảng 3 phút)

Sét đánh, cả phố tắt đèn. Chỉ còn đèn pin. Người bán mì chỉ đường bằng mệnh đề quan hệ. Người chơi soi từng cửa; đồ vật trước cửa chỉ hiện trong vùng sáng.

**Cô Hoa.** Vendor: "Ms. Hoa? She's the neighbour whose umbrella is magenta. Look for a door that has a cat next to it."
Bốn cửa: ô hồng và mèo (đúng) · ô hồng, không mèo · ô xanh và mèo · chậu hoa hồng, không ô.

**Chú Tư.** Cô Hoa: "Mr. Tu is the guard who looks after the gate. He's in the booth whose roof leaks."
Ba chốt: mái có xô hứng nước (đúng) · mái lành · chốt trống có ghế gãy.

- Gõ nhầm: cửa sổ mở, "Do you know what time it is?" rồi một xô nước hắt xuống. Có một giây để nhảy tránh. Trúng thì Bu ướt, rũ lông, đi chậm vài giây.
- Hai lần nhầm thì người bán mì gọi lại lời tả, nhấn vào chữ khác biệt.

Gặp mỗi người, ghép một câu rồi họ mới chịu nói chuyện:
- Hoa: "Are you the neighbour ___ umbrella is magenta?" **whose** (who / which) → "Yes, that's mine. Isn't it lovely?"
- Tu: "Is this the booth ___ you work every night?" **where** (who / which) → "It is. And the roof leaks every night, too."
- Sai: "Sorry, am I the neighbour *who umbrella*? I don't follow you." / "The booth *who* I work? A booth isn't a person!" Câu sai chỉ hiện chữ.

Giày của ai cũng ướt: Hoa "I was washing the kitchen floor.", Tu "The roof of my booth leaks." Bu: "Nam's shoes were wet too. That doesn't help at all."

### 2. Dò đài (khoảng 3 phút)

Trong chốt của chú Tư có chiếc radio cũ. Bu ghi âm lời Hoa và Tu bằng điện thoại; Nam gửi một tin thoại: "Sorry I ran away. Here's my story." Bão làm điện thoại rè, nên Bu phát qua radio.

- Giữ A hoặc D để giữ kim trong vùng sóng. Vùng này trôi chậm, sét thì giật một cái. Lệch thì tiếng rè đè lên lời và chữ không hiện.
- **Trong lúc nghe, bấm E đúng lúc người đó nói câu cho biết mình ở đâu lúc 8:10.** Bấm trong lúc câu đó đang đọc hoặc trong 1,5 giây sau đều tính. Lần đầu có Nam làm mẫu chậm.
- Bấm sai: băng tua lại hai câu. Nghe lại bao nhiêu lần cũng được. Nghe lại từ lần thứ ba thì hiện chữ đầy đủ.

| Người | Câu phải bắt |
|---|---|
| Nam | "Then I went straight to my next customer." hoặc "I didn't come back to this street." |
| Hoa | "I didn't go outside at all." hoặc "I was at home all evening." |
| Tu | "I didn't leave my booth, not even for a minute." hoặc câu "I've been in my booth ever since." |

**Móc:** ba câu ghim lên sổ tay. Bu: "Somebody carried my parcel away at ten past eight. So one of these three sentences can't be true."

**Kết:** Đã biết: ba lời khai. Chưa biết: câu nào không đúng, vì sao cả ba đều nhìn nhà hát. Tiếp theo: hỏi cả xóm.

---

## Chương 3. Cả xóm giấu gì? (BAND-156) · `play-3` · 8 đến 10 phút

**Hồi hộp:** mưa làm nhoè lời đang mang; kể sai thì hai bên cãi nhau; kẻ dán giấy bỏ chạy.
**Lấy lại:** chọn đường theo lời tả, rượt. **Kiểu mới:** mang lời qua mưa, lần ngược tin đồn.

Nhân vật thêm: **Lan**, người thuê trọ, dùng bộ người có sẵn, đeo tai nghe. Giọng của Lan: điều phối chọn và thêm sau; agent thêm `lan` vào `Who` và ghi lời vào danh sách.

### 1. Ba lượt đưa lời (khoảng 4 phút)

Đầu chương: cô Hoa và chú Tư giận nhau, đứng hai đầu phố, không chịu ra mưa. Họ nhờ Bu. Người chơi muốn hỏi chuyện nhà hát thì phải giúp họ trước.

- Nhận lời: câu gốc hiện trong bong bóng trên đầu Bu và **đi theo Bu**. Chạy dưới mưa hở hoặc giẫm vũng nước thì từng chữ nhoè đi. Đi dưới mái hiên thì không. Đường mái hiên dài hơn và có vật cản.
- Tới nơi: ghép câu tường thuật. Chữ nào còn rõ thì câu gốc còn thấy để nhìn theo; chữ nhoè thì phải nhớ.
- Ghép sai: người nghe hiểu lầm và nổi nóng, bong bóng đỏ. Ghép lại ngay. Sai hai lần thì người gửi gọi với sang, đọc lại câu gốc.
- Mỗi lượt khó hơn: lượt 1 một câu kể; lượt 2 một câu hỏi, gió thổi bay bảng hiệu chắn đường; lượt 3 hai lời cùng lúc.

| Lượt | Từ → tới | Lời gốc | Câu đúng | Hiểu lầm khi sai |
|---|---|---|---|---|
| 1 | Hoa → Tu | "I didn't leave the gate open." | She said she **hadn't left** the gate open. | Tu: "She *did*? I knew it!" |
| 2 | Tu → Hoa | "Did you hear the music?" | He asked **if you had heard** the music. (nhận *whether*) | Hoa: "What music? Is he asking me to dance?" |
| 3a | Hoa → Lan | "Please don't tell anyone." | She asked you **not to tell** anyone. | Lan: "So I should tell everyone?" |
| 3b | Hoa hỏi Bu, kể cho Lan | "What time do you go to bed, Bu?" | She asked me what time I **went** to bed. (nhận *go*) | Lan: "Do you go to bed now? It's only a quarter to nine!" |

Câu tường thuật không lùi thì mà vẫn đúng ngữ pháp thì nhận, nhưng chỉ khi điều được kể vẫn còn đúng lúc kể, như 3b. Lượt 1 và 2 nói về chuyện đã qua nên chỉ nhận *had*, và nhận *didn't leave* ở lượt 1, *heard* ở lượt 2 vì người bản ngữ cũng nói vậy.

Sau lượt 3, Bu: "Why does she want to know when I go to bed?"

### 2. Lần ngược tin đồn (khoảng 3 phút)

Trên cột có tờ giấy: "A GHOST took the parcel!" Cả xóm xì xào, cứ một lúc lại thêm một cửa sổ sáng đèn và một người tin. Bu phải tìm người nói đầu tiên.

Ở mỗi người, chọn từ hoàn thành lời của họ (bài 8), rồi họ chỉ tới người trước đó:

| Người | Lời | Chỉ tới |
|---|---|---|
| Auntie | "There's a ___ that the old theatre is haunted." **rumour** (serious / accident) | "I heard it from the woman who sells noodles." |
| Noodle seller | "Some people ___ they have heard music at night." **claim** (pretend / deny) | "Ask the man whose scooter is red." |
| Uncle | "Mr. Tu ___ it. He says it's only the wind." **denies** (claims / assumes) | "I didn't start it! I read it on the wall." |
| Bu | "I ___ that. The wind can't play the piano." **doubt** (assume / pretend) | |

Vậy tin đồn bắt đầu từ **tờ giấy**, không phải từ người nào. Bu: "Then who puts up the posters?"

### 3. Kẻ dán giấy (khoảng 2 phút)

Cuối phố, một bóng có cái đuôi dài đang dán tờ khác. Thấy Bu thì chạy. Không thấy mặt, không nói tên.

- Rượt theo phố, kẻ đó vừa chạy vừa dán sáu tờ. Bu chạy qua và **chỉ xé tờ là tin đồn**, để lại tờ là sự thật. Đọc được trong lúc chạy vì mỗi tờ rất ngắn:
  - sự thật: "The lights were on at 8:05." · "The box weighed 480 grams." · "It rained at eight o'clock."
  - tin đồn: "A ghost took the parcel." · "Ms. Hoa never sleeps." · "The theatre eats people."
- Xé nhầm sự thật hoặc bỏ sót tin đồn: kẻ kia cười và chạy nhanh hơn một chút; tờ đó hiện lại ở đoạn sau. Không thua.
- Tới ngõ cụt thì bóng biến mất, rơi lại một lá bài giống lá ở thềm nhà. Bu: "It smells of dust and old curtains. Like... a theatre."

**Móc:** chú Tư đưa Bu lá thư của Lan (bài 9). Đọc và chạm vào câu trả lời "Ba người mang gì vào nhà hát?" → "boxes and balloons". Bu: "Three people. Boxes. Balloons? This isn't a normal crime." Viết thư trả lời là việc của bài học 3.

**Kết:** Đã biết: tối qua ba người mang hộp và bóng bay vào nhà hát. Chưa biết: họ là ai, ai để lại lá bài. Tiếp theo: xem lại chuyện lúc 8:10.

---

## Chương 4. Tám giờ mười (BAND-157) · `play-4` · 8 đến 10 phút · đổi theo thủ phạm

**Hồi hộp:** nấp đủ gần để nghe mà không bị thấy.
**Lấy lại:** lục đồ lúc người ta không nhìn, nấp sau lưng. **Kiểu mới:** tua thời gian.

Dữ liệu theo thủ phạm đã có: `papers`, `CAMERA`, `note`, `DEDUCTIONS`, `BLAMED` trong `data/culprit.ts`. Dùng nó, không viết lại.

### 1. Ba giấy tờ (khoảng 2 phút)

Ba giấy tờ nằm ở ba chỗ trên phố, lấy theo thứ tự nào cũng được, mỗi chỗ một động tác đã có từ màn Nam:
- Tin nhắn của khách: máy tính ở quầy tiệm Nam nhận tin của khách. Tiệm tối, không có ai, màn hình sáng lên khi chạm.
- Hoá đơn quán mì: kẹp trên dây ở quán, gió thổi bay, chạy theo bắt.
- Sổ cổng: trên bàn chú Tư; chú gà gật, lục lúc chú ngủ. Chú tỉnh thì "Hm? Who's there?" rồi ngủ lại.

### 2. Tua về 8:10 (khoảng 3 phút)

Trong chốt có màn hình camera cũ. Bu bật lên, cả phố chuyển sang màu xanh nhạt, mưa đứng yên giữa trời. Giữ Q để lùi, E để tới, từ 8:00 tới 8:20. Ba bóng trong suốt đi đúng như **lời khai** của từng người. Bu vẫn đi lại được giữa họ.

- Đặt từng giấy tờ vào đúng người và đúng giờ: tới cạnh bóng, tua tới giờ ghi trên giấy, bấm E.
- Khớp lời khai: bóng đặc lại và có dấu xác nhận. Không khớp: bóng vỡ làm đôi, một nửa đứng chỗ lời khai, nửa kia đi về phía nhà Bu rồi mờ đi vì camera hỏng tới 8:12.
- Lúc 8:12 camera trước nhà Bu loé lên một hình mờ. Ghép: "I can see a ___." theo `CAMERA`.
- Đặt sai người hoặc sai giờ: hình nhiễu và tua ngược vài phút. Không phạt thêm.

Một tờ giấy không ký tên bay tới: nội dung `note`. Người bị vu luôn vô tội.

Kết luận, ghép câu, mỗi câu làm cảnh thay đổi: ba câu trong `DEDUCTIONS`. Câu 1 xoá bóng theo lời khai; câu 2 cho bóng thật đi tới cửa nhà Bu; câu 3 đưa người bị vu ra khỏi diện nghi và tờ giấy cháy xém.
- Mảnh sai để chọn: *must* và *can't* đổi chỗ, V3 đổi thành nguyên mẫu. *couldn't have* cũng nhận ở chỗ *can't have*.
- Sai: bóng làm đúng điều câu sai nói, trông vô lý, rồi trở lại. Ví dụ "He must have gone straight to his customer" thì bóng đi thẳng, và tin nhắn giận dữ hiện đè lên.

Bu: "I know who. But I still don't know why."

### 3. Cuộc gọi bí mật (khoảng 3 phút)

Sân sau nhà hát, mưa to. Một bóng người che ô, quay lưng, đang gọi điện. Không nhận ra là ai: áo mưa, giọng thì thầm, giống nhau ở mọi lượt chơi.

- Càng gần càng rõ. Xa: chỉ thấy tiếng mưa và chữ bị che. Vùng nghe rõ nằm sát chỗ dễ lộ.
- Bóng đi qua bốn chỗ nấp, mỗi chỗ nói một phần cuộc gọi của bài 12. Dừng, ngoái lại thì phải nấp sau thùng, đứng yên.
- Sấm che tiếng chân: chạy lúc có sấm thì an toàn. Giẫm vũng nước lúc yên thì bị nghe thấy.
- Bị thấy: "Who's there?" Bu đứng yên, kêu "Meow." Bóng: "Oh. Just a cat." Lần thứ hai cùng một chỗ thì bóng đi sang chỗ nấp trước đó và **nói lại phần đó**. Không thua.
- Nghe được chữ nào thì chữ đó điền vào bản ghi trong góc.

Xong cuộc gọi, điền bốn chỗ trống bằng điều đã nghe: **theatre**, **back door**, **nine**, **candles**. Thiếu chữ nào thì nghe lại đúng đoạn đó. Rồi ghép: "The caller told somebody **not to tell** Bu."

**Móc:** Bu: "They all know! The whole street is in this together!" Đồng hồ nhà hát chỉ 8:58, cửa sau hé sáng.

**Kết:** Đã biết: ai đã mang gói hàng đi, và lời khai nào sai. Chưa biết: vì sao cả xóm giấu Bu. Tiếp theo: nhà hát, cửa sau, 9 giờ.

---

## Lời mới cần giọng

Mọi câu thoại trong tài liệu này chưa có trong `voices.json`, trừ câu ghép sai, chữ trên giấy tờ và tin nhắn của tiệm (chỉ đọc). Agent liệt kê đúng câu cuối cùng trong PR, kèm người nói. Điều phối đọc soát rồi tạo một lần.

## Kiểm thử mỗi chương

- Hàm thuần có test: luật của kiểu chơi mới, mọi đáp án được nhận và bị từ chối, lưu và tải lại, không trạng thái nào kẹt. Chương 4 chạy đủ ba thủ phạm.
- Trình duyệt, phím thật: chơi từ phim tới màn kết một lần đúng hết, một lần sai mọi chỗ có thể sai; thu nhỏ cửa sổ; giảm chuyển động; tắt tính giờ.
- Ghi vào PR: thời gian chơi từng đoạn, lần chờ lâu nhất, tốc độ khung hình và máy đo, ảnh chụp mỗi đoạn, điều chưa kiểm, **và chỗ nào chơi thử thấy chán nhất**.

## Không làm

Boss, đổi màn Nam, mic, điện thoại, lưu trên máy chủ, ảnh mới, gọi Polly.
