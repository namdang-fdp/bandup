# BAND-148: Khu phố đi lại được, nhiệm vụ làm thử "Hỏi cung Nam"

Trạng thái: owner duyệt hướng làm và cách phân phối nội dung ngày 31/12/2026. Thay phần **cách chơi** của [bản thiết kế đầu](2026-12-31-band-148-detective-map-design.md). Truyện, bài học, manh mối và ba thủ phạm trong [kịch bản 14 màn](2026-12-31-band-148-detective-map-levels.md) giữ nguyên.

## Vì sao đổi

Owner chơi bản đầu và nói: giống đọc truyện, chán. Bu đứng yên, việc duy nhất là trả lời câu hỏi trong khung bên phải.

Bản mới là game khám phá 3D: người chơi điều khiển Bu trong một khu phố ban đêm. **Hiểu và nói đúng tiếng Anh là cách để đi tiếp.** Không có màn hình câu hỏi.

## Mục đích của bản làm thử

Trả lời một câu: vừa học ngữ pháp vừa chơi có vui không? Chỉ làm một nhiệm vụ, dài 8 đến 12 phút, trên máy tính. Owner chơi thấy vui thì mới làm cả map.

## Đã cân nhắc

| Cách | Vì sao |
|---|---|
| **Three.js, dùng lại máy của Con hẻm (chọn)** | Đi, chạy, va chạm, nét mực, nhà cửa, người và âm thanh đã có và đang chạy thật |
| Godot | Làm lại những thứ trên, và phải nối riêng với chữ, tài khoản và dữ liệu học |
| Cho Bu đi lại trong tranh 2D có sẵn | Rẻ hơn nhưng cảnh hẹp, không có gì để khám phá |

## Cả map: 14 bài thành 5 chương

Để người làm hiểu nhiệm vụ này nằm ở đâu. **Chỉ làm bài 3 ở bản này.**

| Chương | Bài cũ | Việc trong game |
|---|---|---|
| 1. Gói hàng mất | 1, 2 | Tìm chỗ có sóng để nhắn tin, tìm góc chụp của ảnh, ra tiệm tra đơn và cân hộp |
| 2. Ba nghi phạm | **3**, 4, 5 | Hỏi Nam rồi rượt theo, tìm người theo lời tả, tới ghi âm ba lời khai |
| 3. Cả xóm giấu gì | 6, 7, 8, 9 | Đưa lời giữa mọi người, kiểm chứng tin đồn, trả lời thư của Lan |
| 4. Lật lời khai | 10, 11, 12 | Tìm giấy tờ, dựng lại cảnh 8:10, nấp nghe cuộc gọi |
| 5. Nhà hát, 9 giờ | 13, 14 | Gặp Tom, đấu và rượt Cáo Bẫy |

## Nhiệm vụ

8:25 tối, đang mưa. Bốn đoạn nối liền nhau, không có màn hình chờ ở giữa.

### 1. Lần theo dấu (khoảng 2 phút)

- Bắt đầu ở thềm nhà Bu. Trong 5 giây đầu người chơi đã đi được. Bu nói một câu: "Muddy footprints! Somebody walked this way."
- Bật đèn pin thì thấy dấu giày bùn. Dấu nằm dưới mái hiên, chỗ mưa không tới. Tắt đèn thì gần như không thấy.
- Dấu giày dừng ở vết bánh xe máy. Cạnh đó có phiếu giao hàng bị rơi, nhặt được: "Delivered 8:05 p.m. Driver: Nam. Shop: behind the blue gate, next to the noodle stall."
- Trên phố có ba cánh cổng: xanh dương cạnh quán mì, xanh dương cạnh tiệm hoa, xanh lá cạnh quán mì. Người chơi phải đọc phiếu mới biết cổng nào.
- Gõ nhầm cổng: chó sủa, cửa sổ sáng, có tiếng người: "Not here! Read it again." Không mất gì, thử lại ngay.

Dấu giày và phiếu chỉ cho biết Nam đã giao hàng và tiệm ở đâu. Chúng **không** được làm Nam giống thủ phạm hơn hai người kia.

### 2. Lục soát tiệm và hỏi Nam (4 đến 6 phút)

Nam vừa dọn hàng vừa trả lời, đi qua lại giữa kệ, quầy và xe. Người chơi vẫn đi lại được trong lúc nói chuyện.

