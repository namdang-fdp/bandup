# BAND-131: Làm xong bài là học được từ của bài

**Owner duyệt ngày 30/12/2026** · Kaneo BAND-131 · Bắt đầu sau khi BAND-129 merge

## Vấn đề

Mỗi bài đọc đã có một bộ thẻ, nhưng hệ thống không biết bộ nào của bài nào. Làm xong bài, người học không được dẫn tới đó. Từ họ bấm lưu khi đọc nằm ở cuối trang Xem lại; phải tự gõ nghĩa từng từ rồi mới vào được bộ thẻ. Trang kết quả và lịch sử không nhắc gì tới chúng.

Đo trên production ngày 30/12/2026:

- 32 bộ theo bài đọc đang chia sẻ (12 Cam 18, 20 VSTEP) và 12 bộ Cam 17 chờ duyệt. 4 bộ của VSTEP Đề 1 chưa có bài đọc tương ứng.
- Trong 40 bộ ghép được với bài đọc có 500 thẻ: 465 từ xuất hiện nguyên văn trong bài, 498 thẻ có câu nguồn tìm thấy trong bài.
- 473 câu hỏi của các bài đó: 455 câu biết chỗ chứa đáp án. 126 câu có từ của bộ ngay trong đoạn trích, 277 câu có trong khoảng 100 ký tự quanh nó. Vậy phần "từ trong câu này" sẽ hiện ở khoảng một phần tư đến hơn một nửa số câu sai.

## Kết quả cần có

- Nộp bài xong, từ đã lưu tự vào bộ thẻ và lịch ôn, có nghĩa sẵn khi hệ thống biết nghĩa.
- Từ trang kết quả tới lúc học bộ thẻ của bài: một lần bấm.
- Câu sai chỉ ra từ có thể đã gây vướng.
- Bộ thẻ dẫn ngược về bài đọc, và mời làm lại bài khi đã thuộc từ.

**Không làm:** hiện bộ thẻ hay nghĩa trước khi nộp; tự thêm cả bộ của bài vào lịch ôn; soạn bộ từ cho bài Nghe (task nội dung riêng); AI sinh cả bộ thẻ; tra từ bất kỳ khi xem lại bài.

## Cách nối đã chọn

| Cách | Đánh đổi |
|---|---|
| **Bộ thẻ lưu mã đề và mã phần** (chọn) | Đổi tên không đứt. Phải nối một lần cho bộ cũ |
| So tên lúc hiển thị | Không cần cột mới, nhưng đổi tên là đứt, và BAND-129 vừa đổi hết tên |
| Lưu mã bộ thẻ trong đề | Module `content` phải biết `vocabulary`, ngược chiều phụ thuộc |

## Giao diện

### Trang kết quả: ô "Từ vựng bài này"

Nằm ngay dưới danh sách câu của các phần. Có hai mục, mục nào trống thì ẩn, cả hai trống thì ẩn ô.

- **Từ bạn đã lưu.** Mỗi dòng có từ, nghĩa, nút sửa. Nghĩa do AI điền có nhãn `Bu điền`, sửa xong thì mất nhãn. Đang chờ nghĩa thì hiện khung chờ, trang tự hỏi lại tối đa 60 giây. Không có nghĩa thì hiện ô nhập; nhập xong từ mới vào bộ. Từ đã có trong bộ khác của người học thì ghi "Đã có trong {bộ}" và không thêm lần hai.
- **Bộ thẻ của bài.** Tên, số từ, số từ đã thuộc, nút `Học`. Bấm thì lưu về nếu chưa có rồi mở bộ của tôi. Bài có nhiều phần thì mỗi phần một dòng.

Cùng ô có một dòng `3 chỗ tô · 2 ghi chú`, bấm vào mở trang Xem lại. Không có thì ẩn.

Thi thử không có từ đã lưu, nhưng trang kết quả của nó vẫn hiện bộ thẻ của từng phần.

### Trang Xem lại

- **Dưới lời giải của câu sai hoặc bỏ trống:** "Từ trong câu này", tối đa ba từ nằm trong câu chứa đáp án, từ chưa thuộc trước. Mỗi từ có nghĩa và nút lưu. Không nói rằng từ đó chắc chắn là lý do làm sai.
- **Trong bài đọc:** từ thuộc bộ thẻ có gạch chấm mảnh, khác kiểu của từ đã lưu. Bấm hoặc Enter thì mở ô nhỏ: phiên âm, từ loại, nghĩa, nút lưu. Nút `Từ vựng` trong thanh công cụ tắt hoặc bật, mặc định bật, nhớ lựa chọn trên máy. Chỗ tô và dẫn chứng của "Xem trong bài" luôn nổi hơn.
- Khối "Từ đã lưu" ở cuối trang được thay bằng danh sách của trang kết quả, dùng chung một thành phần.

