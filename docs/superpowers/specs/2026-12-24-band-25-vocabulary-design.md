# BAND-25 — Bộ thẻ từ vựng và lưu kết quả ôn

**Owner đã duyệt · 24/12/2026** · Kaneo BAND-25 · [Kế hoạch triển khai](../plans/2026-12-24-band-25-vocabulary.md)

BAND-4 và BAND-22 đã xong nên task này làm được ngay. BAND-25 đang chặn BAND-30.

## Task này làm gì

Bản cũ có bộ thẻ (deck) với các thẻ hai mặt, và ba cách học: lật thẻ, học trắc nghiệm, kiểm tra. Bảng trong database v2 đã có từ BAND-12, nhưng module `vocabulary` chưa có dòng code nào.

Sau BAND-25:

- Người học tạo bộ thẻ, thêm, sửa, xoá từng thẻ, tìm bộ theo tên.
- Mỗi thẻ có từ, nghĩa, và nếu muốn thì thêm từ loại, phiên âm, câu ví dụ kèm bản dịch, cụm hay đi kèm.
- Kết quả ôn từng từ được lưu trên server, theo từng chiều Anh → Việt và Việt → Anh, kèm cách người học đã trả lời. Đổi máy vẫn còn.
- Danh sách bộ thẻ cho biết mỗi bộ có bao nhiêu từ và đã thuộc bao nhiêu.
- Không ai đọc hay sửa được bộ thẻ của người khác.

Task này chỉ có API, giống BAND-21 và BAND-22. Màn hình, mã chống gửi trùng `answerId`, mã lỗi `CARDS_GONE` và `coverTerm` thêm ở [BAND-64](2026-12-24-band-64-vocabulary-screens-design.md).

> [!IMPORTANT]
> **Bản cũ chưa từng lưu kết quả ôn.** Cả ba cách học chạy trong trình duyệt, đóng tab là mất. Server chỉ ghi "người này đã vào học bộ này". Kaneo yêu cầu fixture "thêm, **ôn** và xoá từ", nên phải chốt "ôn" ở server nghĩa là gì. Đó là Q1.

## Owner đã chốt

| # | Câu hỏi | Quyết định |
|---|---|---|
| Q1 | "Ôn" lưu gì trên server? | **Lưu đủ từng lần trả lời, chưa xếp lịch ôn.** Lịch lặp lại ngắt quãng là E1 |
| Q2 | Có giữ bộ thẻ công khai như bản cũ không? | **Chưa. Mọi bộ thẻ chỉ chủ của nó thấy.** Mở công khai là task riêng, có duyệt hoặc gỡ bài |
| Q3 | Màn hình làm ở đây hay tách? | **Tách task riêng, sau BAND-49**, vì dùng chung khung trang và sidebar đang làm ở đó |
| Q4 | Xoá bộ thẻ thì từ trong đó ra sao? | **Xoá luôn từ và lịch sử ôn**, như bản cũ. Không khôi phục được. Khi E1 có kho từ không thuộc bộ nào, owner có thể muốn giữ từ lại; lúc đó đổi bằng một migration |
| Q5 | Lưu bao nhiêu để sau này làm được lịch ôn và trò chơi kiểu Quizlet? | **Hướng B bên dưới** |

### Q1 — ba cách hiểu "ôn"

| Phương án | Đánh giá |
|---|---|
| A. Giữ y như cũ, server không lưu gì | Ít việc nhất. Fixture "ôn" không có gì để kiểm. Số "đã thuộc 44/60" trong design FlashcardIelts không làm được |
| **B. Lưu từng lần trả lời, chưa xếp lịch** (đã chọn) | Dùng đúng hai bảng `review_state` và `review_log` đã duyệt. E1 sau này chạy lại lịch sử để tính hạn ôn, không mất dữ liệu ôn từ hôm nay |
| C. Làm luôn lặp lại ngắt quãng | Phải chọn thuật toán, hàng chờ đến hạn, chấm câu gõ. Đây là E1, Kaneo ghi "chưa mở rộng E1" |

### Q5 — cái gì không bù được thì lưu từ ngày đầu

Phiên âm, audio, ảnh, chủ đề thì AI điền lúc nào cũng được. Người học đã trả lời thế nào thì không: không lưu lúc đó là mất.