Mỗi câu hỏi mở ra từ **một món đồ tìm được**. Năm câu đầu làm theo thứ tự nào cũng được, câu 6 mở khi xong cả năm.

| Món đồ trong tiệm | Câu hỏi (đáp án) | Nam trả lời |
|---|---|---|
| Đồng hồ treo tường | What time did you arrive? | At five past eight. |
| Cái chuông trên quầy | Did you ring the bell? | Yes. Nobody answered. |
| Bản đồ có ghim khách hàng | Could you tell me where you went after that? | To my next customer, across town. |
| Ảnh giao hàng trên điện thoại ở quầy | You left the parcel at the door, **didn't you**? | Yes, I did. I swear. |
| Cuộn băng dính | It wasn't open, **was it**? | No! Of course not. |
| Dải ruy băng thò ra khỏi ba lô vàng | You haven't told me everything, **have you**? | I... I have to go. Sorry. |

Cách hỏi:
- Tới gần món đồ thì nó sáng viền. Bấm E: Bu cầm lên xem, các mảnh chữ hiện thành một thanh thấp ở cạnh dưới. Bấm chuột vào mảnh, hoặc phím số. Cảnh vẫn thấy rõ ở trên.
- Ghép xong bấm Enter để hỏi. Bu nói câu vừa ghép.
- **Sai thì Nam phản ứng như người thật**, không hiện chữ "Sai". Nam nhắc lại cho đúng ý hoặc hiểu lầm, rồi người chơi ghép lại:

| Câu | Ghép sai | Nam |
|---|---|---|
| 1, 2 | sai thứ tự | "Sorry? What about the time?" / "Sorry? What about the bell?" |
| 3 | "...where did you go" | "You want to know where I **went**?" |
| 4 | don't you | "Don't I what? I leave parcels at a lot of doors." |
| 4 | did you | "I did! Why do you say I didn't?" |
| 5 | wasn't it | "Wasn't it what? Who told you it was open?" |
| 5 | is it | "Now? I don't know. I haven't got it!" |
| 6 | haven't you | "Haven't I what?" |
| 6 | did you | "Did I what? You're confusing me." |

- Sai hai lần ở một câu: sổ tay nhấp nháy, mở đúng trang giải thích.
- Trả lời đúng thì tiệm thay đổi: Nam dừng tay, quay lại nhìn, làm rơi đồ, lúng túng dần qua nét mặt và dáng. Câu 5 làm Nam giấu ba lô ra sau.

### 3. Rượt theo Nam (khoảng 1 phút)

- Sau câu 6 Nam chạy ra cửa sau. Không có bảng thông báo, người chơi chạy theo ngay.
- Có vũng nước làm chậm, thùng hàng phải nhảy qua, dây đồ phơi phải tránh.
- Ba ngã rẽ. Nam khuất khỏi tầm mắt, một người trong xóm gọi với:
  1. "He ran past the noodle stall, not under the lights!"
  2. "He turned left after the red scooter!"
  3. "He didn't go up the stairs. He went through the gate!"
- Câu gọi có tiếng và chữ, gọi lại nếu người chơi đứng chờ. Rẽ nhầm là một ngõ cụt ngắn, quay ra mất vài giây.
- Không thua hẳn được. Bị bỏ xa thì Nam dừng thở và cuộc rượt nối lại.

### 4. Kết (khoảng 1 phút)

- Bắt kịp Nam ở quán mì, dưới mái hiên. Nam: "I told you! I really have to go." rồi liếc về phía nhà hát đang sáng đèn ở xa và phóng xe đi.
- Bu: "Why did he look at the theatre when he said that?"
- Manh mối "Lời của Nam" vào sổ tay. Hiện kết quả ngắn: thời gian, số món tìm được, câu nào phải hỏi lại, nút chơi lại.

## Điều khiển

| Phím | Việc |
|---|---|
| WASD hoặc mũi tên | Đi, theo hướng nhìn của camera |
| Shift, Space | Chạy, nhảy |
| E | Nhặt, xem, mở, nói chuyện |
| F | Đèn pin |
| N | Sổ tay |
| Esc | Đóng hoặc tạm dừng |

