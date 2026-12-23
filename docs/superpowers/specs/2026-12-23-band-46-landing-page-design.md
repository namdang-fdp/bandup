# BAND-46: Trang giới thiệu "Leo hẻm"

**Owner đã duyệt giao diện, còn chờ thử 3D trên điện thoại thật** (2026-12-23) · [Kết quả đo](#kết-quả) · [Kế hoạch](../plans/2026-12-23-band-46-landing-page.md) · [Kaneo BAND-46](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/c16qnrecg8o2ef8lwmbepity) · [Thiết kế v2](2026-12-19-bandup-v2-vstep-design.md) · [Design system](../../../design/system/README.md) · [Mẫu Main](../../../design/screens/Main.dc.html)

## Trang này làm gì

Khách mở `/` và hiểu ba điều: BandUp giúp ôn VSTEP, cách ôn là tự viết trước rồi mới xem câu hay hơn, và đề thi gồm những gì. Trang chỉ có một việc muốn khách làm: tạo tài khoản.

**Ý chính:** trong VSTEP có chữ "step", và nét cuối của logo vươn lên. Cả trang là một lần leo bậc thang: cuộn xuống là bước lên.

![Đoạn leo hẻm trong bản thử: chân dốc, bậc B1, và hai lúc đang leo](2026-12-23-band-46-direction-a.jpg)

Ảnh trên là bản thử owner đã chọn. Thanh A/B/C ở đáy chỉ có trong bản thử.

## Owner đã chốt

- Trang đẹp, hero có 3D, chuyển động mượt, tập trung vào nội dung.
- Chọn hướng A · Leo hẻm trong ba hướng đã dựng (2026-12-23).
- Góp ý lần 2, sau khi xem đủ năm phần (2026-12-23):
  - Trang chỉ giới thiệu, không bắt khách điền gì.
  - **Không hứa hẹn:** bỏ mọi chữ "sắp có", "mở dần", "đang xây". Có tính năng mới thì mới báo, bằng một dải tin. Điều này thay tiêu chí "tính năng chưa có ghi sắp có" trên Kaneo.
  - Tiêu đề có chữ lật, câu phụ tô nổi bốn kỹ năng, nút chính tạo động lực, cuối trang có chân trang thật.
  - Bỏ điểm trung bình trên thẻ, bỏ dòng "Dưới 4.0" và dòng nguồn ULIS.
- Góp ý lần 3 (2026-12-23):
  - **Ai cũng tạo tài khoản và dùng thử được.** Trang giữ nút đăng ký và cho Google tìm thấy.
  - **Điện thoại chạy 3D thật.** Đây là bản tạm: owner thử trên máy của mình rồi quyết giữ hay về ảnh tĩnh.
  - Chữ lật không đổi màu. Nút "Tạo tài khoản" trên menu màu hồng. Bỏ dòng "Câu ví dụ trên trang do BandUp soạn".
  - Ô ngôn ngữ dạng cờ của BAND-36.
- Góp ý lần 4, sau khi BAND-36 merge (2026-12-23):
  - **Đã đăng nhập thì góc phải là "Open Workspace"**, không bắt đăng nhập lại. Điện thoại cũng có nút này. Chữ giữ tiếng Anh ở cả hai ngôn ngữ, đúng như owner viết.

## Các phương án

**Hướng hình ảnh** (đã dựng cả ba để xem):

| | Hướng | Đánh giá |
|---|---|---|
| **A** | **Leo hẻm: cuộn là leo từ B1 lên C1, một câu tiếng Anh hay dần theo bậc** | Owner chọn. Ý tưởng nằm sẵn trong tên VSTEP |
| B | Một ngày trong hẻm: đi dọc phố từ sáng tới tối | Khoe tính năng rõ, nhưng tính năng nào cũng chưa có thật |
| C | Lát hẻm: chữ bên trái, mô hình xoay bên phải | Gần mẫu Main nhất, ít bất ngờ nhất |

**Phần dưới đoạn leo hẻm:**

| | Cách | Đánh giá |
|---|---|---|
| **1** | **Tiếp tục ý bậc thang ở mọi phần** | Đề xuất. Trang có một ý từ đầu tới cuối |
| 2 | Ghép bố cục mẫu Main vào dưới hero | Nhanh hơn, nhưng sáu thẻ đều nhau làm trang đứt mạch ngay sau hero |
| 3 | Trang ngắn, ba phần | Gọn, nhưng khách không thấy cách ôn khác gì chỗ khác |

**Đồ vật 3D của con dốc:** BAND-42 và BAND-43 đang làm bộ lắp ghép cho con hẻm. Chờ bộ đó thì trang này đứng lại vài task. Tôi dùng bộ đồ vật riêng đã viết trong bản thử, khoảng 580 dòng, và chấp nhận trùng một phần. Khi hẻm có bộ chính thức thì thay sau.

## Các phần của trang

```text
 1  Leo hẻm            hero, B1, B2, C1         trời sáng, hồng
 2  Bí từ nào, nhớ đó  4 mảnh giấy trên dây đèn  nền giấy
 3  Mỗi ngày một bậc   5 tấm xếp thành bậc       mỗi tấm một màu
 4  Một buổi thi       4 bậc dài theo số phút    nền giấy
 5  Bậc đầu tiên       chân dốc lúc lên đèn      trời chiều
    Chân trang         logo, link, chữ lớn       trời tối
```

### 1. Leo hẻm

Giữ như bản thử: cảnh đứng yên trên màn hình trong lúc cuộn, cô bé leo ba đoạn cầu thang, camera đi theo và nghỉ ở mỗi chiếu nghỉ. Chữ nằm trên nền trời, không đè lên nhà.

- **Tiêu đề có chữ lật:** "VSTEP, lên" đứng yên, phần sau lần lượt là "từng bậc", "B1", "B2", "C1". Hiệu ứng theo [flip-words](https://ui.aceternity.com/components/flip-words), viết lại bằng CSS nên không thêm thư viện. Trình đọc màn hình và công cụ tìm kiếm luôn nhận câu "VSTEP, lên từng bậc".
- **Câu phụ tô bốn chữ Nghe, Đọc, Viết, Nói,** mỗi chữ một màu kỹ năng của design system.
- **Hai nút, một nút nổi.** Nút hồng "Bắt đầu lên bậc" nói việc khách sẽ đạt được. "Xem cách học" là link chữ cho người chưa sẵn sàng. Nút "Tạo tài khoản" trên menu cùng màu hồng nhưng nhỏ hơn.
- **Dải tin** trên cùng báo một thứ mới đã dùng được, bấm vào là tới nơi. Không có gì mới thì không hiện.

Sửa hai chỗ so với bản thử:

- **Thẻ B1 thêm câu khách viết ban đầu**, có chữ "túi vải" tô vàng. Không có nó thì tiêu đề "Điền được từ còn thiếu" khó hiểu.
- **Màu tô đúng design system:** vàng cho từ vừa điền vào chỗ tiếng Việt, chàm cho cụm nâng bậc. Bản thử tô xanh hết, mà xanh là màu khen phần viết đúng.

### 2. Bí từ nào, nhớ từ đó

Khách vừa thấy chữ "túi vải" được điền ở bậc B1. Phần này kể tiếp chuyện của đúng từ đó, để cho thấy điểm khác của BandUp: học từ mình vừa bí, không học theo danh sách có sẵn.

```text
  ─●────────●────────●────────●─   dây đèn của con dốc
┌─────────┐┌─────────┐┌─────────┐┌─────────┐
│ Hôm nay ││ Nộp xong││ Ngày mai││ Tuần sau│
│ túi vải ││ a cloth ││ a cloth ││ câu mới,│
│         ││   bag   ││ b|      ││ tự viết │
└─────────┘└─────────┘└─────────┘└─────────┘
```

Cách làm theo [thiết kế v2](2026-12-19-bandup-v2-vstep-design.md): viết trộn tiếng Việt, AI điền chỗ trống, người học bấm lưu vào kho, rồi ôn lặp lại ngắt quãng theo từng chiều. **"Ngày mai" và "tuần sau" chỉ là minh hoạ,** vì v2 chưa chọn thuật toán ôn. Khi chọn rồi thì đối chiếu lại hai mốc này.

Khách chỉ đọc, không phải điền gì. Vàng là từ vừa được điền, xanh là từ khách tự viết đúng. Trên điện thoại bốn mảnh xếp dọc.

### 3. Mỗi ngày một bậc nhỏ

Năm tấm lớn. Cuộn tới đâu, tấm mới trượt lên đè tấm cũ và chừa lại một dải tên, nên cuối phần này có năm dải xếp thành bậc thang.

```text
┌ Từ vựng ─────────────────────────────┐
├ Nghe, Đọc ───────────────────────────┤
├ Viết ────────────────────────────────┤
├ Nói ─────────────────────────────────┤
│ Thi thử                              │
│ Thi thử như ngày thi       ┌───────┐ │
│ Đủ bốn kỹ năng, đúng giờ…  │ 38:12 │ │
│                            └───────┘ │
└──────────────────────────────────────┘
```

Mỗi tấm có một ý, một câu và một mảnh màn hình dựng bằng HTML theo mẫu Main. Màu lấy từ màu kỹ năng trong design system. Tấm thi thử màu mận, tĩnh, vì phòng thi không trang trí. Mảnh màn hình không hiện điểm số của ai.

### 4. Một buổi thi khoảng 172 phút

Bốn bậc thang, **bề ngang mỗi bậc đúng theo số phút**: Nghe khoảng 40, Đọc 60, Viết 60, Nói 12. Nhìn là thấy Nói rất ngắn. Trên điện thoại các bậc xếp dọc, thanh dài ngắn theo phút.

Bên dưới là cách quy điểm ra bậc. Số liệu lấy từ [thiết kế v2, mục 2](2026-12-19-bandup-v2-vstep-design.md), đã kiểm lại với [trang định dạng đề](https://vstep.vnu.edu.vn/test-format/) và [trang điểm](https://vstep.vnu.edu.vn/scores-levels/) của ULIS ngày 2026-12-23: số phút, số phần, số câu và mốc điểm đều khớp, và thông báo thi của ULIS ghi thi trên máy tính. Hai ý "trong một buổi" và "điểm trung bình bốn kỹ năng" vẫn lấy từ thiết kế v2. Không ghi số câu từng phần Nghe vì v2 còn để ngỏ.

### 5. Bậc đầu tiên ở ngay đây

Quay lại chân dốc, trời chiều, đèn vừa lên, cô bé đứng dưới biển "Ngõ Bậc Thang". Đây là ảnh tĩnh chụp từ cùng cảnh 3D, không chạy thêm một cảnh nữa. Có một nút hồng giống nút đầu trang.

**Chân trang** nối liền bên dưới, như con dốc lúc đã tối: logo và một câu giới thiệu, cột "Trang này", cột "Tài khoản", dòng bản quyền. Dưới cùng là chữ lớn "lên từng bậc" xếp thành ba bậc, Bu đứng vẫy ở bậc cao nhất. Không để link tới trang chưa có.

## Chữ trên trang

Bản nháp để owner sửa. Tiêu đề không quá hai dòng ở mọi cỡ màn hình.

| Chỗ | Tiếng Việt | English |
|---|---|---|
| Dải tin | **Mới** · Đặt bậc mục tiêu và ngày thi | **New** · Set your goal and exam date |
| Menu | Cách nhớ · Cách ôn · Đề thi · Đăng nhập · Tạo tài khoản | Your words · How it works · The exam · Sign in · Create an account |
| Tiêu đề chính | VSTEP, lên *từng bậc* → *B1* → *B2* → *C1* | VSTEP, step *by step* → *up to B1* → *up to B2* → *up to C1* |
| Câu phụ | Luyện đủ **Nghe Đọc Viết Nói**. Mỗi ngày một ít, rồi thi thử như ngày thi. | **Listening Reading Writing Speaking**. A little each day, then a full mock test. |
| Nút | Bắt đầu lên bậc · Xem cách học | Start climbing · See how it works |
| B1 | Điền được từ còn thiếu | Find the missing word |
| B2 | Nói được vì sao | Say why |
| C1 | Nói tự nhiên như đang nghĩ | Say it the way you think it |
| Phần 2 | **Bí từ nào, nhớ từ đó.** Từ bạn phải viết bằng tiếng Việt sẽ quay lại đúng lúc sắp quên. | **Miss a word once, then keep it.** The words you had to write in Vietnamese come back just before you forget them. |
| Hôm nay | Bí từ thì cứ viết tiếng Việt. | Missing a word? Write it in Vietnamese. |
| Nộp xong | Chỗ trống được điền, bạn lưu cụm từ vào kho. | The gap is filled. Save the phrase to your word bank. |
| Ngày mai | Gặp lại, lần này bạn tự gõ. | It comes back, and this time you type it. |
| Tuần sau | Câu mới, và bạn không bí nữa. | A new sentence, and nothing is missing. |
| Phần 3 | Mỗi ngày một bậc nhỏ | One small step a day |
| Từ vựng | **Nhớ cả hai chiều.** Nhìn từ để nhớ nghĩa, rồi nhìn nghĩa mà gõ ra từ. | **Remember it both ways.** See the word and recall the meaning. Then see the meaning and type the word. |
| Nghe, Đọc | **Luyện đúng phần đang yếu.** Làm từng phần của đề, chấm ngay, có giải thích đáp án. | **Practise your weak part.** One part at a time, marked at once, with the answers explained. |
| Viết | **Viết cùng đồng hồ.** Hai bài như đề thật. Nộp xong mới có nhận xét. | **Write against the clock.** Two tasks like the real test. Feedback comes after you submit. |
| Nói | **Trò chuyện với giám khảo AI.** Đủ ba phần. Điểm AI luôn ghi là ước tính. | **Talk to an AI examiner.** All three parts. AI scores are always marked as estimates. |
| Thi thử | **Thi thử như ngày thi.** Đủ bốn kỹ năng, đúng giờ. Xong bài mới xem điểm và bậc. | **Sit a full mock test.** Four skills, real timing. Your score and level come at the end. |
| Phần 4 | **Một buổi thi khoảng 172 phút.** Bốn kỹ năng, làm trên máy trong một buổi. Điểm trung bình bốn kỹ năng quyết định bậc của bạn. | **One exam, about 172 minutes.** Four skills, on a computer, in one sitting. Your average across the four skills decides your level. |
| Phần 5 | **Bậc đầu tiên ở ngay đây.** Chọn bậc bạn cần và ngày thi. Phần còn lại, mỗi ngày leo một ít. | **The first step is right here.** Pick the level you need and your exam date. After that, climb a little each day. |
| Chân trang | Ôn VSTEP B1, B2, C1, mỗi ngày một ít. | VSTEP practice for B1, B2 and C1, a little each day. |
| Bu | Hẹn gặp bạn ở bậc trên nhé! | See you one step up! |
| Tên trang | BandUp: ôn VSTEP, lên từng bậc | BandUp: VSTEP practice, step by step |
| Mô tả khi chia sẻ | Ôn VSTEP B1, B2, C1 mỗi ngày một ít: đủ Nghe, Đọc, Viết, Nói, từ vựng và thi thử. | Practise for VSTEP B1, B2 and C1 a little each day: Listening, Reading, Writing, Speaking, vocabulary and mock tests. |

**Câu mẫu, giống nhau ở cả hai ngôn ngữ giao diện.** Câu tiếng Anh luôn kèm bản dịch tiếng Việt, như quy tắc của sản phẩm.

| Chỗ | Câu | Dịch |
|---|---|---|
| Bạn viết | I usually bring *túi vải* to the market. | |
| B1 | I usually bring **a cloth bag** to the market. | Mình thường mang túi vải đi chợ. |
| B2 | I usually bring a cloth bag to **cut down on** single-use plastic. | Mình thường mang túi vải để hạn chế đồ nhựa dùng một lần. |
| C1 | I've **got into the habit of** carrying a cloth bag, which keeps a lot of plastic out of the bin. | Mình quen mang theo túi vải rồi, nhờ vậy đỡ vứt đi rất nhiều đồ nhựa. |
| Phần 2, tuần sau | Carrying **a cloth bag** saves a lot of plastic. | |

Biển hiệu trong cảnh 3D giữ nguyên ở cả hai ngôn ngữ.

### Lấy gì từ mẫu Main

- **Giữ:** menu, câu "túi vải", các mảnh màn hình nhỏ, cấu trúc đề thi, cách quy điểm, khối kêu gọi cuối trang.
- **Bỏ:** "miễn phí" (gói chưa chốt giá), "Xem đề mẫu" (chưa có đề), hàng dấu tích dưới nút, "5 phút mỗi ngày là đủ" (không có căn cứ), lưới sáu thẻ.

## Chuyển động

Học Apple ở chỗ chuyển động đi theo tay cuộn và luôn giải thích một điều, không trang trí.

| Chỗ | Chuyển động | Nói điều gì |
|---|---|---|
| Đoạn leo | Camera và cô bé đi theo cuộn, nghỉ ở mỗi bậc | Lên từng bậc một |
| Tiêu đề | Chữ sau "lên" lật lần lượt, dừng khi cuộn qua | Lên được tới đâu |
| Câu mẫu | Màu tô quét từ trái sang ở cụm mới | Bậc này hơn bậc trước ở đâu |
| Năm tấm | Tấm sau trượt lên đè tấm trước | Mỗi ngày thêm một bậc |
| Buổi thi | Bốn bậc dài ra tới đúng số phút, một lần | Phần nào dài, phần nào ngắn |
| Nút | Nhún xuống khi bấm | Đã nhận |

Trang không khoá hay sửa tốc độ cuộn của trình duyệt.

## Từng tình huống

| Tình huống | Khách thấy gì |
|---|---|
| Cửa sổ rộng từ 900, cao từ 600 | Ảnh tĩnh hiện trước, 3D tải sau rồi hiện đè lên |
| Điện thoại, máy tính bảng cầm dọc | Như trên. 3D lấy đúng khung hình của ảnh tĩnh nên không thấy giật lúc thay |
| Bật giảm chuyển động, tắt JavaScript, cửa sổ máy tính thấp dưới 600, hoặc điện thoại xoay ngang | Bốn chặng xếp dọc thành trang cuộn thường, mỗi chặng một ảnh. Năm tấm nằm nối tiếp |
| Điện thoại, máy tính bảng, hoặc cửa sổ thấp dưới 630 | Riêng năm tấm của phần 3 nằm nối tiếp, không xếp chồng |
| 3D lỗi, GPU bị ngắt, máy vẽ quá chậm, hoặc trình duyệt không có GPU | Dùng ảnh tĩnh, ảnh đổi theo từng bậc. Không có lời báo lỗi |
| Trình đọc màn hình | Đọc được cả bốn chặng dù chưa cuộn tới. Hình được bỏ qua vì chữ đã nói đủ |
| Chỉ dùng bàn phím | Tab không rơi vào nút đang ẩn. Viền chọn luôn thấy rõ |
| Cuộn qua đoạn leo hoặc ẩn tab | Ngừng vẽ 3D |
| Đã đăng nhập | Vẫn thấy trang này. Các nút đăng nhập và tạo tài khoản thành "Open Workspace" và dẫn tới `/account`, dải tin dẫn tới trang đặt mục tiêu. Trang chỉ xem có cookie phiên hay không, nên phiên đã hết mà cookie còn thì nút vẫn hiện, bấm vào mới tới trang đăng nhập. Chưa chuyển thẳng vì chưa có trang học |
| Đổi ngôn ngữ | Bấm lá cờ trong menu rồi chọn. Trang đổi tại chỗ, 3D vẫn chạy |

## Cách dựng

```mermaid
flowchart TD
    P[Trang chủ] --> M[marketing: chữ, ảnh, cuộn]
    M --> G{Máy chạy được 3D?}
    G -->|không| S[Ảnh tĩnh]
    G -->|có| H[town: cảnh con dốc]
    H -->|lỗi hoặc chậm| S
```

- **Ranh giới.** Mọi thứ 3D nằm trong `features/town/`, gồm con dốc và đồ vật của nó. `features/marketing/` chỉ gọi đúng một component mà town mở ra, không đụng vào `engine/`. Bản thử đang vi phạm quy tắc này của [README frontend](../../../frontend/README.md). Không sửa file `engine/` có sẵn, nên không vướng BAND-42. Cảnh con dốc dùng Three.js thuần, để cùng một mã vừa chạy trên trang vừa chụp ảnh tĩnh.
- **Trang chủ và gói 3D.** BAND-41 chốt trang chủ không nặng thêm vì 3D. Luật giữ nguyên ở chỗ đo được: HTML của `/` không nhắc tới gói 3D. Gói chỉ tải sau khi máy đạt đủ điều kiện. Đã kiểm trên bản thử, nên smoke test hiện có giữ được.
- **Ảnh tĩnh** chụp từ chính cảnh 3D bằng một lệnh nằm trong repo: bốn chặng, ảnh cuối trang và ảnh chia sẻ. Đổi cảnh thì chạy lại lệnh, không chụp tay.
- **Chữ** nằm trong `messages/`, nhưng chỉ gửi cho trang chủ. Hiện mọi trang đều nhận toàn bộ file chữ, nên phải tách phần `landing` ra.
- **Màu và font** dùng chung một bản với các màn BAND-36, thay vì chép thêm bản nữa.
- **Địa chỉ web** `https://bandup.dorriss.com` thêm vào `config/site.ts`, vì ảnh chia sẻ cần địa chỉ đầy đủ.
- **Giấy phép.** Cảnh 3D tự vẽ bằng code. Font Baloo 2 và Nunito theo SIL OFL. Icon Lucide. Logo và Bu lấy từ `design/`. Không dùng ảnh hay âm thanh của người khác.
- **Bản thử** (`marketing/lab/`, `(public)/lab/`, `public/lab/`) xoá hết, không vào commit nào.

## Không làm

- Âm thanh, đi lại tự do trong cảnh, link tới `/alley`.
- Ô cho khách viết thử, dù có AI hay không.
- Chuyển người đã đăng nhập sang trang khác.
- Đo lượt xem, cookie quảng cáo, form nhận email.
- Lời khen, số người dùng, logo đối tác.
- Giao diện tối.

## Nghiệm thu

| Yêu cầu trên Kaneo | Bằng chứng |
|---|---|
| Owner duyệt trên máy tính và điện thoại thật | Owner tự xem hai lần: khi đủ năm phần, và trước khi merge |
| Lighthouse di động: Performance từ 85, Accessibility từ 95, LCP dưới 2,5 giây | Đo ba lần trên bản build, lấy số giữa. Bản thử đạt 100, 100 và 0,9 giây, nhưng mới có hero và đo trên localhost |
| Không làm nặng trang khác | So JavaScript và HTML của `/auth/login` trước và sau |
| 3D mượt | GPU mỗi khung ở 1920x1080 khi cuộn: p95 dưới 12 ms trên máy owner. Điện thoại: owner thử trên máy thật |
| Đủ vi và en | Test hai file cùng khoá có sẵn. Xem cả hai ngôn ngữ ở 360, 820 và 1440 |
| Dùng được bằng bàn phím và khi giảm chuyển động | Đi hết trang bằng Tab. Thử từng dòng trong bảng "Từng tình huống" |
| Có title, description, ảnh chia sẻ | Smoke test kiểm thẻ trong HTML ở cả hai ngôn ngữ |
| Không hứa tính năng chưa có (owner đổi từ tiêu chí ghi "Sắp có") | Test: trang không có chữ nào hứa trước, ở cả hai ngôn ngữ |
| Kiểm tra xanh | `lint`, `check-types`, `test`, `build`, `test:smoke` |

Thêm unit test cho phần dễ sai: vị trí cuộn ra chặng nào, cô bé đứng đúng mặt bậc, điều kiện bật 3D, chữ lật đổi đúng lượt và đứng yên khi giảm chuyển động.

## Kết quả

Đo ngày 2026-12-23 trên máy owner, qua localhost. Lighthouse, độ nặng, đăng nhập, bàn phím và các tình huống đo lại sau khi rebase lên BAND-36. Số khung hình đo trước đó, phần vẽ không đổi từ lúc ấy.

| Việc | Kết quả |
|---|---|
| Lighthouse di động, trình duyệt không có GPU nên dùng ảnh tĩnh, ba lần | Performance 100, Accessibility 100, SEO 100. LCP 1,4 giây, CLS 0, TBT 20 đến 40 ms. Trang nặng 860 KiB |
| Lighthouse di động, có GPU nên chạy 3D, ba lần | **Performance 78, 79, 79, dưới mức 85.** Accessibility 100, LCP 1,4 giây, CLS 0, TBT 0,95 giây. Trang nặng 1.059 KiB |
| Độ nặng của `/auth/login` so với main | JavaScript thêm 32 byte, CSS thêm 282 byte, đã nén |
| Đăng nhập thật qua proxy | Tạo tài khoản, xác thực email, về `/` thấy "Open Workspace", bấm vào thẳng `/account`. Đăng xuất thì về lại "Tạo tài khoản" |
| 3D khi cuộn ở 1920x1080 | Lúc máy rảnh: 60 khung/giây, GPU mỗi khung p95 9,9 tới 11,3 ms, sát mức 12 ms. Lúc máy bận cùng ngày: 28 đến 50 khung/giây, p95 20 tới 34 ms. Đo xen kẽ ba lượt lúc đó, bản trước và sau khi thêm điện thoại nặng như nhau |
| 3D cỡ điện thoại 390x844, trên GPU máy tính | p95 6 ms lúc rảnh, 16 ms lúc bận. Chưa nói được gì về điện thoại thật |
| 3D ngoài màn hình | Ngừng vẽ hẳn, cuộn lại thì vẽ tiếp |
| Mất GPU giữa chừng | Bỏ canvas, ảnh tĩnh hiện đúng chỗ |
| Điện thoại 360, 375, 390 và máy tính bảng 820 cầm dọc | 3D chạy, khớp khung hình ảnh tĩnh, không tràn ngang |
| Điện thoại xoay ngang, giảm chuyển động | Không tải gói 3D |
| Bố cục đã xem | Cả hai ngôn ngữ ở 360, 375, 1100, 1366 và 1440. Tiếng Việt ở 390, 820, 1920 và điện thoại xoay ngang. Tiếng Anh ở cửa sổ nhỏ 900x600 và cửa sổ dọc 1000x1200 |
| Bàn phím | 16 điểm dừng, điểm nào cũng thấy được, có viền, không rơi vào nút ẩn |
| Giảm chuyển động, tắt JavaScript, cửa sổ thấp | Trang cuộn thường, đủ chữ và ảnh |
| Kiểm tra | `lint`, `check-types`, `build` sạch, `test` 197/197, `test:smoke` 20/20 |

Khác với thiết kế ban đầu:

- **Điện thoại không xếp chồng năm tấm.** Tấm cao thấp khác nhau nên thò ra dưới nhau, mà trang cũng không ngắn đi.
- **Điện thoại dọc ghim cảnh từ 540 thay vì 600.** Thanh địa chỉ co giãn làm chiều cao đổi giữa lúc cuộn, ngưỡng 600 có thể làm trang nhảy.
- **Link "Xem cách học" ẩn trên cửa sổ nhỏ** (hẹp hơn 1100, hoặc vừa hẹp hơn 1440 vừa thấp hơn 720), vì nó đè lên mái nhà và cột đèn.

**Còn lệch một quy ước, chờ owner quyết:** README frontend yêu cầu dùng component shadcn và token thay vì thêm file CSS. Trang này đã dùng chung màu, font, nút, logo và ô ngôn ngữ, nhưng vẫn giữ `landing.css` cho đoạn ghim, chuyển động theo cuộn và các hình vẽ. Viết lại bằng class Tailwind thì đúng quy ước hơn, đổi lại phải duyệt lại giao diện.

## Thứ tự

1. Viết [kế hoạch triển khai](../plans/2026-12-23-band-46-landing-page.md).
2. Dựng đủ năm phần, owner xem trên trình duyệt và sửa.
3. BAND-36 merge xong thì rebase, gắn link thật `/auth/register`, `/auth/login`, `/account`, và dùng chung màu, font.
4. Đo, mở một PR tiếng Anh. Owner merge.

Bước 3 xong ngày 2026-12-23. Bước 4 đã đo, chưa mở PR.

## Tôi tự quyết, owner kiểm khi duyệt

- Các chữ lật trong tiêu đề, chữ trên hai nút, và nội dung mới của phần 2.
- Màu và hình theo hệ hồng của BandUp. Danh sách tham khảo của owner chỉ dùng để học cách trình bày và chuyển động: Stripe cho nhịp trang, Apple cho cuộn, Pentagram cho chữ lớn, Framer cho nút, Muji và Aesop cho độ tiết chế.
- Dải tin đang báo "Đặt bậc mục tiêu và ngày thi", vì đó là thứ mới nhất khách dùng được từ BAND-36.
- Bu xuất hiện một lần duy nhất, ở chân trang, bằng tư thế có sẵn.
- Người đã đăng nhập vẫn xem trang này.

## Rủi ro và giới hạn

- **Chưa thử** điện thoại thật, Safari và máy yếu. Firefox mới thử qua Zen chạy ẩn ở 1440x900: 3D chạy, không lỗi.
- **Trang đọc như cả năm tính năng đã có.** Bỏ nhãn "Sắp có" thì chưa nên chia sẻ rộng trước khi chúng chạy thật.
- **3D làm điện thoại nặng hơn.** Tải thêm khoảng 200 KB và cần 1 đến 2 giây dựng cảnh trên máy tầm trung. Đã chia nhỏ việc dựng để trang không đứng: cú dài nhất giảm từ khoảng 700 ms còn 100 đến 200 ms khi CPU chậm 4 lần. Nếu máy thật vẫn giật thì chuyển việc vẽ sang luồng riêng, hoặc về ảnh tĩnh.
- **Mở đăng ký thì phải giấu đề có bản quyền.** Thiết kế v2 ghi đề từ sách và đề cộng đồng chỉ dùng riêng. Phần đề thi phải ẩn chúng với người ngoài trước khi trang lên mạng.
- **Chưa có trang quyền riêng tư**
- BAND-20 và BAND-42 đang chạy song song, có thể đụng `messages/` và README frontend. Task merge sau phải gộp tay.
