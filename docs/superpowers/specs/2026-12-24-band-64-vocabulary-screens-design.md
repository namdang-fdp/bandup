# BAND-64 — Màn hình bộ thẻ từ vựng

**Owner đã duyệt cả Q1 đến Q10 theo đề xuất · 24/12/2026** · Kaneo BAND-64 · [Kế hoạch](../plans/2026-12-24-band-64-vocabulary-screens.md)

Task này đang chặn BAND-65 (lịch ôn), 66 (trò chơi), 67 (phát âm), 68 (AI điền thẻ) và 69 (bộ công khai).

## Task này làm gì

BAND-25 đã có API lưu bộ thẻ và kết quả ôn, nhưng người học chưa có màn hình nào để dùng. Sau BAND-64:

- Người học tạo bộ thẻ, thêm nhiều thẻ một lần, sửa, xoá, tìm bộ theo tên.
- Học bằng bốn cách: lật thẻ, trắc nghiệm, gõ từ, kiểm tra. Ôn được cả Anh → Việt và Việt → Anh.
- Kết quả nằm trên server. Mất mạng hay đóng tab giữa chừng không mất câu nào đã trả lời, và không câu nào bị tính hai lần.

![Tám màn trên máy tính: danh sách bộ, một bộ, thêm thẻ, lật thẻ, trắc nghiệm, gõ từ, kiểm tra, xong lượt](2026-12-24-band-64-screens.jpg)

![Năm màn trên điện thoại: danh sách bộ, một bộ, lật thẻ, gõ từ lúc mất mạng, xong lượt](2026-12-24-band-64-phone.jpg)

Ảnh là bản dựng tĩnh từ token trong `design/system` để duyệt bố cục, chưa phải code. Từ trong ảnh do tôi tự viết.

## Owner đã chốt