- Chuột ẩn khi Bu đang đi, hiện lại ngay khi nhúc nhích chuột hoặc khi có chữ, nút để bấm. Không khóa chuột.
- Camera chéo từ trên xuống, đi theo Bu, góc cố định, lăn chuột để gần xa trong một khoảng nhỏ.
- **Nhà không bao giờ che Bu.** Dựng phố theo góc camera: phía gần thấp, phía xa cao. Chỗ còn che thì làm mờ.
- Vào tiệm thì mái và tường gần biến đi, không đổi trang.
- Mỗi phím chỉ dạy một lần, đúng lúc cần, bằng một nhãn nhỏ cạnh món đồ.

## Sổ tay

Trang manh mối và trang ngữ pháp. Nội dung ngữ pháp lấy từ phần giải thích có sẵn của bài 3, song ngữ. Mở sổ thì game dừng.

Không giải thích ngữ pháp trước khi chơi. Chạm vào lời thoại để xem nghĩa tiếng Việt, như bản đầu.

## Hình

- Nét mực, bóng đổ và bảng màu của Con hẻm, chỉnh sang đêm mưa: đèn lồng, cửa sổ vàng, mặt đường ướt có ánh đèn, mưa, đèn pin hình nón. Tranh `canh-tiem-giao-hang` và đảo là mẫu màu và không khí.
- **Bu 3D** dựng bằng code, nhận ra ngay là Bu: trắng, một tai trắng một tai hồng, má hồng, mũi tim. Có dáng đứng, đi, chạy, nhảy, cầm đồ, ngạc nhiên, nghĩ. Chưa đội mũ thám tử, vì mũ nằm trong gói hàng bị mất.
- **Nam 3D** theo tranh: áo khoác xanh có sọc trắng, mũ bảo hiểm sọc có kính, ba lô vàng. Mặt đổi được giữa bình tĩnh, bực, lúng túng.
- Người bán mì và hai người hàng xóm dùng bộ người có sẵn.
- Khu phố nhỏ mà đầy: có chỗ để ghé ngoài đường chính, ít nhất năm thứ phản ứng khi chạm vào hay bấm E (mèo, chuông gió, máy bán nước, vũng nước, radio).

## Tiếng

- Dùng lại file giọng đã có. Câu mới tạo bằng script Polly sẵn có, `ap-south-1`. Tổng cả BAND-148 không quá 10.000 ký tự; đã dùng 6.099.
- Câu người chơi ghép sai thì chỉ hiện chữ trong bong bóng của Bu, không tạo giọng.
- Mưa, bước chân, chó sủa, cổng, chuông, nhạc lúc rượt: Web Audio. Có nút tắt tiếng.

## Kỹ thuật

- Đường dẫn mới `/journey/detective-town/street`, cùng luật vào như trang cũ. Trang cũ để nguyên cho tới khi owner chọn; đừng sửa hay xóa.
- Code ở `frontend/src/features/journey/street`. Import phần dùng chung từ `features/town/engine` và `features/town/kit`, không chép. Cần thêm tham số vào đó thì được, nhưng Con hẻm phải giữ nguyên hình và cách chơi, test cũ vẫn qua.
- Luật chơi (đoạn đang ở, món đã tìm, chấm câu ghép, ngã rẽ) là hàm thuần, tách khỏi phần vẽ. Lời thoại, câu hỏi và vị trí đồ là dữ liệu có kiểu, để chương sau chỉ thêm dữ liệu.
- Không thêm thư viện, không gọi AI, không đổi backend. Tiến độ lưu `localStorage` với khóa riêng.
- Chữ giao diện vào `messages` (vi, en).
- `prefers-reduced-motion`: bỏ rung camera, bớt mưa và nhấp nháy.
- Màn hình nhỏ hoặc không có WebGL: hiện một câu nói game cần máy tính, kèm nút quay lại. Chưa làm điều khiển cảm ứng.

## Thứ tự làm

1. **Hình khối trước:** phố bằng hộp trơn, Bu tạm, chơi được từ đầu tới cuối. Tự chơi, sửa chỗ chán, chỗ dài, chỗ lạc.
2. Thay hình thật, nhân vật, ánh sáng.
3. Tiếng, chuyển động nhỏ, phản ứng của đồ vật.

Không trau chuốt hình khi bước 1 chưa chơi trôi.

## Thế nào là đạt

- Không có lúc nào quá 10 giây mà người chơi chỉ đọc hay chờ. Mỗi lần nói tối đa hai câu.
- Thanh chữ cao không quá một phần tư màn hình.
- Không đọc phiếu, hoặc không hiểu lời gọi, thì không đi thẳng tới đích được trừ khi đoán.
- Có thứ để làm hay chạm vào trong tầm nhìn ở mọi chỗ trên phố.
- 60 khung hình mỗi giây trên máy của owner ở 1440 × 900. Ghi dung lượng tải lần đầu vào PR.

