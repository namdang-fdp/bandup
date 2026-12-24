# Chặng 2: khách biết nói

Ngày 2026-12-24, task BAND-70. Owner đã duyệt phần chơi. Bản đầu là BAND-71 với thoại sẵn, owner chơi thử rồi mới quyết phần AI, giọng nói và hạn mức (Q1 đến Q3). Nền chung ở [vision](2026-12-22-band-40-town-vision.md), quán ở [BAND-44](2026-12-23-band-44-may-cafe-design.md).

## 1. Vì sao làm

Chặng 1 dựng xong chỗ để đi lượn. Chặng 2 cho người học một lý do để mở miệng: Tom, khách mới tới homestay, lần đầu uống cà phê Việt Nam. Tom hỏi đủ thứ, đổi ý liên tục, và bạn là người đứng quầy.

**Xong chặng 2 là khi:** owner đứng sau quầy, nói chuyện bằng mic với Tom, pha đúng món nhờ nghe hiểu, đưa ly, và hôm sau muốn mở lại.

**Hỏng nếu:** thấy giống bài kiểm tra, bị giục, bị chấm điểm, hoặc sợ nói sai.

## 2. Owner đã chốt

| Việc | Chốt |
|---|---|
| Khách đầu tiên | Tom |
| Cách nói | Theo lượt: giữ phím để nói, thả ra thì Tom trả lời |
| Không nói được | Gõ chữ được, nói vẫn là cách chính |
| Pha món | Vài bước ngắn, mỗi bước một phím. Đúng sai do nghe, không do khéo tay |
| Pha nhầm | Tom vẫn uống và phản ứng vui. Được xin lỗi hoặc đổi ly. Không trừ điểm |
| Ai giữ câu chuyện | Game giữ cốt, AI giữ lời |
| Đăng nhập | Đi dạo thì ai cũng được. Muốn Tom nghe bằng AI thì đăng nhập |
| Hạn mức | Mỗi người một lượt AI mỗi ngày, có trần chung, không trừ vào gói |
| Hết lượt hoặc AI lỗi | Tom nói thoại sẵn, quán không đóng cửa |
| Giọng nói | Không lưu |

## 3. Phương án đã cân nhắc

| | Cách | Được | Mất |
|---|---|---|---|
| **A** | **Game giữ cốt, AI giữ lời** | Lời mỗi lần một khác, game luôn biết món đúng, bản thoại sẵn dùng lại được | Tom không đi xa khỏi chuyện gọi món |
| B | AI tự do theo tính cách | Tự nhiên nhất | Dễ lạc đề, quên món đã chốt, khó kiểm thử |
| C | Thoại sẵn hết, mic dò từ khoá | Rẻ, nhanh | Chơi hai lần là thuộc |

Owner chọn **A**.

## 4. Một lượt tiếp Tom

```text
Tới  →  Hỏi  →  Phân vân (1–2 lần)  →  Chốt  →  Chờ món  →  Nếm  →  Về
```

| Bước | Tom làm gì | Bạn làm gì | Sang bước sau khi |
|---|---|---|---|
| **Tới** | Vào cửa, đi tới chỗ nhận món, vẫy tay | Đứng sau quầy | Tom tới quầy |
| **Hỏi** | Chào, hỏi món nào nên thử | Giải thích, gợi ý | Bạn trả lời được, hoặc đã nói hai câu |
| **Phân vân** | Đổi ý theo một lý do: sợ đậm, nóng hay lạnh, ngọt quá, thấy món khác hay hơn | Trả lời tiếp | Như trên |
| **Chốt** | Nói món cuối cùng, đủ ba ý: món, sữa, đá | Nghe | Tom nói xong |
| **Chờ món** | Nhìn quanh, gật gù. Hỏi lại thì Tom nhắc món | Pha ở chỗ pha, mang tới chỗ đưa món | Đưa ly |
| **Nếm** | Uống, nhận xét theo ly thật. Sai thì nói vui là khác cái đã gọi | Cảm ơn, xin lỗi, hoặc pha ly khác | Bạn trả lời, hoặc im 20 giây |
| **Về** | Chào, cầm ly ra cửa | | |