| # | Câu hỏi | Đã chốt | Phương án không chọn |
|---|---|---|---|
| Q1 | Gửi lại câu trả lời thế nào để không tính hai lần? | **Sửa nhỏ ở backend:** mỗi câu có một mã riêng, server đã ghi mã đó rồi thì bỏ qua. [So sánh ở dưới](#q1--gửi-lại-mà-không-tính-hai-lần) | Chỉ sửa màn hình: không đụng database, nhưng vẫn có lúc tính hai lần |
| Q2 | Tên trên thanh bên? | **"Bộ thẻ"**, nằm ngay sau "Lịch sử làm bài". Tên "Từ vựng" để dành cho kho từ có lịch ôn (BAND-65) | "Từ vựng" ngay bây giờ: quen tai hơn, nhưng BAND-65 phải đổi tên hoặc gộp hai mục |
| Q3 | Gõ gần đúng thì tính sao? | **Bỏ qua khác biệt không phải lỗi nhớ:** hoa thường, dấu cách thừa, kiểu dấu nháy, dấu chấm cuối. **Sai chính tả, thiếu a/an/the là sai**, màn hình hiện đáp án và từ đó quay lại cuối lượt. Chữ đã gõ được lưu, nên BAND-65 chấm "gần đúng" được cả cho dữ liệu cũ | Cho sai một chữ cái: dễ chịu hơn, nhưng *adapt* và *adopt* cũng chỉ khác một chữ |
| Q4 | Bộ dưới bốn thẻ thì trắc nghiệm ra sao? | **Khoá trắc nghiệm và kiểm tra, ghi rõ lý do.** Lật thẻ và gõ từ vẫn dùng được | Hiện hai, ba lựa chọn như bản cũ: đoán mò đúng 33 đến 50% mà vẫn thành "đã thuộc" |
| Q5 | Lật thẻ rồi tự chấm mấy mức? | **Ba mức như design:** Quên rồi, Hơi nhớ, Nhớ rõ. Hôm nay hai mức sau được tính như nhau. Mức nào không lưu bây giờ thì sau này không bù được cho lịch ôn | Hai mức Quên và Nhớ: bấm nhanh hơn, BAND-65 mất chi tiết |
| Q6 | "Kiểm tra" khác "Trắc nghiệm" chỗ nào? | **Kiểm tra: trả lời hết rồi nộp mới biết đúng sai,** như bản cũ. Trắc nghiệm báo ngay từng câu, sai thì gặp lại | Báo ngay từng câu như design FlashcardTest: khi đó hai cách học gần như trùng nhau |
| Q7 | Mỗi lượt bao nhiêu thẻ? | **20 thẻ.** Thẻ đang quên trước, rồi thẻ chưa ôn, cuối cùng là thẻ đã nhớ lâu chưa gặp. Đây chỉ là thứ tự, chưa phải lịch ôn | Cả bộ như bản cũ: bộ 500 thẻ khó học hết một lần |
| Q8 | Có cho dán hai cột từ Excel hay Google Sheets vào form thêm thẻ không? | **Có.** Chỉ tách theo tab và xuống dòng, không đọc file, nên không phải nhập CSV/XLSX | Không: gõ tay từng thẻ |
| Q9 | Bố cục trong ảnh ổn chưa? | Dùng như ảnh. Bản 2 theo góp ý của owner ngày 24/12: theo cách của Quizlet, có ảnh bìa | Ghi chỗ cần đổi, tôi dựng lại trước khi code |
| Q10 | Ảnh bìa của bộ lấy từ đâu? | **Tự vẽ từ từ đầu tiên trong bộ**, trên ba màu nền. Người học không phải làm gì thêm. [So sánh ở dưới](#q10--ảnh-bìa) | Người học tải ảnh lên: đẹp hơn khi có ảnh, nhưng tốn thêm phần tải và lưu file |

### Q1 — gửi lại mà không tính hai lần

Khi mạng đứt lúc đang gửi, trình duyệt không biết server đã ghi hay chưa. API hiện cộng thêm một lần ôn cho mỗi lần nhận, nên gửi lại là có thể tính thừa.

| Phương án | Đánh giá |
|---|---|
| **A. Mỗi câu có mã do trình duyệt tạo** (đề xuất) | Gửi lại bao nhiêu lần cũng chỉ tính một. Hai tab, đóng tab, mất phản hồi đều dùng chung một cách xử lý. Cần một migration thêm cột, một trường trong API |
| B. Chỉ sửa màn hình: tải lại bộ, so số lần ôn rồi mới gửi lại | Không đụng backend. Sai khi máy khác cũng đang ôn bộ đó, hoặc khi server ghi xong ngay sau lúc trang đọc |
| C. Không chắc thì bỏ, không gửi lại | Không bao giờ tính thừa, nhưng mất câu trả lời. Trái yêu cầu của Kaneo |

### Q10 — ảnh bìa

| Phương án | Đánh giá |
|---|---|
| **A. Xấp thẻ có từ đầu tiên của bộ** (đề xuất) | Nhìn là nhớ bộ nào, bộ nào cũng có ngay. Không có chuyện bản quyền. API danh sách thêm một trường `coverTerm` |
| B. Hoạ tiết sinh từ mã bộ | Không sửa API, nhưng chỉ để trang trí, không giúp nhận ra bộ |
| C. Người học tải ảnh lên | Cần thêm cột, nơi lưu và dọn file, giới hạn dung lượng. Đa số bộ sẽ vẫn trống ảnh |

Ảnh trên từng thẻ như Quizlet (ảnh minh hoạ cho từ) là việc khác, có ích cho việc nhớ nhưng cần tải file và thêm cột. Đề xuất thành task riêng nếu owner muốn.

## Các màn

| Màn | Đường dẫn | Có thanh bên |
|---|---|---|
| Danh sách bộ thẻ | `/decks` | Có |
| Một bộ: chọn cách học, xem thẻ | `/decks/{id}` | Có |
| Thêm thẻ | `/decks/{id}/add` | Có |
| Lật thẻ | `/decks/{id}/flip` | Không |
| Trắc nghiệm | `/decks/{id}/choice` | Không |
| Gõ từ | `/decks/{id}/type` | Không |
| Kiểm tra | `/decks/{id}/test` | Không |

Mọi tài khoản đăng nhập đều vào được. Bộ của người khác trả 404, giống hệt bộ không tồn tại. Chiều ôn nằm trên URL.

Tên các cách học trong design và bản cũ bị chéo nhau. Từ giờ chỉ dùng tên tiếng Việt:

| Tên ở đây | Bản cũ | Design | Gửi lên server |
|---|---|---|---|
| Lật thẻ | `/memorize` | Learn | `FLASHCARD` |
| Trắc nghiệm | `/learn` | Memorize, chưa vẽ | `CHOICE` |
| Gõ từ | Chưa có | ReviewViEn | `TYPING` |
| Kiểm tra | `/test` | Test | `CHOICE` |

### Danh sách bộ thẻ

- Mỗi ô có ảnh bìa (Q10), tên, số thẻ, số đã thuộc và thanh tiến độ. Bìa là hình trang trí nên trình đọc màn hình bỏ qua. Từ dài thì thu nhỏ rồi cắt bằng dấu ba chấm. Bộ trống có xấp thẻ trắng. Bấm vào ô là mở bộ. Menu có "Sửa tên và mô tả" và "Xoá bộ". Hộp sửa luôn gửi đủ cả hai, vì API thay cả hai: chỉ gửi tên thì mô tả bị xoá trắng.
- Tìm theo tên, 20 bộ mỗi trang, từ khoá và số trang nằm trên URL.
- "Tạo bộ" mở hộp nhỏ hỏi tên và mô tả (không bắt buộc), xong thì vào thẳng trang thêm thẻ của bộ đó.
- Chưa có bộ nào: Bu chào và một nút tạo bộ.

### Một bộ

- Tên, mô tả nếu có, số thẻ và số đã thuộc.
- **Thẻ xem trước** cỡ lớn: bấm để lật, mũi tên để qua thẻ khác. Đây chỉ là xem lướt, không chấm và không gửi gì.
- Cạnh đó là bốn cách học, mỗi cách một hình nhỏ vẽ đúng việc sẽ làm, và nút chọn chiều. Gõ từ luôn là Việt → Anh, nên chọn Anh → Việt cũng không đổi cách này, và ô của nó ghi rõ "nhìn nghĩa, gõ tiếng Anh".
- Bên dưới là mọi thẻ, mỗi chiều một trạng thái: Nhớ, Quên, Chưa ôn. Có cả hình lẫn chữ, không chỉ màu.
- Sửa thẻ mở hộp có đủ bảy trường và luôn gửi đủ bảy, vì API thay cả thẻ.
- Xoá thẻ hoặc bộ luôn hỏi lại, ghi rõ lịch sử ôn mất theo và không khôi phục được. Xoá bộ còn ghi số thẻ sẽ mất.
- Bộ trống chỉ hiện nút thêm thẻ, không hiện các cách học.

### Thêm thẻ

- Mỗi dòng một thẻ: từ và nghĩa. Mở rộng dòng để thêm từ loại, phiên âm, câu ví dụ, bản dịch, cụm đi kèm.
- Enter ở ô nghĩa thì sang dòng kế, hết dòng thì tự thêm. Dòng trống bị bỏ qua, dòng thiếu một ô thì báo ngay ở ô đó.
- Dán hai cột (Q8) thì điền vào các dòng từ ô đang đứng. Vượt 500 thẻ thì báo số thẻ thừa và không cắt bớt âm thầm.
- Rời trang khi chưa lưu thì hỏi lại.
- Mất phản hồi lúc lưu thì trang tải lại bộ trước. Thẻ đã vào rồi thì coi như xong, chưa vào thì giữ nguyên form để bấm lại.

### Ba cách học theo lượt

Lật thẻ, trắc nghiệm và gõ từ dùng chung một lượt 20 thẻ (Q7). Trả lời sai thì thẻ quay lại cuối lượt, đến khi đúng một lần. **Lần trả lời nào cũng gửi lên server**, nên sai rồi đúng thì thẻ thành "Nhớ", đúng cách tính của BAND-25.

| Người học làm | Gửi `rating` |
|---|---|
| Quên rồi | `AGAIN` |
| Hơi nhớ | `HARD`, không quay lại trong lượt |
| Nhớ rõ | `GOOD` |
| Trắc nghiệm, gõ từ: đúng | `GOOD` |
| Trắc nghiệm: sai | `AGAIN`, kèm thẻ chọn nhầm |
| Gõ từ: sai | `AGAIN`, kèm chữ đã gõ |
| Gõ từ: "Không nhớ" | `AGAIN`, không kèm chữ |

| | Hỏi | Trả lời | Phím |
|---|---|---|---|
| Lật thẻ | Một mặt của thẻ | Lật, rồi chọn một trong ba mức (Q5) | Phím cách để lật, 1 đến 3 để chấm |
| Trắc nghiệm | Từ hoặc nghĩa, theo chiều | Bốn lựa chọn lấy từ chính bộ đó | 1 đến 4, Enter để sang câu |
| Gõ từ | Nghĩa | Gõ từ tiếng Anh, hoặc "Không nhớ" | Enter để kiểm, Enter để sang câu |

- Phiên âm chỉ hiện khi thẻ có. Ở chiều Việt → Anh, phiên âm và câu ví dụ chỉ hiện sau khi trả lời vì chúng lộ đáp án.
- **Đáp án nhiễu** không trùng chữ với đáp án đúng hay với nhau, và không lấy thẻ có cùng câu hỏi. Ví dụ hai thẻ cùng từ *bank* khác nghĩa thì nghĩa này không làm nhiễu cho nghĩa kia. Thẻ không tìm đủ ba đáp án nhiễu thì không hỏi bằng trắc nghiệm. Cả bộ không hỏi được thẻ nào thì cách học bị khoá kèm câu "Cần ít nhất 4 thẻ có từ và nghĩa khác nhau".
- **Gõ ra từ đồng nghĩa.** *begin* và *start* cùng ghi "bắt đầu". Gõ đúng từ của thẻ kia thì trang báo "Từ này cũng đúng nghĩa, nhưng thẻ đang hỏi từ khác" và cho gõ lại, không ghi gì.
- Hết lượt: số thẻ đúng ngay lần đầu, các thẻ phải trả lời lại, nút học tiếp 20 thẻ và nút về bộ.
- Thoát giữa lượt lúc nào cũng được. Câu đã trả lời vẫn tính, lượt không được lưu lại để làm tiếp. Lần sau mở lượt mới, thẻ chưa ôn vẫn xếp trước thẻ đã nhớ.

### Kiểm tra

- 20 câu trắc nghiệm trên một trang, mỗi thẻ một câu, theo chiều đang chọn.
- Nộp rồi mới hiện điểm và đáp án từng câu. Còn câu trống thì hỏi lại trước khi nộp.
- **Câu bỏ trống không gửi lên server**: tính là chưa đúng trong điểm bài này, nhưng không làm đổi kết quả ôn của thẻ.
- Đóng tab trước khi nộp thì bỏ bài, trình duyệt có hỏi lại. Đã nộp thì xử lý như các cách khác.

## Không mất, không tính hai lần

```mermaid
flowchart TD
  A[Trả lời một câu] --> B[Ghi ngay trên máy]
  B --> C{Gửi theo gói}
  C -- Đã nhận --> D[Xoá bản trên máy]
  C -- Mất mạng, 5xx, 429 --> E[Giữ, chờ, gửi lại]
  E --> C
  C -- Có thẻ đã xoá --> F[Bỏ câu của thẻ đó]
  F --> C
  C -- 401 --> G[Giữ tới lần đăng nhập sau]
```

- **Trên máy:** mỗi câu một khoá trong `localStorage`, kèm mã người dùng, mã bộ và số thứ tự. Người khác đăng nhập cùng máy không thấy và không gửi hộ.
- **Lúc gửi:** 10 giây sau câu đầu tiên chưa gửi, khi hết lượt, khi rời trang hoặc ẩn tab, và khi có mạng lại. Tối đa 100 câu mỗi gói, đúng thứ tự trả lời, mỗi lúc một gói trên mọi tab (Web Locks). Như vậy khoảng 6 lần gửi một phút, dưới mức 60. Mức 2.000 lần mỗi ngày thì phải học liên tục hơn 5 giờ mới chạm, khi đó câu vẫn nằm trên máy và tự gửi sau.
- **Lần sau quay lại:** mở bất kỳ trang bộ thẻ nào cũng gửi nốt câu còn giữ, của mọi bộ.
- **Thẻ vừa bị xoá ở máy khác:** server nói rõ thẻ nào không còn. Trang bỏ câu của thẻ đó, gửi lại phần còn lại rồi tải lại bộ. Nếu thẻ mất chỉ là thẻ bị chọn nhầm thì câu trả lời vẫn được gửi, bỏ mỗi chi tiết chọn nhầm.
- **Bộ đã bị xoá:** bỏ các câu đang giữ của bộ đó và báo một lần.
- **Server từ chối vì lý do khác (400, 403):** giữ câu, ngừng gửi lặp, hiện lỗi kèm nút thử lại. Riêng 403 được gửi lại một lần ngay: Spring đổi token XSRF ở mỗi phản hồi, nên một yêu cầu rời máy đúng lúc đó mang token cũ và bị từ chối oan.
- **Trình duyệt chặn lưu trữ:** vẫn học và gửi bình thường, đóng tab khi còn câu chưa gửi thì trình duyệt hỏi lại.
- **Trạng thái trên màn hình** là kết quả của server, phủ thêm các câu chưa gửi.

Mỗi câu kèm giờ trả lời. Thời gian làm chỉ gửi khi tab không bị ẩn trong lúc trả lời. Kiểm tra không gửi thời gian vì nhiều câu cùng nằm trên một trang.

## Sửa ở backend

Gồm Q1, Q10 và ba việc Kaneo ghi "nên xử lý cùng". Chưa có màn hình nào gọi API này nên đổi hợp đồng bây giờ không làm hỏng gì.

| Việc | Cách làm |
|---|---|
| Không tính hai lần (Q1) | Mỗi câu thêm `answerId` (UUID, bắt buộc). `vocabulary/V3` thêm cột `answer_id` vào `review_log`, duy nhất trong từng `review_state`. Câu đã có thì bỏ qua, vẫn trả thẻ như thường. Khoá dòng `deck` sẵn có làm các gói xếp hàng nên không cần khoá mới |
| Báo thẻ nào không còn | Mã lỗi mới `CARDS_GONE` (409), `details.itemIds` là các mã thẻ client đã gửi mà không còn trong bộ. Cả gói vẫn không ghi gì. Trước đây là `INVALID_REQUEST` chung |
| Chữ có ký tự vô hình, dấu tách rời | Khi lưu thẻ, tên bộ và khi tìm: chuẩn hoá NFC, bỏ ký tự rộng bằng không (trừ ký tự nối trong emoji). Chữ người học gõ khi ôn vẫn lưu nguyên |
| Ảnh bìa (Q10) | `GET /decks` thêm `coverTerm`: từ của thẻ đầu tiên, bộ trống thì `null`. Lấy một lần cho cả trang, không đọc hết thẻ |
| Chữ gõ 200 ký tự, nghĩa tới 1.000 | **Không cần sửa.** Chỉ gõ chiều Việt → Anh, mà từ tiếng Anh cũng tối đa 200. Ô nhập giới hạn 200 |

`answer_id` không thay khoá chính của `review_log`: BAND-65 đọc lịch sử theo khoá đó vì nó giữ thứ tự đã tính. Cột cho phép trống để không làm hỏng dòng cũ nếu có, còn API thì bắt buộc.

Cập nhật kèm: `openapi.json`, kiểu frontend, Bruno, câu báo lỗi vi và en, test backend.

## Chỗ design lệch với API

| Design vẽ | Làm ở đây | Lý do |
|---|---|---|
| Tab "Cộng đồng", nhãn "IELTS", lời giới thiệu ôn ngắt quãng | Bỏ | Chưa có dữ liệu |
| Nút nghe phát âm | Bỏ | BAND-67 |
| "Ôn lại sau 10 phút", "sau 6 ngày" dưới nút chấm | Bỏ | BAND-65 |
| Chuỗi ngày, điểm thưởng, chủ đề | Bỏ | Chưa có |
| "Sai chính tả nhẹ vẫn được tính gần đúng" | Bỏ | Q3 |
| Nút Học và Kiểm tra ngay trên ô bộ thẻ | Chọn trong trang bộ | Còn phải chọn chiều, và mỗi ô chỉ có một chỗ bấm |
| Mũi tên qua lại giữa các thẻ khi lật | Chuyển sang thẻ xem trước ở trang bộ | Trong lượt học, mỗi thẻ phải được chấm rồi mới qua thẻ sau |
| Kiểm tra báo đúng sai từng câu | Nộp rồi mới báo | Q6. Bố cục đó dùng cho Trắc nghiệm |

## Tổ chức code

| Phương án | Đánh giá |
|---|---|
| **A. Mỗi cách học một component, chung một hook cho lượt học và một hook gửi câu** (đề xuất) | Đúng quy ước một màn một file. BAND-66 dùng lại được phần gửi câu |
| B. Một component học có tham số cách học | Ít file hơn, nhưng ba màn khác nhau về phím, ô trả lời và cách chấm, sẽ thành nhiều nhánh `if` |
| C. Dùng lại `use-answers.ts` của phần làm bài | Không hợp: ở đó câu sau đè câu trước, ở đây mỗi lần trả lời là một dòng mới |

- `features/vocabulary/` theo cấu trúc trong [README frontend](../../../frontend/README.md). Chọn đáp án nhiễu, so chữ gõ, xếp thứ tự thẻ và hàng chờ gửi là hàm thuần trong `utils/`, có test riêng.
- Thẻ chỉ hiện dạng văn bản của React, không qua `markdown.tsx` hay `safe-html.tsx`.
- Không thêm thư viện, không thêm file CSS.
- **Đụng chỗ dùng chung**, sẽ ghi trong PR: thêm một mục và một icon động của lucide-animated cho thanh bên; chuyển `list-state.tsx` từ `features/practice` ra `components/`; chép `bu-celebrate.svg` từ `design/`. `list-filters.tsx` chỉ dùng lại phần URL và phân trang, không sửa, vì BAND-78 đang làm UI chung. Ô tìm kiếm viết riêng vì ô có sẵn gắn với bộ chọn kỳ thi.
- BAND-77 cũng thêm mục vào thanh bên và `messages/`. PR nào merge sau thì rebase.

**Trang riêng tư** phải sửa trong cùng PR, cả vi và en, kèm ngày cập nhật:

- Mục đích lưu lịch sử ôn đang ghi "Lên lịch ôn lại", mà lịch ôn chưa chạy. Đổi thành "Cho bạn thấy từ nào đã thuộc, từ nào hay quên".
- Đoạn về câu chưa gửi nằm trong trình duyệt đang chỉ nói lúc làm bài. Thêm lúc ôn từ.

## Tham chiếu giao diện

Bộ quy tắc của owner chia theo từng mặt. Với màn này, ba mặt quyết định là **Notion** (danh sách bộ thẻ là bảng điều khiển), **Aesop** (định hướng ảnh bìa) và **Pentagram** (cách trình bày một từ). Quizlet không thuộc bộ quy tắc. Owner chỉ định thêm làm mẫu cho **luồng dùng**, không lấy màu, hình hay chữ của họ.

| Mặt | Học từ | Áp dụng |
|---|---|---|
| Luồng của bộ thẻ | Quizlet | Trang bộ có thẻ xem trước lật được, các cách học, rồi danh sách từ. Dán danh sách để tạo nhiều thẻ |
| Định hướng ảnh bìa | Aesop | Một kiểu bìa cho mọi bộ, ít màu, chữ là hình ảnh chính. Không ảnh mạng, không hình ngẫu nhiên |
| Người mới | Duolingo | Tạo bộ xong vào thẳng thêm thẻ, thêm xong vào thẳng chỗ học |
| Tìm và lọc | Airbnb | Một ô tìm, trạng thái trên URL |
| Danh sách và form | Notion | Lưới bộ thẻ có bìa như Gallery view. Thêm thẻ như gõ bảng, thao tác phụ nằm trong menu |
| Trình bày thẻ | Pentagram | Từ là chữ lớn nhất màn hình, nghĩa và ví dụ nhỏ dần |
| Tối giản | Muji | Màn học bỏ thanh bên, mỗi lúc một câu |
| Chuyển động | Apple | Lật thẻ và đổi câu 150 đến 250 ms, tắt khi bật giảm chuyển động |
| Tương tác | Framer | Nút lưu dùng `MorphButton`, trạng thái lưu đổi chữ mềm |

Bu chỉ có ở danh sách trống và lúc xong lượt. Stripe không áp dụng vì đây không phải trang giới thiệu.

## Trạng thái phải có

| Tình huống | Người dùng thấy |
|---|---|
| Đang tải, rỗng | Khung chờ. Chưa có bộ nào khác với không có bộ khớp từ khoá |
| Mất mạng, 5xx | Đang học: dải vàng ghi số câu đang giữ trên máy, vẫn học tiếp. Trang khác: báo lỗi và nút thử lại |
| 401 | Về trang đăng nhập, câu chưa gửi còn nguyên |
| 403 | Gửi lại một lần. Vẫn 403 thì báo không có quyền, giữ câu trả lời, ngừng gửi lặp |
| 404 | Trang không tìm thấy, không nói bộ có tồn tại hay không |
| 409 | Đủ 100 bộ, bộ đủ 500 thẻ: báo ở form, giữ nguyên chữ đã nhập. Thẻ đã xoá: tự xử lý như trên |
| 429 | Form: số giây phải chờ. Gửi câu: tự chờ rồi gửi tiếp |

Làm hết mọi việc bằng bàn phím được. Đúng hay sai được trình đọc màn hình đọc lên. Phím số không chạy khi đang gõ trong ô chữ. Vùng chạm tối thiểu 44px, trên điện thoại bàn phím ảo không che ô gõ và nút kiểm.

## Ngoài phạm vi

Lịch ôn (BAND-65), trò chơi (66), ảnh trên từng thẻ, phát âm (67), AI (68), bộ công khai (69), "Biến ý thành câu" mà landing đang mô tả (BAND-82), nhập file CSV/XLSX, sắp xếp hay chuyển thẻ giữa các bộ, làm tiếp lượt đang dở, học khi mở trang lúc không có mạng.

## Nghiệm thu

| Tiêu chí Kaneo | Bằng chứng |
|---|---|
| Tạo bộ → thêm thẻ → học → sai rồi đúng → tải lại → kết quả còn → xoá, cả vi và en | Chạy thật trên Chrome qua proxy, ảnh từng bước |
| Mất mạng không mất câu trả lời | Ngắt mạng giữa lượt, trả lời tiếp, đóng tab, có mạng rồi mở lại. So với server |
| Không tính hai lần | Test backend gửi cùng gói hai lần, tuần tự và cùng lúc: số lần ôn chỉ tăng một. Trên trình duyệt chặn phản hồi sau khi server đã ghi, rồi để trang gửi lại |
| Thẻ bị xoá ở máy khác | Hai trình duyệt: một bên xoá thẻ khi bên kia đang học. Câu của thẻ khác vẫn vào |
| Payload HTML độc hại | Test component, và một bộ có `<script>`, `<img onerror>` trong từ và nghĩa trên trang thật, ở cả bốn cách học |
| Đủ trạng thái lỗi | Unit test cho từng mã ở bảng trên |
| Bàn phím và điện thoại | Học hết một lượt mỗi cách chỉ bằng bàn phím. Kiểm ở 360 và 1440 px |
| Bộ ít thẻ, thẻ trùng từ hoặc nghĩa | Unit test cho đáp án nhiễu và từ đồng nghĩa |
| Backend | `sh mvnw verify`. Chữ tách dấu tìm ra được bằng chữ gộp dấu |

## Rủi ro

- **Gói gửi muộn từ máy khác** được tính theo lúc server nhận, nên có thể đổi "Nhớ" thành "Quên". BAND-25 đã chấp nhận.
- **"Đã thuộc" dễ đạt:** thẻ sai rồi đúng trong cùng một lượt đã là "Nhớ". Chấp nhận tới khi có lịch ôn.
- **Câu chưa gửi có thể nằm lại trên máy dùng chung** cho tới khi chính người đó quay lại trang bộ thẻ. Chỉ xảy ra khi rời trang lúc mất mạng.
- **Bộ 500 thẻ** hiện hết trên một trang vì API trả cả bộ. Đã đo trên Chrome 360 px, CPU chậm 4 lần, bản dev: danh sách hiện sau khoảng 2,5 giây, lật và chấm dưới 50 ms, dán 500 dòng 1,5 giây. Chưa cần chia trang.
- **Tạo bộ lúc mất phản hồi** vẫn có thể ra hai bộ trùng tên nếu bấm lại. Người học thấy và xoá được, không đáng thêm mã chống trùng.
