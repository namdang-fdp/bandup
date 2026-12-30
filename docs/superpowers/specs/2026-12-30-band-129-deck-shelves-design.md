# BAND-129: Bộ thẻ cho biết học gì tiếp

**Owner đã duyệt ngày 30/12/2026, gồm mọi đề xuất ở "Owner cần quyết"** · Kaneo BAND-129

## Vấn đề

Trang Bộ thẻ là một lưới xếp theo ngày tạo và một ô tìm. Ô tìm chỉ giúp người đã biết mình muốn gì. Tên bị cắt đúng chỗ khác nhau: "VSTEP Collection Đề 5 –…".

Đo trên production ngày 30/12/2026:

- 65 bộ, 40 bộ đang chia sẻ. Kho có 28 bộ theo bài đọc, 4 bộ paraphrase, 4 bộ cụm từ, và 20 bộ Cam 17 đang chờ duyệt.
- Tên bắt đầu bằng tên sách. Bộ không có chủ đề hay loại. Chủ đề chỉ nằm trên từng từ, và 20 bộ VSTEP không có.
- Người mới có trang Bộ thẻ trống. Muốn học phải vào kho, mở một bộ, lưu về, rồi mới chọn cách học.

## Kết quả cần có

- Mở trang là thấy một bộ nên học và lý do.
- Từ một bộ trong kho tới lúc học mất hai lần bấm.
- Tên thẻ đọc hết được và không có tên sách.
- Trang không có chữ giải thích cách dùng.

**Không làm:** khác nhau theo kỳ thi (bàn sau), đổi các kiểu học, đổi lịch ôn, gợi ý bằng AI, nối bộ thẻ với bài đọc vừa làm.

## Giao diện

`/decks` có hai tab: **Khám phá** (mặc định) và **Của tôi**. `/decks/shared` chuyển hướng về `/decks`. `/decks/shared/[id]` giữ nguyên để link cũ còn chạy.

### Tab Khám phá

1. **Học bộ này**: một thẻ lớn như "Hôm nay làm bài này" của Luyện đề, có lý do, nút `Học` và `Đổi bộ khác`.
2. **Đang học**: kệ các bộ của tôi đã học dở, mới học nhất trước.
3. Mỗi loại một kệ từ kho: **Từ trong bài đọc**, **Cụm từ cho Viết và Nói**, **Paraphrase**. Loại khác gom vào kệ **Khác**. Kệ trống thì không hiện.
4. `Xem tất cả` của một kệ mở lưới của loại đó, có hàng nút chủ đề và ô tìm nhỏ bên phải, như Luyện đề. Chỉ hiện chủ đề đang có bộ.

Kệ dùng lại thành phần kệ của `practice-all.tsx`. Tách nó ra `components/` để hai trang dùng chung, không viết bản thứ hai.

Chọn bộ gợi ý theo thứ tự, lấy bộ đầu tiên tìm được. `Đổi bộ khác` đi tiếp trong danh sách, hết thì quay lại đầu.

| Thứ tự | Điều kiện | Lý do hiện ra |
|---|---|---|
| 1 | Bộ của tôi đã học, còn từ chưa thuộc, mới học nhất trước | "Bạn thuộc 5/13 từ" |
| 2 | Bộ trong kho chưa lưu, cùng chủ đề với bộ tôi học gần nhất | "Cùng chủ đề Môi trường" |
| 3 | Bộ của tôi chưa học lần nào | Không hiện lý do |
| 4 | Bộ trong kho chưa lưu, mới nhất | Không hiện lý do |

Từ tới hạn ôn không nằm ở đây, vì trang Ôn từ vựng đã lo.

### Thẻ

- Bìa: giữ xấp thẻ có từ đầu tiên. Nền chọn theo chủ đề để cùng chủ đề thì cùng màu; không có chủ đề thì như hiện nay. Nhãn trên bìa là chủ đề.
- Tên tối đa hai dòng, không cắt một dòng.
- Dòng dưới: số từ. Bộ của tôi thêm thanh tiến độ. Bộ trong kho đã lưu thì có nhãn "Đã lưu" và mở bản của tôi.
- Bỏ "Đang chia sẻ" và menu ba chấm khỏi tab Khám phá. Tab Của tôi giữ cả hai.