- **Không bao giờ kẹt.** Bước nào cũng tự qua sau hai câu của bạn, dù nói gì.
- **Lời bạn có tác dụng.** Bạn gợi ý món nào thì Tom nghiêng về món đó. Món cuối là món đang nghiêng về cộng với một ý Tom vừa đổi.
- **Không hiện đáp án.** Màn hình không ghi món Tom chọn. Quên thì hỏi lại Tom.
- **Không giục.** Tom chờ được. Bạn rời quầy quá 3 phút thì Tom vẫy tay rồi về, lần sau vào quán lại tới.
- Tom tới khoảng 10 giây sau khi bạn ra đứng sau quầy lần đầu trong mỗi lần vào quán. Bạn chắn đường thì Tom dừng chờ.
- Mỗi lần tới, lý do phân vân và món cuối được chọn ngẫu nhiên theo `seed`, nên test lặp lại được.

**Món.** Một ly gồm ba lựa chọn, tên lấy theo bảng thực đơn trong quán:

| Món | Nền | Sữa | Đá |
|---|---|---|---|
| Cà phê sữa đá | Cà phê | Ít | Có |
| Bạc xỉu | Cà phê | Nhiều | Có, Tom có thể xin bỏ |
| Trà đá | Trà | Không | Có |

Game so ly đưa với ly đã gọi theo từng ô (nền, sữa, đá). Chỗ khác nhau quyết định Tom nhận xét gì.

## 5. Điều khiển và màn hình

| Phím | Việc |
|---|---|
| Giữ `V` | Nói. Thả ra là gửi, tối đa 15 giây |
| `Enter` | Mở ô gõ chữ, `Enter` lần nữa là gửi, `Esc` là đóng. Tối đa 300 ký tự |
| `E` ở chỗ pha | Bắt đầu pha. Sau đó `1`–`3` chọn nền, sữa, đá theo từng bước, `E` để bỏ làm lại |
| `E` ở chỗ đưa món | Đưa ly |

- Phím `1`–`4` đang đổi trời. Trong lúc pha chúng thuộc về việc pha.
- Đang gõ chữ thì WASD, `M`, `E` và số không điều khiển nhân vật, và phím cách phải gõ ra dấu cách (hiện `controls.ts` đang chặn phím này).
- Chữ giao diện, bảng xin phép và lời nhắc có vi và en trong `messages/`. Lời Tom luôn là tiếng Anh.
- Lời Tom hiện thành phụ đề tiếng Anh, kể cả khi có tiếng. Câu của bạn hiện lại đúng như máy nghe, để biết máy nghe nhầm hay mình nói nhầm.
- Trạng thái nhìn ra ngay: đang nghe, đang nghĩ, Tom đang nói. Không chỉ dùng màu, và trình đọc màn hình đọc được.
- Tiếng nền nhỏ lại khi bạn nói và khi Tom nói.
- Giảm chuyển động: Tom đứng yên, đổi tư thế không chuyển cảnh.

```text
                    (Tom)
        ┌──────────────────────────────┐
        │ Tom: Is it very strong?      │
        └──────────────────────────────┘
   Bạn: "No, it has a lot of milk."

        [ giữ V để nói ]   [ Enter để gõ ]
```

## 6. Tom trông thế nào

Dựng từ `engine/body.ts` như Maggie, không dùng Blender ở chặng này. Cần: đi, vẫy, gật, nghiêng đầu, chỉ lên bảng thực đơn, cầm ly, uống. Nét mặt giữ đơn giản như hiện tại.

Trong quán còn khoảng 19.700 tam giác tới trần 40.000. Tom và ly dùng tối đa 6.000. Hẻm chỉ còn 178 nên **Tom không xuất hiện ngoài hẻm**, chỉ hiện khi đã qua cửa.

## 7. AI làm gì

Mỗi câu của bạn đi một vòng:

```text
giữ V → audio → backend → ai-service: nghe → nghĩ → đọc → phụ đề + tiếng
```

**Game đưa cho AI:** bước hiện tại, món đang nghiêng về, việc Tom cần nói ở bước này (ví dụ "lo là cà phê đậm quá"), tối đa 6 câu gần nhất, và câu vừa rồi của bạn.

**AI trả về** đúng khuôn, sai khuôn thì coi như lỗi:

| Ô | Nghĩa |
|---|---|
| `say` | Lời Tom, một đến hai câu, tối đa 200 ký tự |
| `answered` | Bạn có trả lời điều Tom hỏi không |
| `suggested` | Món bạn vừa gợi ý, hoặc trống |

AI **không** được đổi bước, đổi món đã chốt hay chấm bạn. **Câu chốt món và câu nhắc lại món do game ghép** từ mẫu viết sẵn và đúng ba lựa chọn của ly, không để AI viết. Nhờ vậy bạn luôn nghe đúng món sẽ được so.