## Kiểm thử

- Hàm thuần: thứ tự các đoạn, sáu câu với mọi cách ghép sai trong bảng, câu 6 chỉ mở sau năm câu, ngã rẽ, lưu và tải lại giữa chừng.
- Bản đồ: mọi món đồ và cổng đều đi tới được, không có khe kẹt (dùng cách kiểm của Con hẻm).
- Trong trình duyệt, bằng phím thật, không dịch chuyển Bu bằng code: chơi hết từ đầu tới cuối, gõ nhầm cổng, sai mỗi câu một lần, rẽ nhầm cả ba ngã, tải lại giữa chừng, tắt tiếng, giảm chuyển động.
- Con hẻm: vào thử, đi lại bình thường.

## Vòng sửa 1: người chơi phải hiểu truyện

Owner chơi bản đầu của khu phố và không hiểu cốt truyện. Nguyên nhân: game mở ra khi Bu đã đứng ở cửa. Không chỗ nào nói gói hàng là gì, vì sao phải tìm Nam, và chuyện gì đã rõ sau khi Nam chạy.

**Mức phải đạt:** người chưa biết gì, xem xong mở đầu thì trả lời được "Bu mất gì, và ai đáng nghi". Ở bất kỳ lúc nào cũng trả lời được "tôi đang làm gì, vì sao".

### Mở đầu: đoạn phim ngắn, khoảng 35 giây, bấm để bỏ qua được

Owner muốn kể như intro của game. Dùng bốn tranh và lời đã thu của bản đầu, tự chạy, không phải bấm từng câu:

1. `room`: điện thoại kêu, "Your parcel has been delivered. 8:05 p.m." Bu: "It's here! My birthday present is here!"
2. `doorstep`: tiếng cửa mở, mưa to dần. "But... where is it?"
3. `footprint`: dấu giày và lá bài úp. "Somebody was here before me."
4. `silhouettes`: ba bóng người lần lượt sáng lên. "One of them isn't telling the truth. Will you help me work it out?"

- Mỗi tranh có camera lướt chậm, lớp trước sau trôi lệch nhau, mưa và ánh đèn động. Nhạc nền nhỏ bằng Web Audio, dừng hẳn ở câu "where is it?".
- Cảnh cuối hiện tên chương, rồi chuyển thẳng vào khu phố: camera thấp sau lưng Bu, thấy nhà hát sáng đèn cuối phố, rồi bay lên góc chơi. Bu: "Muddy footprints! Somebody walked this way." Người chơi điều khiển được ngay khi camera dừng.
- Lá bài có sẵn trong sổ tay. Chơi lại thì bỏ qua đoạn phim; xem lại được từ menu tạm dừng.
- Giảm chuyển động: tranh đứng yên, vẫn đủ lời.
- Viết sao cho các chương sau dùng lại được: chỉ thay tranh và lời.

### Góc nhìn: giữ góc thứ ba

Lúc đi lại giữ camera chéo từ trên như hiện nay. Khi hỏi Nam thì camera hạ thấp và lại gần để thấy mặt hai người, hỏi xong trở lại. Không làm góc thứ nhất.

### Mục tiêu luôn hiện

Ở giữa cạnh trên: dòng nhỏ là vụ án, dòng to là việc đang làm. Đổi việc thì nhấp nháy một lần. Theo ngôn ngữ giao diện.

Vụ án: **Tìm quà sinh nhật của Bu**

| Lúc | Việc đang làm |
|---|---|
| Mới ra cửa | Đi theo dấu giày bùn |
| Sau khi nhặt phiếu | Tìm tiệm của Nam, người giao gói quà |
| Trong tiệm | Hỏi Nam chuyện lúc 8:05 · 0/5 |
| Xong năm câu | Hỏi Nam đang giấu gì trong ba lô |
| Rượt | Nam bỏ chạy. Đuổi theo! |

Thay cho nhãn "Đã hỏi n/6".

### Lời nối truyện