| Phương án | Đánh giá |
|---|---|
| A. Chỉ lưu đúng hay sai | Ít việc nhất. Lịch sử ôn từ giờ tới E1 thiếu chi tiết mãi mãi |
| **B. Lưu đủ mỗi lần trả lời, mở thêm ô cho thẻ** (đã chọn) | Chỉ thêm hai cột, các cột khác đã có sẵn từ BAND-12 |
| C. Như B, và mỗi từ chỉ có một bản trong kho, bộ thẻ là cách gom nhóm | Một từ ở hai bộ chỉ phải nhớ một lần. Đổi lại phải xử lý từ nhiều nghĩa, và sửa ở bộ này thì bộ kia đổi theo. Gộp lại sau vẫn được từ lịch sử ôn |

| Tính năng sau này | Dữ liệu được lưu từ BAND-25 |
|---|---|
| "Quay lại đúng lúc sắp quên" (landing) | Lịch sử ôn kèm cách trả lời: tự gõ ra được chắc hơn đoán trắc nghiệm |
| "Nhìn nghĩa mà gõ ra từ" (landing) | Chữ đã gõ, để biết sai chính tả hay quên hẳn |
| Trắc nghiệm khó dần | Từ bị chọn nhầm, dùng làm đáp án nhiễu |
| Ghép cặp tính giờ | Thời gian trả lời. Cách trả lời mới và bảng kỷ lục thêm khi làm trò này |
| Điền chỗ trống | Câu ví dụ trên thẻ |

### Q2 — vì sao chưa mở công khai

- Bản cũ mặc định công khai, ai cũng tìm thấy. Bộ riêng tư thì chia sẻ bằng mật khẩu, và tên của nó vẫn hiện cho mọi người. Database v2 đã bỏ cột mật khẩu, chỉ còn `PRIVATE` và `PUBLIC`.
- BandUp nay cho người lạ đăng ký. Đề thi phải qua người duyệt, còn bộ thẻ công khai thì chưa có ai duyệt và chưa có nút gỡ. Mở sau thì dễ, đóng lại sau khi người ta đã dùng thì khó.
- Dữ liệu cũ đã mất, nên không ai mất bộ thẻ nào.

Nếu owner chọn mở ngay thì thêm: trường công khai khi tạo và sửa, danh sách cộng đồng, tên người đăng (cần `IdentityApi` của BAND-49), quyền gỡ cho người duyệt và admin, và đổi cách khoá khi ôn vì nhiều người ôn chung một bộ.

## Hướng làm

| Phương án sửa thẻ | Đánh giá |
|---|---|
| **A. Thêm, sửa, xoá từng thẻ theo ID** (đã chọn) | Sửa một thẻ không đụng tới thẻ khác, giữ được lịch sử ôn. Hai tab cùng thêm thẻ không xoá mất của nhau |
| B. Gửi lại cả bộ mỗi lần lưu, như bản cũ | Bản cũ xoá hết thẻ rồi tạo lại với ID mới. Giờ làm vậy là mất lịch sử ôn của cả bộ |

Mọi thao tác ghi trên một bộ đều khoá dòng `deck` trước. Bộ thẻ chỉ có một người dùng nên khoá này không làm ai chờ. Nó giải quyết cùng lúc ba việc: không vượt giới hạn số thẻ, không tính sót lần ôn nào khi hai request tới cùng lúc, không ôn một thẻ đang bị xoá.

## Ai làm được gì

| Việc | Học viên | Người duyệt | Admin |
|---|---|---|---|
| Tạo, xem, sửa, xoá, ôn bộ thẻ **của mình** | ✓ | ✓ | ✓ |
| Xem hoặc sửa bộ thẻ của người khác | | | |

Bộ của người khác trả 404, giống hệt ID không tồn tại, ở mọi route. Admin cũng vậy.

## API

Mọi route cần đăng nhập. Ghi dữ liệu cần `Origin` và `X-XSRF-TOKEN` như các route khác.

| Route `/api/v1` | Nội dung |
|---|---|
| `GET /decks` | Bộ thẻ của tôi, mới nhất trước. Lọc `query` theo tên, không phân biệt hoa thường. `page` từ 0, `size` mặc định 20, tối đa 100. Mỗi bộ có `itemCount` và `knownCount` |
| `POST /decks` | Tạo bộ: `title`, `description`, và `items` nếu muốn thêm thẻ luôn |
| `GET /decks/{deckId}` | Bộ thẻ, mọi thẻ theo thứ tự thêm vào, mỗi thẻ kèm kết quả ôn của cả hai chiều |
| `PUT /decks/{deckId}` | Sửa `title`, `description` |
| `DELETE /decks/{deckId}` | Xoá bộ, thẻ và lịch sử ôn |
| `POST /decks/{deckId}/items` | Thêm một hoặc nhiều thẻ |
| `PUT /decks/{deckId}/items/{itemId}` | Sửa một thẻ, giữ lịch sử ôn |
| `DELETE /decks/{deckId}/items/{itemId}` | Xoá thẻ và lịch sử ôn của nó |
| `POST /decks/{deckId}/reviews` | Ghi một hoặc nhiều lần trả lời, theo thứ tự gửi. Trả các thẻ vừa ôn kèm kết quả mới |