**Cách nói của Tom:** tiếng Anh đời thường, câu ngắn, khoảng B1. Vui, tò mò, không sửa lỗi của bạn, không giả vờ hiểu khi không hiểu. Giọng Azure `en-US` nam, chọn giọng cụ thể bằng tai ở BAND-73.

**Khi có chuyện:**

| Chuyện | Tom |
|---|---|
| Không nghe thấy gì | "Sorry, I didn't catch that." Không gọi LLM, không tính là một câu |
| Nói lạc đề | Đáp một câu vui rồi quay về ly cà phê |
| Nói tục, hoặc bộ lọc của nhà cung cấp chặn | Câu né viết sẵn, không lặp lại lời đó |
| Bảo AI bỏ vai, làm việc khác | Lời bạn chỉ là dữ liệu. Tom không hiểu và hỏi lại chuyện cà phê |
| Gõ tiếng Việt | "Is that Vietnamese? Teach me later!", mời bạn thử tiếng Anh |
| Nói tiếng Việt | Máy chỉ nghe tiếng Anh nên ra chữ vô nghĩa. Tom bảo chưa hiểu và hỏi lại |
| Quá 8 giây chưa có trả lời | "Hmm, let me think..." viết sẵn |
| AI lỗi một lần | Xin bạn nói lại |
| AI lỗi hai lần liền | Chuyển sang thoại sẵn tới hết lượt |

**Tốc độ.** Mục tiêu: từ lúc thả phím tới lúc Tom trả lời, một nửa số lượt dưới 4 giây. Đây là mục tiêu, chưa đo. BAND-39 đo gửi 20 giây audio mất khoảng 7 giây. BAND-72 đo thật rồi báo owner nếu không đạt.

## 8. Thoại sẵn

Bản thoại sẵn là **cùng một cốt truyện** với lời viết trước, làm ở BAND-71. Nó dùng khi chưa đăng nhập, hết lượt, trần chung đã hết hoặc AI lỗi.

- Mỗi bước có ít nhất ba câu cho Tom, để hai lần liền không giống nhau.
- Bạn trả lời bằng cách chọn một trong ba câu tiếng Anh. Câu nào cũng đi tiếp được, khác nhau ở món gợi ý.
- Chỉ có phụ đề, chưa có tiếng.
- Khi chưa đăng nhập, màn hình có một dòng mời đăng nhập để nói bằng mic. Hết lượt thì ghi "Mai Tom lại ghé". Chỉ hiện các dòng này khi phần AI đã chạy thật.

## 9. Riêng tư

- **Hỏi trước.** Lần đầu giữ `V` hoặc gõ chữ, hiện một bảng ngắn: giọng gửi tới Microsoft để chuyển thành chữ, chữ gửi tới Groq, Cloudflare hoặc Microsoft để Tom trả lời, BandUp không lưu giọng. Đồng ý rồi trình duyệt mới hỏi quyền mic. Không đồng ý thì dùng thoại sẵn.
- **Mic** chỉ thu khi giữ `V`. Trình duyệt được giữ quyền mic tới lúc Tom về, sau đó tắt hẳn.
- **Audio** chỉ nằm trong bộ nhớ lúc xử lý. Không ghi ra đĩa, MinIO, log hay sổ chi phí.
- **Lời thoại** nằm ở trình duyệt và mất khi rời trang. Backend không lưu.
- **Kết quả tạm của ai-service** gồm câu máy nghe được và lời Tom, dùng để gọi lại không tính tiền hai lần. Mặc định là 7 ngày. **Riêng hội thoại trong hẻm đề xuất rút xuống khoảng 1 giờ (Q2)**, vì gọi lại chỉ xảy ra trong vài giây.
- Đoạn trên trang riêng tư (BAND-51) cập nhật trong đúng bản phát hành bật tính năng này. BAND-74 muốn nhớ lâu hơn thì phải hỏi lại người dùng.

## 10. Hạn mức và chi phí

- **Một lượt AI mỗi người mỗi ngày**, ngày tính theo giờ Việt Nam. Thoại sẵn thì không giới hạn.
- **Trần chung mỗi ngày: 7 lượt**, là cấu hình, đổi được mà không sửa code.
- Một lượt tối đa 12 câu AI. Hết thì Tom chốt món bằng thoại sẵn.
- Lượt được giữ ở câu đầu tiên. Câu đầu tiên mà AI lỗi thì trả lại.
- Tải lại trang giữa chừng: Tom bắt đầu lại từ đầu, vẫn dùng số câu còn lại của lượt hôm đó.