### Trang bộ thẻ

Bộ trong kho và bản đã lưu về có nút `Đọc bài này`, mở hộp bắt đầu của đúng phần đó. Đã nộp phần đó rồi thì có thêm `Xem lại bài`. Đề không còn mở thì ẩn nút đọc.

**Dòng nguồn**, owner thêm ngày 30/12/2026: một dòng nhỏ cho biết bộ thẻ lấy từ đâu, như `12 từ · Cambridge 17 Test 3, bài đọc 2`.

- Hiện ở hộp xem trước của trang Khám phá, trang bộ trong kho và trang bộ của tôi, kể cả bản đã lưu về. Không hiện trên thẻ ở các kệ và không đưa vào tên.
- Lấy từ `deck.source`. Đuôi ` – P<số>` đổi thành "bài đọc <số>" (en: "passage <số>"); chữ khác giữ nguyên. Không có `source` thì không hiện gì.

### Làm lại bài khi đã thuộc từ

Mời làm lại khi đủ cả bốn điều kiện:

1. Đã thuộc từ 80% số thẻ của bộ thuộc bài. "Thuộc" theo cách đếm sẵn có của trang Bộ thẻ.
2. Lần nộp gần nhất của phần đó cách ít nhất 7 ngày.
3. Lần đó chưa đúng hết.
4. Không có lượt làm dở của phần đó.

Lời mời "Bạn đã thuộc 11/13 từ của bài này" hiện ở trang bộ thẻ, và là lý do đứng đầu trong "Hôm nay làm bài này" của Luyện đề.

Nộp xong một phần từng làm thì trang kết quả hiện `Lần trước 8/13 · Lần này 11/13`, có cả khi giảm. Chỉ so cùng phần và cùng tổng số câu. Không viết rằng điểm tăng nhờ học từ, vì người học có thể còn nhớ đáp án.

### Sửa kèm: tab "Tất cả" trống

Ai đã làm hết mọi bài của một kỳ thi thì tab "Tất cả" của Luyện đề không hiện gì. Khi không còn bài chưa làm, hiện "Bạn đã làm hết bài {kỳ thi}" và các kệ gồm bài đã làm, để chọn làm lại.

Mọi màn dùng được ở 390 px, bằng bàn phím và với màn hình đọc. Không có chữ hướng dẫn cách dùng.

## Dữ liệu

Schema `vocabulary`, một migration, lấy số trống kế tiếp:

- `deck` và `deck_submission` thêm `test_id uuid` và `part_code text`. Cùng có hoặc cùng trống. Không có khoá ngoại sang schema khác. Có index `(test_id, part_code)`.
- `deck` thêm `saved_words boolean NOT NULL DEFAULT false`, unique một phần theo `owner_id` khi là `true`. Đây là bộ "Từ tôi đã lưu", tạo khi có từ đầu tiên. Người học đổi tên hay xoá được; xoá thì lần sau tạo lại. Không tính vào giới hạn 100 bộ.
- Bảng mới `saved_word`:

| Cột | Nội dung |
|---|---|
| `id`, `owner_id`, `attempt_id`, `test_id`, `part_code` | Của ai, từ lượt làm nào |
| `term`, `sentence`, `start` | Như trong `section_marks.words` |
| `status` | `WAITING`, `READY`, `NEEDS_MEANING`, `KNOWN_BEFORE` |
| `vocab_item_id` | Thẻ đã tạo hoặc thẻ có sẵn. `ON DELETE SET NULL` |

Unique `(attempt_id, part_code, start)`, để sự kiện chạy lại không tạo bản thứ hai.

Bộ "Từ tôi đã lưu" đầy 500 thẻ thì từ ở lại `NEEDS_MEANING`, và trang kết quả cho chọn bộ khác bằng `SaveCards`.

### Đề có phiên bản mới

Đề sửa rồi đăng lại có mã mới. So bằng `ContentApi.versions`, mở bài bằng `publishedVersions`. Bộ thẻ nối với bản nào cũng dùng được cho mọi bản của đề đó.

## Nối bộ thẻ với bài đọc