### Bấm vào bộ trong kho

Mở `Dialog`: tên, số từ, xem trước năm từ đầu kèm nghĩa, nút chính **Học bộ này** và link `Xem hết`. Nút gọi `POST /shared-decks/{id}/copy` rồi mở `/decks/{id mới}`. Bấm hai lần không được tạo hai bản.

Xem trước không cần API mới: dùng `GET /shared-decks/{id}`.

### Tab Của tôi

Lưới hiện nay với ô tìm, `Tạo bộ`, menu, trạng thái chia sẻ. Trống thì có nút sang Khám phá.

Trang dùng được ở 390 px, bằng bàn phím và với màn hình đọc.

## Dữ liệu

Thêm vào `vocabulary.deck` và `vocabulary.deck_submission`, đều được để trống:

| Cột | Giá trị |
|---|---|
| `kind` | `READING`, `COLLOCATION`, `PARAPHRASE`, `SPELLING` |
| `topic` | cùng danh sách mã với `content.test.topic`, có CHECK |
| `source` | chữ, tối đa 200, ví dụ "Cambridge 18 Test 1 – P1" |

Thêm vào `vocabulary.deck`: `copied_from uuid`, khoá ngoại tới `deck`, `ON DELETE SET NULL`, có index `(owner_id, copied_from)`.

- Module vocabulary không import enum của content. Khai báo enum riêng cùng mã, có test so hai danh sách.
- `DeckSubmission` chép ba cột khi gửi duyệt. `copySharedDeck` chép ba cột và ghi `copied_from`.
- Bản đã lưu trước thay đổi này không biết từ đâu ra. Chấp nhận, không đoán.
- `source` chỉ người gửi, người duyệt và admin thấy. Không trả trong API của kho.

API:

- `GET /decks`: thêm `kind`, `topic`, `lastStudiedAt` (lần ôn mới nhất của mọi từ trong bộ).
- `GET /shared-decks`: thêm `kind`, `topic`, `savedDeckId` (bản mới nhất của người gọi, hoặc null) và bộ lọc `kind`.
- Tạo và sửa bộ, `CreateDeckRequest` của MCP và intake: nhận `kind`, `topic`, `source`. `describe_type` nói rõ ba trường. `get_item` và `update_item` giữ được chúng.
- Hộp tạo và sửa bộ có thêm ô chủ đề, không bắt buộc. `kind` và `source` chỉ có ở trang duyệt của admin và MCP.
- Trang Khám phá gọi hai danh sách với `size=100` rồi xếp kệ ở trình duyệt. Ghi `shortcut:` tại chỗ: kho quá 100 bộ thì lấy theo từng kệ.

### Đổi dữ liệu đang có

Migration sửa `deck` và `deck_submission` (mọi trạng thái), chỉ với bộ có tên đúng mẫu. Bộ khác giữ nguyên.

| Tên cũ | Tên mới | `source` | `kind` |
|---|---|---|---|
| `<sách> – P1: Urban farming` | `Urban farming` | `<sách> – P1` | `READING` |
| `<sách> – Cụm từ cho Viết và Nói` | theo bảng dưới | `<sách>` | `COLLOCATION` |
| `<sách> – Paraphrase` | theo bảng dưới | `<sách>` | `PARAPHRASE` |

`<sách>` là `Cambridge <số> Test <số>` hoặc `VSTEP Collection Đề <số>`.