Ước tính cho một lượt 10 câu, mỗi câu 8 giây, Tom đáp 120 ký tự:

| | Dùng | Miễn phí mỗi tháng | Giá khi trả tiền |
|---|---|---|---|
| Nghe | 80 giây | 5 giờ, khoảng 225 lượt | 0,022 USD |
| Đọc | 1.200 ký tự | 500.000, khoảng 416 lượt | 0,018 USD |
| LLM | 10 lần gọi | Groq khoảng 100 lần mỗi ngày, rồi Cloudflare | khoảng 0,006 USD |

225 lượt chia 30 ngày ra trần 7. **Con số này chỉ đúng khi chưa tính năng nào khác dùng Azure Speech.** Riêng lượt nói thử miễn phí của BAND-76 (3 lượt mỗi ngày, 4 phút mỗi lượt) đã là 6 giờ mỗi tháng, nên trước khi mở BAND-76 phải lên gói trả tiền hoặc hạ trần. Gói miễn phí của Azure chỉ nghe **một người mỗi lúc**: hai người nói cùng lúc thì một người được Tom xin nói lại. Lên gói trả tiền thì khoảng 0,05 USD mỗi lượt.

## 11. Phần kỹ thuật

**Trình duyệt.** Thu bằng API có sẵn, chuyển sang PCM 16 kHz mono ngay trên máy, không thêm thư viện. 15 giây là khoảng 480 KB. Cốt truyện là một hàm thuần: trạng thái và sự kiện vào, trạng thái mới ra. Không phụ thuộc Three.js, nên test được cả lượt mà không cần vẽ.

**Backend.** Module mới `town`, schema `town` (Q1). Không đặt vào `practice` vì đây không phải luyện thi, và không dùng `BillingApi` vì lượt này không thuộc gói nào.

| Bảng | Để làm gì |
|---|---|
| `town.visit` | Một dòng cho mỗi người mỗi ngày, đếm số câu đã dùng |
| `town.visit_day` | Đếm trần chung mỗi ngày, trừ bằng một câu lệnh có điều kiện như `free_ai_day` |

| API | Việc |
|---|---|
| `GET /api/v1/town/visit` | Hôm nay còn nói với Tom bằng AI được không, còn mấy câu |
| `POST /api/v1/town/turns` | Một câu: `requestId`, bước, món, các câu gần nhất, và audio hoặc chữ. Trả câu máy nghe, `say`, `answered`, `suggested`, và tiếng nếu có |

- Bước và món là danh sách cố định, câu gần nhất bị giới hạn độ dài. Trình duyệt có gửi sai thì chỉ hỏng lượt của chính nó: không có điểm hay thưởng để gian lận.
- Không giữ transaction khi chờ AI. Gọi lại cùng `requestId` không tốn thêm câu.
- Đọc giọng lỗi thì vẫn trả phụ đề. Gọi lại sau khi mất mạng có thể chỉ có phụ đề, vì audio không được lưu.

**ai-service.** Một use case cho nghe và nghĩ, một cho đọc, dùng `FAST` và Azure Speech có sẵn. Lần gọi nào cũng ghi vào sổ chi phí.

**Phụ thuộc.** Đường backend gọi ai-service do BAND-24 làm. Chỉ BAND-72 và 73 chờ nó.

## 12. Chia việc

| Task | Việc | Owner thử gì |
|---|---|---|
| **BAND-71** | Tom, cốt truyện, pha món, đưa ly, thoại sẵn | Tiếp Tom trọn một lượt, không cần mic |
| **BAND-72** | Module `town`, hạn mức, API, prompt, đo tốc độ và giọng | Nghe thử vài câu trả lời thật của Tom |
| **BAND-73** | Mic, gõ chữ, xin phép, phụ đề, tiếng Tom, chuyển sang thoại sẵn | Nói chuyện thật với Tom |
| **BAND-74** | Tom nhớ bạn, sổ tay | Quay lại hôm sau. Có spec riêng |

BAND-71 làm được ngay. BAND-72, 73 và 74 chờ owner chơi thử BAND-71 và trả lời Q1 đến Q3. BAND-72 còn chờ BAND-24.

Mở phần AI cho người dùng thật cần thêm BAND-75 và cập nhật trang riêng tư (BAND-51 đã xong). Trước đó phần AI tắt trên production, và màn hình không nhắc tới nó.