- Nhặt phiếu xong, Bu: "Nam brought my parcel. Maybe he saw something!"
- Vào tiệm, Bu nói trước: "Nam, my parcel is gone. You brought it at 8:05, right?" rồi mới tới "Me? I only deliver parcels..."
- Thanh ghép chữ ghi **lý do** muốn hỏi, không chỉ ghi câu cần hỏi. Ví dụ cái chuông: "Bu không nghe chuông. Hỏi xem Nam có bấm không."
- Nam phóng xe đi, Bu nhìn nhà hát: "Why did he look at the theatre when he said that?" rồi câu có sẵn của bài 1: "Nobody has used that theatre for years. So why are the lights on?" Camera cho thấy nhà hát trong lúc này.

### Dòng thời gian trong sổ tay

Thay danh sách lời Nam. Mỗi câu hỏi đúng điền một mốc, và mốc mới bay vào sổ tay để người chơi thấy vụ án rõ dần:

- 8:05 Nam tới nhà Bu, bấm chuông, không ai ra
- 8:05 Nam để gói hàng ở cửa, hộp còn dán kín
- Sau đó Nam đi giao cho khách ở bên kia thành phố
- **8:05 đến 8:20: ai đã lấy gói hàng?**
- 8:20 Bu mở cửa, bậc thềm trống

Đây là **lời Nam kể**, ghi rõ như vậy, vì lời đó có thể sai.

### Màn kết

Tựa: "Vụ án tới đâu rồi?". Ba phần theo thứ tự: **Đã biết** (Nam kể gì), **Chưa biết** (ai lấy gói hàng, vì sao Nam nhìn nhà hát và giấu ruy băng), **Người cần hỏi tiếp** (cô Hoa và chú Tư, hai người cũng ở gần nhà Bu tối nay). Thời gian và câu phải hỏi lại nằm nhỏ ở dưới.

### Nghĩa tiếng Việt

- Lời truyện hiện nghĩa tiếng Việt ngay dưới câu tiếng Anh. Phím T hoặc nút để tắt, nhớ lựa chọn.
- Phiếu giao hàng và lời hàng xóm gọi lúc rượt chỉ có tiếng Anh, vì đó là câu đố. Đi đúng rồi mới hiện nghĩa.
- Bong bóng ở lại đủ lâu để đọc cả hai dòng.

### Đồ vật rõ và chi tiết hơn

Owner thấy hình đẹp nhưng đồ vật còn hơi mờ và đơn giản.

- **Nét:** xem lại độ phân giải khi vẽ (đang giới hạn 1 đến 1,25), độ dày và độ run của nét mực ở vật nhỏ. Vật nhỏ phải có viền gọn, không răng cưa hay nhòe. Tốc độ vẫn 60 khung hình mỗi giây ở 1440 × 900 và ở cửa sổ toàn màn hình của owner (khoảng 1920 × 890).
- **Chi tiết:** ưu tiên thứ người chơi nhìn gần: sáu món trong tiệm, quầy, thùng hàng (nhãn, băng dính), ba cánh cổng, xe máy, quán mì (tô, đũa, hơi nóng), phiếu, dấu giày. Đồng hồ có vạch và kim, bản đồ có đường và ghim, điện thoại thấy được ảnh gói hàng.
- Nhà ở xa giữ như cũ. Không đổi phong cách.

### Lỗi sửa cùng lúc

- Thu nhỏ cửa sổ, kể cả khi hệ thống tự xếp cửa sổ, làm game tắt hẳn rồi Bu quay lại chỗ bắt đầu. Phải tạm dừng và che bằng thông báo "Mở cửa sổ rộng hơn để chơi tiếp", mở rộng lại thì chơi tiếp đúng chỗ.
- Đồng hồ trong tiệm chỉ 7 giờ. Phải là 8 giờ 25.

### Kiểm lại

- Chơi lại từ đầu, chụp màn hình từng cảnh mở đầu, lúc vừa điều khiển được, lúc vào tiệm, lúc rượt và lúc kết. Chỉ nhìn ảnh phải trả lời được: Bu mất gì, đang làm gì, vì sao.
- Không câu nào làm Nam giống thủ phạm hơn hai người kia.
- Không quá 10 giây chỉ đọc hay chờ, trừ đoạn phim mở đầu.

## Vòng sửa 2: lục đồ lúc Nam không nhìn