- Một thẻ là `{term, meaningVi, partOfSpeech, ipa, exampleEn, exampleVi, collocations}`. Chỉ hai trường đầu bắt buộc. Mặt trước cũ (`front`) thành `term`, mặt sau (`back`) thành `meaningVi`. Mặt sau là định nghĩa tiếng Anh cũng nhận. Sửa thẻ là thay cả thẻ: trường không gửi thì thành trống.
- Một lần trả lời là `{itemId, direction, activity, rating, typedAnswer, confusedItemId, durationMs, answeredAt}`. Bốn trường đầu bắt buộc.
  - `activity` là cách trả lời: `FLASHCARD` lật thẻ rồi tự chấm, `CHOICE` trắc nghiệm, `TYPING` gõ ra. Trò chơi mới thêm giá trị mới. Cả ba cách đổi kết quả ôn như nhau.
  - `typedAnswer` là chữ đã gõ, đúng hay sai đều lưu, chỉ đi với `TYPING`.
  - `confusedItemId` là thẻ bị chọn nhầm, phải nằm trong cùng bộ, chỉ đi với `CHOICE` trả lời sai.
  - `durationMs` là thời gian trả lời.
  - `answeredAt` là giờ trả lời, không gửi thì lấy giờ server nhận. Màn hình gửi theo lô nên giờ nhận có thể lệch sang ngày khác, làm sai chuỗi ngày học về sau. Đồng hồ máy người học có thể sai: giờ ở tương lai thành giờ nhận, giờ trước khi có thẻ thành giờ thêm thẻ, không lần trả lời nào bị từ chối vì giờ. (Thêm sau khi review code, owner duyệt 24/12/2026.)
- `direction` là `EN_VI` hoặc `VI_EN`. `rating` dùng bốn mức có sẵn trong database: `AGAIN` là sai, `HARD`, `GOOD`, `EASY` là đúng. Màn hình trắc nghiệm chỉ gửi `AGAIN` hoặc `GOOD`.
- Server tin kết quả trình duyệt gửi lên, vì người học thấy sẵn cả hai mặt thẻ và kết quả chỉ ảnh hưởng chính họ.
- Một lô sai một mục thì cả lô không ghi gì.
- Tạo bộ và thêm thẻ trả 201. Các route còn lại trả 200, xoá thì không có `data`.

| Mã lỗi | HTTP | Khi nào |
|---|---|---|
| `TOO_MANY_DECKS` | 409 | Đã có 100 bộ |
| `DECK_FULL` | 409 | Thêm thẻ làm bộ vượt 500 thẻ |
| `INVALID_REQUEST` | 400 | Chữ trống hoặc quá dài, lô rỗng hoặc quá lớn, ôn thẻ không thuộc bộ này, chữ gõ hoặc thẻ chọn nhầm không khớp cách trả lời |
| `NOT_FOUND` | 404 | Bộ hoặc thẻ không tồn tại, hoặc của người khác |
| `RATE_LIMITED` | 429 | Tạo bộ, thêm thẻ và ghi kết quả ôn quá nhanh |

## Kết quả ôn

Mỗi từ, mỗi chiều có một trạng thái. Thêm thẻ là tạo sẵn hai dòng `NEW`, một dòng mỗi chiều:

| Trạng thái đang có | Trả lời đúng | Trả lời sai |
|---|---|---|
| `NEW` (chưa ôn) | `REVIEW` | `LEARNING` |
| `LEARNING` | `REVIEW` | `LEARNING` |
| `REVIEW` | `REVIEW` | `RELEARNING`, thêm một lần quên |
| `RELEARNING` | `REVIEW` | `RELEARNING` |

- Tạo sẵn dòng `NEW` tốn thêm hai dòng mỗi thẻ, đổi lại "chưa ôn" là dữ liệu rõ ràng chứ không phải suy ra từ chỗ thiếu dòng. Màn VocabAdd của E1 cho chọn chiều ôn, khi đó chỉ cần tạo dòng cho chiều được chọn.
- **Đã thuộc** nghĩa là: đã ôn ít nhất một chiều, và lần trả lời gần nhất ở mọi chiều đã ôn đều đúng. Bản cũ ở chế độ nhanh cũng coi một lần đúng là xong thẻ.
- Mỗi lần trả lời thêm một dòng `review_log`, không sửa, không gộp. E1 dùng nó để tính lịch. API chưa trả lịch sử này vì chưa có màn hình nào cần.
- Cột `due_at` bắt buộc có giá trị nên được ghi bằng giờ thêm thẻ, rồi giờ vừa ôn, tức là "đến hạn ngay". `stability` và `difficulty` để trống. API không trả ba cột này để không ai tưởng đã có lịch.