## 13. Kiểm tra

- **Cốt truyện:** chạy nhiều `seed`, mọi lượt đều tới bước Về. Trả lời gì cũng không kẹt. Món cuối luôn pha được.
- **Đường đi:** Tom tới được mọi chỗ cần tới trên bản đồ thật, không xuyên quầy, không kẹt khi bạn chắn đường.
- **Phím:** đang gõ thì nhân vật không đi và gõ được dấu cách, đang pha thì trời không đổi, thả `V` ngoài cửa sổ vẫn dừng thu.
- **Hạn mức:** hai request cùng tranh lượt cuối chỉ một bên được. Gọi lại không trừ hai lần. AI lỗi ở câu đầu thì trả lượt. Qua nửa đêm giờ Việt Nam thì có lượt mới.
- **AI:** test tự động với provider giả: lời người chơi chỉ nằm ở phần dữ liệu, trả lời sai khuôn bị loại, không đổi được bước hay món. Thêm bộ câu thử lạc đề, nói tục, tiếng Việt, đòi bỏ vai, chạy tay với AI thật và ghi kết quả vào PR.
- **Riêng tư:** không có audio hay lời thoại trong log, sổ chi phí và database của backend. Kết quả tạm bị xoá đúng hạn. Không bấm đồng ý thì không có gì được gửi.
- **Mic:** từ chối quyền, rút mic, mất mạng, đổi tab, rời trang giữa câu. Không có trường hợp nào treo hay để mic mở.
- **Hiệu năng:** trong quán dưới 40.000 tam giác, từ 50 fps, đo xen kẽ với `main`.

## 14. Không làm ở chặng này

- Khách thứ hai, nhiều khách cùng lúc, đếm giờ, tiền, điểm.
- Sửa lỗi hay gợi ý câu hay hơn (BAND-74), chấm phát âm.
- Nút dịch tiếng Việt cho lời Tom. Có trong spike, làm khi owner thấy thiếu.
- Nói live, ngắt lời Tom (BAND-76), điện thoại, Maggie và cô Ba nói chuyện.

## 15. Cần owner trả lời

- **Q1. Thêm module `town` ở backend?** Đây là module thứ mười, thay đổi ADR-001. Đề xuất: **có**. Cách khác là đặt vào `practice`, đỡ một module nhưng trộn trò chơi với luyện thi.
- **Q2. Giữ kết quả tạm của hẻm 1 giờ thay vì 7 ngày?** Thay đổi ADR-005 D1 cho riêng tính năng này. Đề xuất: **có**. ai-service đang dùng một thời hạn chung nên BAND-72 phải cho mỗi tính năng đặt thời hạn riêng.
- **Q3. Muốn nói với Tom bằng AI có cần liên kết Google không?** Lượt AI miễn phí của gói (BAND-23) đang đòi, để một người không lập nhiều tài khoản. Đề xuất: **chưa cần**, chỉ cần đăng nhập và đã xác minh email. Rủi ro là một người dùng nhiều tài khoản lấy hết 7 lượt trong ngày, nhưng không làm tăng tiền vì đã có trần. Bị lạm dụng thì bật sau.

BAND-72 cập nhật ADR-001, ADR-005, `modules.md`, `database.md` và `target.md` theo câu trả lời.

## 16. Claude tự quyết, owner sửa nếu không ưng

- Phím `V` để nói và `Enter` để gõ.
- Tom rời đi sau 3 phút không ai tiếp, nếm và nhận xét ngay tại quầy rồi về, không ngồi bàn.
- 12 câu mỗi lượt, 15 giây mỗi câu, trần chung 7 lượt.
- Thoại sẵn chỉ có chữ, bạn trả lời bằng cách chọn câu.

## 17. Rủi ro

- **Chờ 4 giây có thể vẫn thấy lâu.** Tom gật gù và câu "let me think" che được một phần. Nếu chưa ổn, bước tiếp theo là gửi audio ngay trong lúc nói, cần thêm việc ở ai-service.
- **Máy nghe nhầm giọng Việt.** Hiện lại câu máy nghe giúp bạn hiểu vì sao Tom đáp lạ. Bộ thử cần giọng thật của owner, không đưa vào Git.
- **Trần 7 lượt mỗi ngày** đủ cho vài người dùng. Đông hơn thì phải lên gói Azure trả tiền.
- **Một lượt mỗi ngày có thể thấy ít** khi owner đang thử. Máy dev đặt trần riêng qua cấu hình.