Owner chơi vòng 1: truyện dễ hiểu, đoạn rượt vui, đoạn trong tiệm hơi chán. Lý do: sáu món chơi y như nhau (đi tới, bấm E, ghép câu) và Nam không gây chút áp lực nào. Owner duyệt hướng dưới đây ngày 31/12/2026. Phần này **thay cách chơi của mục "2. Lục soát tiệm và hỏi Nam"**. Sáu câu hỏi, đáp án, câu trả lời và phản ứng khi ghép sai giữ nguyên. Đoạn lần dấu, đoạn rượt và màn kết không đổi.

**Mức phải đạt:** người chơi thấy hồi hộp khi Nam sắp quay lại, và thấy câu tiếng Anh vừa cứu mình.

### Một lượt

1. Nam đi làm việc quanh tiệm. Lúc Nam quay lưng, Bu tới một món và **giữ E** để lục, khoảng 2 giây. Có vòng tròn đầy dần. Thả tay thì phần đã lục vẫn còn.
2. Lục xong thì Nam quay lại: "Hey! What are you doing?" Cảnh chậm lại, camera tới gần, thanh ghép chữ của món đó hiện ra. Người chơi hỏi một câu để khỏi lộ.
3. Hỏi đúng: Nam trả lời, mốc mới vào sổ tay, bớt một mức nghi. Hỏi sai: Nam phản ứng như bảng cũ, thêm một mức nghi, ghép lại được ngay.
4. Đang giữ E mà Nam nhìn thấy: thêm một mức nghi, món đó lục lại từ đầu, chưa hiện câu hỏi. Đứng hay đi lại trước mặt Nam mà không đụng đồ thì không sao.

### Nam

- Ba trạng thái, nhìn dáng là biết: **làm việc** (quay lưng, 4 đến 6 giây), **sắp quay lại** (khoảng 1 giây: dừng tay, có dấu hỏi trên đầu và một tiếng nhạc ngắn), **nhìn quanh** (khoảng 2 giây).
- Quay lưng chiếm ít nhất nửa thời gian. Không lúc nào người chơi phải đợi quá 6 giây.
- **Trước khi đổi chỗ, Nam lẩm bẩm mình sắp đi đâu.** Hiểu câu đó thì biết món nào sắp trống. Lời chỉ có tiếng Anh, tới nơi rồi mới hiện nghĩa:
  - "I need a box from the shelf."
  - "Where's my pen? On the counter, maybe."
  - "This one goes by the door."
- Thứ tự các chỗ thay đổi, không lặp một vòng cố định.

### Mức nghi

- Ba mức, hiện bằng ba con mắt nhỏ cạnh Nam và bằng nét mặt. Không dùng thanh máu hay chữ "Sai".
- Đủ ba: "That's enough. Out, please! I'm working." Bu đứng ngoài sân, cửa vẫn mở, vào lại được ngay. Mức nghi về 0, món đã xong vẫn giữ. Không có màn hình thua.

### Mỗi món một kiểu

| Món | Khác ở chỗ |
|---|---|
| Cái chuông | Đụng vào là kêu, Nam quay lại ngay, không cần giữ E. Sau khi hỏi xong, chuông thành **mồi nhử**: bấm thì Nam nói "Coming!" và tới quầy khoảng 6 giây |
| Ảnh trên điện thoại | Màn hình sáng lên trong lúc lục, Nam ở gần thì để ý sớm hơn |
| Cuộn băng dính | Kéo băng dính có tiếng. Giữ E liền một hơi thì Nam nghe thấy, phải kéo từng đoạn ngắn |
| Đồng hồ | Treo cao sau quầy. Phải đẩy một thùng hàng tới, một quãng ngắn, rồi đứng lên |
| Bản đồ | Nằm sau quầy, trên đường Nam hay đi. Phải chọn đúng lúc |
| Ba lô (cuối cùng) | Nam để ba lô ở góc và đứng canh. Bấm chuông dụ Nam ra quầy, tới lục ba lô, thấy dải ruy băng, hỏi câu 6. Nam bỏ chạy như cũ |

Năm món đầu vẫn làm theo thứ tự nào cũng được. Chỉ dẫn duy nhất về chuông lúc cuối: Bu nói "He won't leave that bag. How can I make him move?" và viền chuông nhấp nháy.

### Thời gian để ghép câu

- Vòng thời gian quanh thanh chữ: 25 giây cho câu ghép nhiều mảnh, 15 giây cho câu hỏi đuôi. Câu đầu tiên trong tiệm không tính giờ.
- Hết giờ: thêm một mức nghi, một lần duy nhất, rồi ghép tiếp không tính giờ.
- Trong lúc ghép, mức nghi không tăng vì lý do nào khác. Menu tạm dừng có nút **Không tính giờ**, nhớ lựa chọn.