## Giới hạn

| Thứ | Mức |
|---|---|
| Bộ thẻ mỗi người | 100 |
| Thẻ mỗi bộ | 500 |
| `title` / `description` | 200 / 1.000 ký tự |
| `term` / `meaningVi` | 200 / 1.000 ký tự |
| `partOfSpeech` / `ipa` | 50 / 200 ký tự |
| `exampleEn` / `exampleVi` | 1.000 ký tự mỗi ô |
| `collocations` | 20 cụm, mỗi cụm 200 ký tự |
| `typedAnswer` | 200 ký tự |
| Lần trả lời mỗi request | 100 |
| Tạo bộ, thêm thẻ, ghi kết quả ôn (tính chung) | 60 lần mỗi phút, 2.000 lần mỗi ngày |

Chữ được cắt khoảng trắng hai đầu. Nội dung là chữ thường, màn hình hiện dạng văn bản, không phải Markdown hay HTML. Không ghi log nội dung thẻ và chữ người học gõ. Xoá thẻ thì chữ đã gõ cũng mất.

## Dữ liệu

"Migration" ở đây chỉ là Flyway. Không có dữ liệu cũ để chuyển.

`vocabulary/V2`:

- Index `deck (owner_id)` cho danh sách của tôi.
- Ba khoá ngoại `vocab_item → deck`, `review_state → vocab_item`, `review_log → review_state` thành `ON DELETE CASCADE`. Hiện chúng chặn xoá, nên không xoá được từ nào đã ôn. Để database tự xoá thì không phải nạp hàng nghìn dòng lịch sử lên chỉ để xoá. Đây là ngoại lệ so với mặc định, giống BAND-21.

- `review_log` thêm `activity` (bắt buộc, `CHECK` ba giá trị) và `confused_item_id`. Cột sau trỏ tới `vocab_item`, có index, và tự về trống khi thẻ kia bị xoá. Bảng đang trống nên thêm cột bắt buộc được.

Đã chạy thử V1 và V2 trên Postgres 18: xoá một bộ thì thẻ, trạng thái và lịch sử ôn đi hết.

Còn hai khoá ngoại chặn xoá là `vocab_import → deck` và `missing_term → vocab_item`. Chưa có gì ghi vào hai bảng đó, nên E1 quyết khi dùng tới.

Số bảng vẫn là 67 (BAND-23 thêm ba bảng của billing). Mọi thẻ tạo ở đây có `source = MANUAL` và luôn thuộc một bộ. Mọi bộ có `visibility = PRIVATE`. `audio_key`, `topic_id`, `source_ref` để trống cho E1. `review_log.is_correct` cũng vậy: `rating` đã cho biết đúng hay sai.

## Đối chiếu API cũ (ADR-012)

| Endpoint cũ | Xử lý |
|---|---|
| `POST /quizlet/deck/create` | `POST /decks`. Bỏ công khai và mật khẩu (Q2) |
| `POST /quizlet/deck/{deckId}` | `GET /decks/{deckId}`. Bản cũ dùng POST để gửi mật khẩu |
| `GET /quizlet/deck` | `GET /decks`, chỉ bộ của tôi. Bản cũ liệt kê tên mọi bộ, kể cả bộ riêng tư. Giữ tìm theo tên. Bỏ `sortBy` tuỳ ý, lọc công khai và lọc "đã học" |
| `PUT /quizlet/deck/{deckId}/update` | `PUT /decks/{deckId}` cho tên và mô tả. Thẻ sửa bằng route riêng |
| `DELETE /quizlet/deck/{deckId}/delete` | `DELETE /decks/{deckId}` |
| `POST /quizlet/deck/{deckId}/card/create` | `POST /decks/{deckId}/items`. **Bản cũ không kiểm chủ**: ai cũng thêm thẻ được vào bộ người khác |
| `POST /quizlet/deck/{deckId}/card` | Gộp vào `GET /decks/{deckId}` |
| `PUT /quizlet/deck/card/{cardId}/update` | `PUT /decks/{deckId}/items/{itemId}` |
| `DELETE /quizlet/deck/card/{cardId}` | `DELETE /decks/{deckId}/items/{itemId}` |
| `POST /quizlet/deck/{deckId}/add-learner` | Thay bằng `POST /decks/{deckId}/reviews`. Số người học chỉ có nghĩa khi có bộ công khai |
| `GET /quizlet/stats`, `GET /quizlet/stats/completion-rate` | **Loại.** Thống kê toàn hệ thống, database v2 không còn bảng này |
| `POST /v1/flashcards/Document-upload-url`, `POST /v1/flashcards/FlashCard-generate` | **Hoãn sang E1.** Sinh thẻ từ PDF bằng AI cần gói trả phí (BAND-23), và production chưa chạy ai-service |