- Người duyệt chọn đề và phần trên trang duyệt bộ thẻ. MCP và `CreateDeckRequest` nhận `testId` và `partCode`, không bắt buộc; `describe_type`, `get_item`, `update_item` giữ được hai trường.
- Job tự nối bộ `READING` chưa có mã, dựa vào `source` mà BAND-129 đã tách. Chạy khi khởi động, mỗi ngày một lần, và khi có bộ được đăng.
- Chuẩn hoá cả hai bên: chữ thường, bỏ dấu gạch và khoảng trắng thừa, bỏ từ `ielts` và `reading`. "Cambridge 18 Test 1 – P1" khớp `READING_PASSAGE_1` của "Cambridge IELTS 18 – Test 1". Các phiên bản của cùng một đề tính là một. Khớp đúng một đề mới nối; không thì để trống và không đoán.
- Mã người duyệt đã chọn thì job không ghi đè. Bỏ nối bằng tay cũng phải được nhớ.
- Mỗi phần chỉ hiện một bộ: bộ đang chia sẻ, đăng mới nhất.
- `test_id` và `part_code` được chép sang `deck_submission` khi gửi duyệt, và sang bản lưu về.

Nối nhận mọi mã phần, kể cả bài Nghe. Khi có bộ từ cho bài Nghe thì ô ở trang kết quả tự chạy, chỉ không có phần đánh dấu trong bài.

## Từ đã lưu đi đâu khi nộp

1. `vocabulary` nghe `AttemptSubmittedEvent`, hỏi từ đã lưu qua `PracticeApi`. Nộp do hết giờ cũng phát sự kiện này.
2. Người học đã có thẻ cùng từ, không phân biệt hoa thường: `KNOWN_BEFORE`.
3. Chỗ đã lưu trùng đúng từ của bộ thẻ thuộc bài: chép cả thẻ. Trùng nghĩa là cùng vị trí trong bài sau khi nới tới hết chữ, hoặc cùng chữ. Chỉ chạm một phần, như "food" trong "urban food production", thì không tính.
4. Còn lại hỏi AI một lần cho cả lượt làm. Có nghĩa thì tạo thẻ với `source = AI`; câu trong bài là câu nguồn.
5. AI tắt, lỗi, hết lượt hoặc trả thiếu: `NEEDS_MEANING`.

Lỗi ở đây không được ảnh hưởng tới việc nộp bài hay trang kết quả.

**Lượt làm trước khi có tính năng:** trang kết quả hiện từ đã lưu kèm nút `Thêm vào bộ thẻ`. Nút này chạy bước 2 và 3, từ còn lại thì người học tự nhập nghĩa. **Không gửi các từ này cho AI**, vì lúc họ lưu, trang quyền riêng tư nói là không gửi.

Lượt nộp khi công tắc AI tắt vẫn tự chạy bước 2 và 3. Từ còn lại ở `NEEDS_MEANING`, bật công tắc sau này cũng không gửi chúng đi.

## AI

- Use case `word-meanings` trong `ai-service`, tuyến `SMALL`, trả nghĩa tiếng Việt theo đúng câu và từ loại cho từng từ. Phiên âm lấy từ `pronunciation.py`, không hỏi AI.
- Chỉ gửi từ và câu chứa nó, bọc `Untrusted`. Trả thiếu hay thừa từ thì xử lý như `clip-translation`.
- Tối đa 30 từ mỗi lượt làm, 60 từ mỗi người một ngày, 1.500 từ cho tất cả một ngày, theo ngày Việt Nam. Ghi chi phí vào sổ như mọi use case.
- Công tắc `WORD_MEANINGS` dưới `AI` trên trang admin, **mặc định tắt**. Tắt thì mọi phần khác vẫn chạy, từ không có trong bộ thẻ thì người học tự nhập nghĩa. Chỉ bật sau khi trang quyền riêng tư mới đã lên production.

## API và ranh giới module

- `vocabulary` gọi thêm `PracticeApi` và `ContentApi`. Không có vòng: `practice` và `content` không gọi `vocabulary`. Cập nhật `docs/architecture/modules.md` và test ranh giới.
- `PracticeApi` thêm một hàm trả bài đã nộp cho `vocabulary`: người làm, đề, các phần, chữ của bài đọc theo `PassagePolicy`, từ đã lưu, số chỗ tô và ghi chú. Không trả nội dung ghi chú và giấy nháp.
- `PracticeApi` thêm một hàm trả lần nộp gần nhất và điểm của từng phần, cho lời mời làm lại.

| API | Việc |
|---|---|
| `GET /api/v1/attempts/{id}/words` | Từ đã lưu, bộ thẻ của từng phần, vị trí từng từ trong bài, số chỗ tô và ghi chú |
| `POST /api/v1/attempts/{id}/words` | Thêm từ của lượt làm cũ, hoặc một từ của bộ thẻ khi xem lại bài |
| `PUT /api/v1/saved-words/{id}` | Nhập hoặc sửa nghĩa |
| `GET /api/v1/reading-returns` | Các phần nên làm lại |