### Lời mới và mục tiêu

- Vào tiệm, sau hai câu chào, Nam: "Don't touch anything, please!" Bu: "He won't let me look. I'll wait until he turns around."
- Việc đang làm trên cùng: "Lục đồ lúc Nam quay lưng · 2/5". Lúc bị hỏi: "Hỏi ngay một câu để khỏi lộ!". Món cuối: "Tìm cách lục ba lô của Nam".
- Nhãn dạy phím "Giữ E" chỉ hiện ở món đầu tiên.
- Nam nóng ruột vì vội và vì có chuyện riêng, không vì có tội. Không câu mới nào làm Nam giống thủ phạm hơn hai người kia.

### Giọng của Bu

Owner chọn **Olivia** (Polly, neural, `ap-south-1`) thay cho Ivy. Tạo lại mọi câu của Bu một lần (61 câu, 2.970 ký tự), kể cả ở bản đầu, để Bu chỉ có một giọng. Các file cũ không dùng nữa thì xóa.

**Mỗi câu chỉ gọi Polly một lần, lúc làm game.** File nằm trong repo, lúc chơi không gọi Polly. Tổng cả BAND-148 nâng lên tối đa 12.000 ký tự, đã dùng 7.020.

### Thứ tự làm

1. Trạng thái của Nam, giữ E, mức nghi, bị mời ra. Chơi thử bằng một món. Chưa hồi hộp thì chỉnh thời gian trước khi làm tiếp.
2. Sáu kiểu món, chuông làm mồi nhử.
3. Lời mới, giọng Olivia, tiếng động, hình.

### Kiểm lại

- Hàm thuần có test: trạng thái và lúc quay lại, giữ E bị cắt ngang, mức nghi lên xuống, đủ ba thì ra ngoài mà không mất món, hết giờ chỉ phạt một lần, câu 6 chỉ mở sau năm câu, lưu và tải lại giữa chừng. Bản lưu của vòng 1 vẫn mở được.
- Trình duyệt, phím thật: chơi hết từ đầu tới cuối; bị bắt lúc đang lục từng món; bị mời ra rồi vào lại; hết giờ; dụ bằng chuông; tắt tính giờ; giảm chuyển động.
- Đo và ghi vào PR: thời gian ở trong tiệm (mong 3 đến 5 phút), lần đợi lâu nhất, tốc độ khung hình.
- Không thể kẹt: ở mọi trạng thái đều có việc làm được.

## Khuôn của một map: chơi, học, rồi boss (chưa làm ở vòng này)

Owner chốt ngày 31/12/2026. Năm chương 3D giữ nguyên như bảng "14 bài thành 5 chương". Sau mỗi chương, trừ chương boss, thêm **một bài học ngắn lấy thẳng từ cái vừa chơi**. Chơi trước, học sau.

Chơi 1 → Học 1 → Chơi 2 → Học 2 → Chơi 3 → Học 3 → Chơi 4 → Học 4 → Boss. Chín chỗ trên bản đồ.

| Bài học | Lấy từ chương vừa chơi |
|---|---|
| Học 1 | Từ và cụm từ gọi điện, nhắn tin, báo mất hàng; formal và informal |
| Học 2 | Câu hỏi, câu hỏi lịch sự, câu hỏi đuôi; who, which, that, where, whose |
| Học 3 | Câu tường thuật, tường thuật câu hỏi và yêu cầu; thư khiếu nại |
| Học 4 | must have, can't have, might have + V3 |

- Ví dụ trong bài là câu người chơi đã nói hoặc đã nghe trong chương, ưu tiên câu họ từng ghép sai. Có 6 đến 8 từ đã gặp.
- Bài học dài khoảng 3 đến 5 phút, có luyện, không phải một trang chữ để đọc.
- Trên bản đồ, ba loại chỗ khác nhau cả **màu, hình và biểu tượng**, không chỉ khác màu: màn chơi là nút tròn hồng có tay cầm, bài học là trang sách màu kem viền xanh, boss là hình thoi đỏ sẫm to hơn, có quầng sáng. Giảm chuyển động thì đứng yên.

## Không làm

Bốn chương còn lại, mic, điện thoại, lưu trên máy chủ, thay bản đồ đảo, hai nghi phạm kia, chọn thủ phạm.