| Sách | Cụm từ | Paraphrase |
|---|---|---|
| Cambridge 17 Test 1 | Rủi ro, lịch sử, hàng xóm | Tàu điện ngầm, sân vận động, vua Charles II |
| Cambridge 17 Test 2 | Điện thoại, ngân sách, đọc sách | Cuộn sách Biển Chết, cà chua, sáng tạo |
| Cambridge 17 Test 3 | Làm việc ở nước ngoài, chi tiêu | Hổ Tasmania, dầu cọ, nhà chọc trời |
| Cambridge 17 Test 4 | Y học thay thế, quản lý thời gian | Dơi, giáo dục và kinh tế, cờ vua |
| Cambridge 18 Test 1 | Khoa học, đô thị hoá, nấu ăn | Trồng trọt đô thị, rừng, rác vũ trụ |
| Cambridge 18 Test 2 | Đại học, du lịch, thu nhập | Stonehenge, AI, thành phố lý tưởng |
| Cambridge 18 Test 3 | Nông thôn và thành thị, gia đình | Vật liệu xây dựng, xe hơi nước, lớp học |
| Cambridge 18 Test 4 | Dân số già, bạn bè, giá cả | Mái nhà xanh, tư duy phát triển, Wegener |

Chủ đề của bộ bài đọc:

| `topic` | Bộ |
|---|---|
| `ENVIRONMENT` | Urban farming · Forest management · Beyond concrete · Green roofs · Palm oil · Ocean energy |
| `SCIENCE` | Space junk · Alfred Wegener · Domesticating the tomato · Insight or evolution? · Blindfold chess · Symbiosis · Earth and seismic waves · The Solar System · Nitrogen fixation · Louis Pasteur |
| `TECHNOLOGY` | Living with AI · The steam car |
| `HISTORY` | Stonehenge · The Dead Sea Scrolls · To catch a king · The journey West · Library of Alexandria · Daniel Boone · Women's suffrage · The Oregon dispute |
| `CULTURE` | Leonardo's ideal city · Stadiums: past, present and future · Building the Skyline · American literature · Row houses · Pottery |
| `NATURE` | The thylacine · Bats to the rescue · Great horned owls · Pacific islands · Desert animals · Glaciers |
| `EDUCATION` | Mixed-ability classes · The growth mindset · Education and economic growth |
| `TRAVEL` | The London underground railway |
| `HEALTH` | Food allergies |
| `WORK` | Women entrepreneurs |

Bộ cụm từ và paraphrase để trống `topic`, vì mỗi bộ có nhiều chủ đề.

Bộ Cam 17 có thể được duyệt trước hoặc sau khi migration chạy, cả hai đều phải đúng. Hash của gói intake không tính lại.

## Kiểm thử

- Backend: migration trên tên đúng mẫu, sai mẫu, đang chờ duyệt, đã đăng; lưu về chép đủ và ghi `copied_from`; `savedDeckId` chỉ của người gọi; xoá bộ gốc không làm mất bản đã lưu; `source` không lộ trong API của kho; MCP gửi, đọc lại, sửa vẫn giữ ba trường; gói cũ không có ba trường vẫn nhận.
- Frontend: từng dòng của bảng gợi ý, đổi bộ khác, kệ trống không hiện, người mới chưa có bộ nào, bộ đã lưu mở bản của tôi, bấm `Học bộ này` hai lần, link cũ `/decks/shared`, 390 px, bàn phím.
- Tạo lại `openapi.json` và `schema.d.ts`. Đủ vi và en. Sửa hình trong hộp giới thiệu trang nếu không còn khớp.
- Bộ kiểm thử đầy đủ để CI chạy.

## Tranh chấp với việc khác

- Migration ở schema vocabulary: lấy số trống kế tiếp từ `main` mới nhất. PR #116 và #117 không đụng schema này.
- `messages/*.json`, `openapi.json`, `schema.d.ts`: ai merge sau thì tạo lại hai file sau.
- BAND-130 sửa trang làm bài Viết, không gặp trang này.

Một nhánh, một PR tiếng Anh. Không cần khoá thật nào. Không tự merge.

## Owner cần quyết

1. Gộp kho vào trang Bộ thẻ như trên. Đề xuất: có, vì người mới đang thấy trang trống.
2. Tên mới của 8 bộ cụm từ và 8 bộ paraphrase trong bảng.
