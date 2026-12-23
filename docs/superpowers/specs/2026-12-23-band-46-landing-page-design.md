# BAND-46: Trang giới thiệu "Leo hẻm"

**Đã dựng đủ năm phần, chờ owner xem** (2026-12-23). Q1 và Q3 đang theo đề xuất, Q2 quyết khi xem trang · [Kết quả đo](#kết-quả) · [Kế hoạch](../plans/2026-12-23-band-46-landing-page.md) · [Kaneo BAND-46](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/c16qnrecg8o2ef8lwmbepity) · [Thiết kế v2](2026-12-19-bandup-v2-vstep-design.md) · [Design system](../../../design/system/README.md) · [Mẫu Main](../../../design/screens/Main.dc.html)

## Trang này làm gì

Khách mở `/` và hiểu ba điều: BandUp giúp ôn VSTEP, cách ôn là tự viết trước rồi mới xem câu hay hơn, và hôm nay làm được gì. Trang chỉ có một việc muốn khách làm: tạo tài khoản.

**Ý chính:** trong VSTEP có chữ "step", và nét cuối của logo vươn lên. Cả trang là một lần leo bậc thang: cuộn xuống là bước lên.

![Đoạn leo hẻm trong bản thử: chân dốc, bậc B1, và hai lúc đang leo](2026-12-23-band-46-direction-a.jpg)

Ảnh trên là bản thử owner đã chọn. Thanh A/B/C ở đáy chỉ có trong bản thử.

## Owner đã chốt

- Trang đẹp, hero có 3D, chuyển động mượt, tập trung vào nội dung.
- Chọn hướng A · Leo hẻm trong ba hướng đã dựng (2026-12-23).

## Quyết định cần owner

| # | Câu hỏi | Đề xuất | Nếu chọn khác |
|---|---|---|---|
| Q1 | Thiết kế v2 ghi "không mở public ở v2", còn trang này mời bất kỳ ai tạo tài khoản và Google tìm thấy được. Có mở không? | Mở đăng ký. Trang nói rõ phần nào sắp có. Tính năng AI vẫn khoá theo gói như đã chốt, nên người lạ không tiêu credit | Bỏ nút "Tạo tài khoản", chỉ giữ "Đăng nhập", và chặn công cụ tìm kiếm |
| Q2 | Bốn phần dưới đoạn leo hẻm có đúng ý không? Bạn chưa thấy chúng trong bản thử | Như mục "Các phần của trang". Tôi dựng xong sẽ mời bạn xem trên trình duyệt trước khi hoàn thiện | Theo sát bố cục của mẫu Main, hoặc trang ngắn chỉ gồm hero, đề thi và nút đăng ký |
| Q3 | Điện thoại hiện ảnh tĩnh thay vì 3D chạy thật. Có được không? | Được. Ảnh đổi theo từng bậc và phóng nhẹ khi cuộn. Trang vẫn nhanh | Chạy 3D trên cả điện thoại: phải tải thêm khoảng 270 KB, tốn pin, và chưa đo trên máy thật nào |

## Các phương án

**Hướng hình ảnh** (đã dựng cả ba để xem):

| | Hướng | Đánh giá |
|---|---|---|
| **A** | **Leo hẻm: cuộn là leo từ B1 lên C1, một câu tiếng Anh hay dần theo bậc** | Owner chọn. Ý tưởng nằm sẵn trong tên VSTEP |
| B | Một ngày trong hẻm: đi dọc phố từ sáng tới tối | Khoe tính năng rõ, nhưng tính năng nào cũng đang "sắp có" |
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
 2  Tới lượt bạn       khách tự viết một câu     nền giấy
 3  Mỗi ngày một bậc   5 tấm xếp thành bậc       mỗi tấm một màu
 4  Một buổi thi       4 bậc dài theo số phút    nền giấy
 5  Bậc đầu tiên       chân dốc lúc lên đèn      trời chiều
```

### 1. Leo hẻm

Giữ như bản thử: cảnh đứng yên trên màn hình trong lúc cuộn, cô bé leo ba đoạn cầu thang, camera đi theo và nghỉ ở mỗi chiếu nghỉ. Chữ nằm trên nền trời, không đè lên nhà.

Sửa hai chỗ so với bản thử:

- **Thẻ B1 thêm câu khách viết ban đầu**, có chữ "túi vải" tô vàng. Không có nó thì tiêu đề "Điền được từ còn thiếu" khó hiểu.
- **Màu tô đúng design system:** vàng cho từ vừa điền vào chỗ tiếng Việt, chàm cho cụm nâng bậc. Bản thử tô xanh hết, mà xanh là màu khen phần viết đúng.

### 2. Tới lượt bạn

Khách vừa xem một câu lớn lên, giờ tự viết một câu. Đây là chỗ duy nhất trên trang khách thao tác được, và nó cho thấy nguyên tắc chính của BandUp: tự làm trước, gợi ý sau.

```text
┌──────────────────────────────────────────────────────────┐
│ Tới lượt bạn                                             │
│ What do you usually do at the weekend?                   │
│ ┌──────────────────────────────────────┐                 │
│ │ At the weekend I usually ngủ bù      │  [ Nộp câu này ]│
│ └──────────────────────────────────────┘                 │
├──────────────── sau khi nộp ─────────────────────────────┤
│ Câu của bạn   At the weekend I usually ngủ bù            │
│ B2            I usually catch up on sleep, then…         │
│ C1            Weekends are when I catch up on sleep…     │
│ (Bu vui)      Bạn viết trước rồi mới xem mẫu, đúng cách! │
└──────────────────────────────────────────────────────────┘
```

- **Không giả vờ là AI.** Câu mẫu soạn sẵn, giống nhau với mọi người, và trang nói thẳng điều đó. Câu của khách được giữ nguyên, không chấm, không khen đúng.
- Trước khi nộp không có gợi ý, không có chữ mẫu trong ô.
- Bấm nộp khi ô trống thì nhắc viết trước, không hiện câu mẫu.
- Câu khách viết không gửi đi và không lưu. Tải lại trang là mất.

### 3. Mỗi ngày một bậc nhỏ

Năm tấm lớn. Cuộn tới đâu, tấm mới trượt lên đè tấm cũ và chừa lại một dải tên, nên cuối phần này có năm dải xếp thành bậc thang.

```text
┌ Từ vựng ─────────────────────────────┐
├ Nghe, Đọc ───────────────────────────┤
├ Viết ────────────────────────────────┤
├ Nói ─────────────────────────────────┤
│ Thi thử                    [Sắp có]  │
│ Thi thử như ngày thi       ┌───────┐ │
│ Đủ bốn kỹ năng, đúng giờ…  │ 38:12 │ │
│                            └───────┘ │
└──────────────────────────────────────┘
```

Mỗi tấm có một ý, một câu và một mảnh màn hình dựng bằng HTML theo mẫu Main. Màu lấy từ màu kỹ năng trong design system. Tấm thi thử màu mận, tĩnh, vì phòng thi không trang trí. Mảnh màn hình không hiện điểm số của ai.

Nhãn "Sắp có" đọc từ một danh sách duy nhất. Tính năng nào ra mắt thì đổi một dòng ở đó.

### 4. Một buổi thi khoảng 172 phút

Bốn bậc thang, **bề ngang mỗi bậc đúng theo số phút**: Nghe khoảng 40, Đọc 60, Viết 60, Nói 12. Nhìn là thấy Nói rất ngắn. Trên điện thoại các bậc xếp dọc, thanh dài ngắn theo phút.

Bên dưới là cách quy điểm ra bậc và link nguồn ULIS. Số liệu lấy từ [thiết kế v2, mục 2](2026-12-19-bandup-v2-vstep-design.md), đã kiểm lại với [trang định dạng đề](https://vstep.vnu.edu.vn/test-format/) và [trang điểm](https://vstep.vnu.edu.vn/scores-levels/) của ULIS ngày 2026-12-23: số phút, số phần, số câu và mốc điểm đều khớp, và thông báo thi của ULIS ghi thi trên máy tính. Hai ý "trong một buổi" và "điểm trung bình bốn kỹ năng" vẫn lấy từ thiết kế v2. Không ghi số câu từng phần Nghe vì v2 còn để ngỏ.

### 5. Bậc đầu tiên ở ngay đây

Quay lại chân dốc, trời chiều, đèn vừa lên, cô bé đứng dưới biển "Ngõ Bậc Thang". Đây là ảnh tĩnh chụp từ cùng cảnh 3D, không chạy thêm một cảnh nữa. Chữ nói đúng việc làm được hôm nay, rồi tới nút tạo tài khoản và chân trang.

## Chữ trên trang

Bản nháp để owner sửa. Tiêu đề không quá hai dòng ở mọi cỡ màn hình.

| Chỗ | Tiếng Việt | English |
|---|---|---|
| Menu | Thử viết · Cách ôn · Đề thi | Try it · How it works · The exam |
| Tiêu đề chính | VSTEP, lên từng bậc | VSTEP, step by step |
| Câu phụ | Ôn mỗi ngày một ít: từ vựng, viết câu, đủ Nghe Đọc Viết Nói, rồi thi thử như trên máy. | A little each day: vocabulary, sentences, all four skills, then a mock test on screen. |
| Nút | Tạo tài khoản · Leo thử một câu | Create an account · Follow one sentence up |
| Trạng thái | Bản mới đang xây, tính năng mở dần. | The new version is being built. Features open one by one. |
| B1 | Điền được từ còn thiếu | Find the missing word |
| B2 | Nói được vì sao | Say why |
| C1 | Nói tự nhiên như đang nghĩ | Say it the way you think it |
| Ghi chú ví dụ | Câu ví dụ do BandUp soạn. | Example sentences written by BandUp. |
| Phần 2 | **Tới lượt bạn.** Cứ viết theo cách bạn nghĩ, chỗ nào chưa biết thì gõ tiếng Việt. | **Your turn.** Write it your way. Type Vietnamese wherever a word is missing. |
| Ghi chú phần 2 | Câu mẫu soạn sẵn. Khi tính năng mở, AI sẽ sửa đúng câu bạn viết. Câu của bạn không gửi đi đâu. | These samples are pre-written. When the feature opens, AI will work on your own sentence. What you write stays on this page. |
| Nút và ô trống | Nộp câu này · Viết một câu trước đã nhé. | Submit · Write a sentence first. |
| Bu, sau khi nộp | Bạn viết trước rồi mới xem mẫu, đúng cách! | You wrote first and looked after. That's the way! |
| Nhãn và nút khác | Sắp có · Đăng nhập · Vào tài khoản | Coming soon · Sign in · My account |
| Phần 3 | Mỗi ngày một bậc nhỏ | One small step a day |
| Từ vựng | **Nhớ cả hai chiều.** Nhìn từ để nhớ nghĩa, rồi nhìn nghĩa mà gõ ra từ. | **Remember it both ways.** See the word and recall the meaning. Then see the meaning and type the word. |
| Nghe, Đọc | **Luyện đúng phần đang yếu.** Làm từng phần của đề, chấm ngay, có giải thích đáp án. | **Practise your weak part.** One part at a time, marked at once, with the answers explained. |
| Viết | **Viết cùng đồng hồ.** Hai bài như đề thật. Nộp xong mới có nhận xét. | **Write against the clock.** Two tasks like the real test. Feedback comes after you submit. |
| Nói | **Trò chuyện với giám khảo AI.** Đủ ba phần. Điểm AI luôn ghi là ước tính. | **Talk to an AI examiner.** All three parts. AI scores are always marked as estimates. |
| Thi thử | **Thi thử như ngày thi.** Đủ bốn kỹ năng, đúng giờ. Xong bài mới xem điểm và bậc. | **Sit a full mock test.** Four skills, real timing. Your score and level come at the end. |
| Phần 4 | **Một buổi thi khoảng 172 phút.** Điểm trung bình bốn kỹ năng quyết định bậc của bạn. | **One exam, about 172 minutes.** Your average across four skills decides your level. |
| Phần 5 | **Bậc đầu tiên ở ngay đây.** Hôm nay bạn có thể tạo tài khoản, đặt bậc mục tiêu và ngày thi. Các phần học mở dần. | **The first step is right here.** Today you can create an account and set your target level and exam date. Study features open one by one. |
| Tên trang | BandUp: ôn VSTEP, lên từng bậc | BandUp: VSTEP practice, step by step |
| Mô tả khi chia sẻ | Ôn VSTEP B1, B2, C1 mỗi ngày một ít: từ vựng, viết câu, bốn kỹ năng và thi thử. Bản mới đang xây. | Practise for VSTEP B1, B2 and C1 a little each day: vocabulary, sentences, four skills and mock tests. Now being built. |

**Câu mẫu, giống nhau ở cả hai ngôn ngữ giao diện.** Câu tiếng Anh luôn kèm bản dịch tiếng Việt, như quy tắc của sản phẩm.

| Chỗ | Câu | Dịch |
|---|---|---|
| Bạn viết | I usually bring *túi vải* to the market. | |
| B1 | I usually bring **a cloth bag** to the market. | Mình thường mang túi vải đi chợ. |
| B2 | I usually bring a cloth bag to **cut down on** single-use plastic. | Mình thường mang túi vải để hạn chế đồ nhựa dùng một lần. |
| C1 | I've **got into the habit of** carrying a cloth bag, which keeps a lot of plastic out of the bin. | Mình quen mang theo túi vải rồi, nhờ vậy đỡ vứt đi rất nhiều đồ nhựa. |
| Phần 2, B2 | I usually **catch up on sleep**, then meet a friend for coffee. | Mình thường ngủ bù, rồi đi cà phê với bạn. |
| Phần 2, C1 | Weekends are when I catch up on sleep, though I try to **squeeze in** a coffee with a friend. | Cuối tuần là lúc mình ngủ bù, nhưng vẫn cố tranh thủ đi cà phê với bạn. |

Biển hiệu trong cảnh 3D giữ nguyên ở cả hai ngôn ngữ.

### Lấy gì từ mẫu Main

- **Giữ:** menu, câu "túi vải", các mảnh màn hình nhỏ, cấu trúc đề thi, cách quy điểm, khối kêu gọi cuối trang.
- **Bỏ:** "miễn phí" (gói chưa chốt giá), "Xem đề mẫu" (chưa có đề), hàng dấu tích dưới nút, "5 phút mỗi ngày là đủ" (không có căn cứ), lưới sáu thẻ.

## Chuyển động

Học Apple ở chỗ chuyển động đi theo tay cuộn và luôn giải thích một điều, không trang trí.

| Chỗ | Chuyển động | Nói điều gì |
|---|---|---|
| Đoạn leo | Camera và cô bé đi theo cuộn, nghỉ ở mỗi bậc | Lên từng bậc một |
| Câu mẫu | Màu tô quét từ trái sang ở cụm mới | Bậc này hơn bậc trước ở đâu |
| Năm tấm | Tấm sau trượt lên đè tấm trước | Mỗi ngày thêm một bậc |
| Buổi thi | Bốn bậc dài ra tới đúng số phút, một lần | Phần nào dài, phần nào ngắn |
| Nút | Nhún xuống khi bấm | Đã nhận |

Trang không khoá hay sửa tốc độ cuộn của trình duyệt.

## Từng tình huống

| Tình huống | Khách thấy gì |
|---|---|
| Máy tính có chuột, cửa sổ rộng từ 900 | Ảnh tĩnh hiện trước, 3D tải sau rồi hiện đè lên |
| Điện thoại, máy tính bảng, cửa sổ hẹp | Ảnh tĩnh đổi theo từng bậc. Không tải gói 3D |
| Bật giảm chuyển động, tắt JavaScript, cửa sổ máy tính thấp dưới 600, hoặc điện thoại xoay ngang | Bốn chặng xếp dọc thành trang cuộn thường, mỗi chặng một ảnh. Năm tấm nằm nối tiếp |
| Điện thoại, máy tính bảng, hoặc cửa sổ thấp dưới 630 | Riêng năm tấm của phần 3 nằm nối tiếp, không xếp chồng |
| 3D lỗi, GPU bị ngắt, hoặc máy vẽ quá chậm | Bỏ 3D, về ảnh tĩnh. Không có lời báo lỗi |
| Trình đọc màn hình | Đọc được cả bốn chặng dù chưa cuộn tới. Hình được bỏ qua vì chữ đã nói đủ |
| Chỉ dùng bàn phím | Tab không rơi vào nút đang ẩn. Viền chọn luôn thấy rõ |
| Cuộn qua đoạn leo hoặc ẩn tab | Ngừng vẽ 3D |
| Đã đăng nhập | Vẫn thấy trang này. Hai nút "Đăng nhập" và "Tạo tài khoản" thành một nút "Vào tài khoản". Chưa chuyển thẳng vì chưa có trang học |
| Đổi ngôn ngữ | Dùng ô chọn ngôn ngữ sẵn có, đặt trong menu |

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
- Chấm hay sửa câu khách viết bằng AI.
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
| 3D mượt | GPU mỗi khung ở 1920x1080 khi cuộn: p95 dưới 12 ms trên máy owner. Bản thử 7,5 ms |
| Đủ vi và en | Test hai file cùng khoá có sẵn. Xem cả hai ngôn ngữ ở 360, 820 và 1440 |
| Dùng được bằng bàn phím và khi giảm chuyển động | Đi hết trang bằng Tab. Thử từng dòng trong bảng "Từng tình huống" |
| Có title, description, ảnh chia sẻ | Smoke test kiểm thẻ trong HTML ở cả hai ngôn ngữ |
| Tính năng chưa có ghi "Sắp có" | Test: tính năng nào chưa bật thì tấm của nó phải có nhãn |
| Kiểm tra xanh | `lint`, `check-types`, `test`, `build`, `test:smoke` |

Thêm unit test cho phần dễ sai: vị trí cuộn ra chặng nào, cô bé đứng đúng mặt bậc, điều kiện bật 3D, ô trống không nộp được.

## Kết quả

Đo ngày 2026-12-23 trên bản build, máy owner, qua localhost.

| Việc | Kết quả |
|---|---|
| Lighthouse di động, ba lần | Performance 100, Accessibility 100, Best Practices 100, SEO 100. LCP 0,9 giây, CLS 0, TBT 20 đến 30 ms, tải 757 KiB |
| 3D khi cuộn ở 1920x1080 | 60 khung/giây. Hai lần đo: GPU mỗi khung p50 4,5 và 4,7 ms, p95 9,9 và 11,3 ms, sát mức 12 ms đặt ra |
| 3D ngoài màn hình | Ngừng vẽ hẳn, cuộn lại thì vẽ tiếp |
| Mất GPU giữa chừng | Bỏ canvas, ảnh tĩnh hiện đúng chỗ |
| Điện thoại 360, 375, 390, máy tính bảng 820 và điện thoại xoay ngang | Không tải gói 3D, không tràn ngang |
| Bố cục đã xem | Tiếng Việt và tiếng Anh ở 360, 375, 390, 820, 1366, 1440. Cửa sổ nhỏ 900x600 tới 1100x640, cửa sổ dọc 1000x1200, và 1920x1080 |
| Bàn phím | 13 điểm dừng, điểm nào cũng thấy được, có viền, không rơi vào nút ẩn |
| Giảm chuyển động, tắt JavaScript, cửa sổ thấp | Trang cuộn thường, đủ chữ và ảnh |
| Kiểm tra | `lint`, `check-types`, `build` sạch, `test` 164/164, `test:smoke` 8/8 |

Khác với thiết kế ban đầu:

- **Điện thoại không xếp chồng năm tấm.** Tấm cao thấp khác nhau nên thò ra dưới nhau, mà trang cũng không ngắn đi.
- **Điện thoại dọc ghim cảnh từ 540 thay vì 600.** Thanh địa chỉ co giãn làm chiều cao đổi giữa lúc cuộn, ngưỡng 600 có thể làm trang nhảy.

- **Nút "Leo thử một câu" ẩn khi cửa sổ hẹp hơn 1100**, vì nó đè lên mái nhà.

Còn lại: tiếng Anh ở đúng cỡ 900x600 có một dòng chữ nhỏ đi ngang qua cột đèn, vẫn đọc được.

Chưa làm được: so độ nặng của `/auth/login`, vì trang đó thuộc BAND-36.

## Thứ tự

1. Viết [kế hoạch triển khai](../plans/2026-12-23-band-46-landing-page.md).
2. Dựng đủ năm phần, owner xem trên trình duyệt và sửa.
3. BAND-36 merge xong thì rebase, gắn link thật `/auth/register`, `/auth/login`, `/account`, và dùng chung màu, font.
4. Đo, mở một PR tiếng Anh. Owner merge.

PR phải chờ BAND-36, vì trước đó các nút dẫn tới trang không tồn tại.

## Tôi tự quyết, owner kiểm khi duyệt

- Tiêu đề chính và chữ trên hai nút. Tôi đã nêu mặc định này khi đưa ba hướng.
- Màu và hình theo hệ hồng của BandUp. Danh sách tham khảo của owner chỉ dùng để học cách trình bày và chuyển động: Stripe cho nhịp trang, Apple cho cuộn, Pentagram cho chữ lớn, Framer cho nút, Muji và Aesop cho độ tiết chế.
- Phần 2 dùng câu soạn sẵn. Bu xuất hiện một lần duy nhất ở đây, sau khi nộp, bằng tư thế có sẵn.
- Người đã đăng nhập vẫn xem trang này.

## Rủi ro và giới hạn

- **Chưa thử** điện thoại thật, Safari, Firefox và máy yếu.
- **Chưa có trang quyền riêng tư** trong khi trang mời người lạ đăng ký. Ngoài phạm vi task này, nhưng nên có trước khi chia sẻ rộng.
- BAND-20 và BAND-42 đang chạy song song, có thể đụng `messages/` và README frontend. Task merge sau phải gộp tay.