- `GET /shared-decks/{id}` và `GET /decks/{id}` thêm đề, phần và lượt nộp gần nhất của người gọi.
- Hai API đó cũng trả `source`. BAND-129 giấu trường này khỏi kho; nay người học được thấy, sau khi người duyệt đã xem. Danh sách `GET /shared-decks` vẫn không trả. Sửa test, mô tả trường và mô tả của MCP đang nói `source` chỉ dành cho người gửi và người duyệt.
- Hai API theo lượt làm chỉ trả cho chủ lượt làm, chỉ sau khi nộp, và phải qua `checkExamSeal`. Đang thi thử đề đó thì nhận `TEST_UNDER_EXAM`.
- Vị trí của từ: tìm câu nguồn của thẻ trong bài rồi tìm từ trong câu đó; không có thì tìm từ nguyên vẹn trong cả bài. Không thấy thì không đánh dấu. Xuất hiện nhiều lần thì đánh dấu lần đầu. Vị trí dùng chung hệ với chỗ tô và `evidence`.
- Trình duyệt tự ghép từ với câu sai bằng cách so vị trí với `evidence`, không cần API thêm.

## Quyền riêng tư

Owner muốn sửa trang này sau cùng, nên đây là commit cuối của PR và công tắc AI tắt cho tới lúc đó. Trang quyền riêng tư đang ghi từ đã lưu "Không gửi cho AI". Sửa, vi và en: chỗ tô, ghi chú, giấy nháp và phương án đã gạch vẫn không gửi; **từ đã lưu và câu chứa nó được gửi cho AI để điền nghĩa, không kèm tên hay email**. Cập nhật `docs/architecture/personal-data.md`. Xoá tài khoản xoá cả `saved_word`. Không ghi từ hay câu vào log.

## Kiểm thử

- Nối: đúng mẫu của Cambridge và VSTEP, hai đề cùng tên, nhiều phiên bản, chưa có đề, người duyệt đã chọn hoặc đã bỏ nối, chạy hai lần.
- Nộp bài: sự kiện đến hai lần, nộp do hết giờ, thi thử, không có từ nào, từ đã có trong bộ khác, trùng đúng và chỉ chạm một phần, bộ đầy, đã xoá bộ, AI tắt, lỗi, trả thiếu, hết lượt. Mọi trường hợp vẫn nộp được bài.
- Quyền: người khác, chưa nộp, đang thi thử đề đó. Bộ thẻ chưa duyệt không lộ.
- Riêng tư: lượt làm cũ không gọi AI; ghi chú không đi qua `PracticeApi`; xoá tài khoản sạch.
- Vị trí từ: Markdown, dấu nháy cong, từ lặp, từ ở hai đoạn. Dùng chung fixture của BAND-117.
- Làm lại: từng điều kiện, mốc 80% và 7 ngày, đề có phiên bản mới, điểm giảm.
- Frontend: ô ở trang kết quả với đủ trạng thái, bấm `Học` hai lần, nhãn `Bu điền` mất khi sửa, tối đa ba từ dưới câu sai, tắt đánh dấu từ, chỗ tô và từ chồng nhau, tab "Tất cả" khi làm hết bài.
- Dòng nguồn: có đuôi bài đọc, không có đuôi, không có nguồn, bản đã lưu về; không có trên kệ; bộ chưa duyệt không lộ.
- Trong trình duyệt ở 1280 và 390 px: trang Xem lại không cuộn cả trang.
- Dùng AI giả. Fixture tự viết, không đưa đề Cambridge vào Git. Tạo lại `openapi.json` và `schema.d.ts`. Đủ vi và en. Bộ kiểm thử đầy đủ để CI chạy.

## Tranh chấp với việc khác

- **BAND-129** thêm `kind`, `source`, `copied_from` và hộp "Học bộ này". Task này cần cả bốn, nên chỉ bắt đầu sau khi nó merge.
- **BAND-128 và BAND-130** sửa trang làm bài và trang Xem lại. Nên làm sau cả hai để không sửa cùng file.
- Alley (PR #117) không đụng các màn này. `messages/*.json`, `openapi.json`, `schema.d.ts`: ai merge sau thì tạo lại hai file sau.

Một nhánh, một PR tiếng Anh, commit tách theo phần. Không cần khoá thật nào. Không tự merge.

## Owner đã quyết ngày 30/12/2026

- Từ đã lưu tự vào bộ "Từ tôi đã lưu" khi nộp bài, không hỏi lại.
- Làm đủ năm phần đề xuất, thêm lời mời làm lại bài sau khi thuộc từ. Bộ từ cho bài Nghe soạn riêng.
- Trang quyền riêng tư được đổi, làm sau cùng.
- Mời làm lại khi thuộc 80% số từ và đã qua 7 ngày.
- Tên bộ thẻ không có tên sách; nguồn là một dòng nhỏ bên trong bộ.