## Ngoài phạm vi

| Việc | Để ở đâu |
|---|---|
| Lặp lại ngắt quãng, từ đến hạn, chấm "gần đúng" | E1 |
| Kho từ không thuộc bộ nào, chủ đề, audio, AI bổ sung phần còn thiếu | E1 |
| Trò chơi (ghép cặp, điền chỗ trống...) và bảng kỷ lục | Task của từng trò |
| Nhập CSV/XLSX, "biến ý thành câu" | E1 |
| Màn hình flashcard: danh sách, tạo và sửa bộ, lật thẻ, học, kiểm tra | Đề xuất task mới, sau BAND-49 (Q3) |
| Bộ thẻ công khai | Đề xuất task mới nếu owner muốn (Q2) |
| Phát event cho chuỗi ngày học | BAND-27, khi có nơi nghe. `review_log` tính bù được, trừ những ngày chỉ ôn thẻ hoặc bộ đã xoá (Q4) |

**Ghi cho task màn hình.** Design FlashcardIelts có tab "Cộng đồng", nhãn "IELTS" và lời giới thiệu Kho từ có lặp lại ngắt quãng. Những thứ đó chưa có dữ liệu nên không hiện. Phiên âm ở FlashcardLearn chỉ hiện khi thẻ có. Xoá bộ và xoá thẻ cần hỏi lại vì không khôi phục được. Kết quả ôn nên gom lại gửi theo lô, mỗi câu kèm `answeredAt`: gửi từng câu một mà trả lời nhanh hơn 60 câu mỗi phút sẽ bị 429. Trang quyền riêng tư (BAND-51) nên kể thêm bộ thẻ, lịch sử ôn và chữ người học gõ khi ôn.

## Nghiệm thu

| Tiêu chí Kaneo | Bằng chứng tự động |
|---|---|
| Hồi quy thêm từ | Bộ thẻ dạng bản cũ (tên, mô tả, danh sách mặt trước và mặt sau) tạo và đọc lại đủ thẻ, đúng thứ tự. Thêm tiếp nhiều thẻ, sửa một thẻ, tìm theo tên không phân biệt hoa thường |
| Hồi quy ôn từ | Đúng, sai, quên rồi nhớ lại cho đúng trạng thái ở từng chiều. `knownCount` khớp. Sửa thẻ không mất kết quả ôn. Cách trả lời, chữ đã gõ, thẻ chọn nhầm và thời gian nằm đúng trong lịch sử |
| Hồi quy xoá từ | Xoá được thẻ **đã ôn** và bộ **đã ôn**, không còn dòng mồ côi. Thẻ và bộ khác còn nguyên |
| Không đọc được deck người khác | Người học khác, người duyệt và admin gọi cả bảy route theo ID đều nhận 404 giống hệt ID lạ, dữ liệu không đổi. Danh sách không có bộ người khác. Ẩn danh nhận 401 |
| Kiểm API | OpenAPI, kiểu frontend và Bruno khớp. Mã lỗi mới có câu tiếng Việt và tiếng Anh |
| Kiểm migration | Chạy từ database rỗng và chạy lại. Mọi khoá ngoại có index, đủ 67 bảng |
| Dùng cùng lúc | Nhiều request thêm thẻ gần mức 500 không vượt 500. 8 request ôn cùng một từ đều thành công và đều được tính, đủ 8 dòng lịch sử |

## Rủi ro

- **Gửi lại khi mạng chập chờn** có thể thêm trùng thẻ hoặc tính thừa một lần ôn. Bản cũ cũng vậy. Hậu quả nhỏ và người học xoá được thẻ thừa.
- **"Đã thuộc" dễ tính**: trắc nghiệm bốn đáp án đoán mò đúng 25%. Chấp nhận tới khi E1 thay bằng lịch ôn.
- **Giới hạn 100 bộ có thể vượt vài bộ** khi một người gửi nhiều request tạo cùng lúc. Không đáng thêm khoá.
- **BAND-23 và BAND-49 chạy song song** và cũng sửa `openapi.json`. Nhánh merge sau sinh lại file.
