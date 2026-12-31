# BAND-147: Từ điển BandUp cho từ đã lưu

Trạng thái: owner đã duyệt ngày 31/12/2026. Thay phần AI của [BAND-131](2026-12-30-band-131-reading-words-design.md).

## Mục đích

Người học lưu từ khi đọc, nộp bài xong thì thấy nghĩa và phiên âm giọng Anh ngay. Không gọi AI, không tốn tiền theo số bài.

## Các cách đã cân nhắc

| Cách | Được | Mất |
|---|---|---|
| **A. Từ điển có sẵn, người học chọn nghĩa (owner chọn 31/12/2026)** | Miễn phí, có ngay, không gửi gì ra ngoài | Từ nhiều nghĩa cần người học xem lại |
| B. AI chọn nghĩa một lần cho mỗi bài đọc | Đúng câu hơn | Khoảng 0,05 USD mỗi bài, vẫn có lúc sai |
| C. AI cho từng người học, như BAND-131 | Đã có code | Tốn theo người, nghĩa sai, phiên âm Mỹ |

## Người học thấy gì

Ở trang kết quả, mỗi từ đã lưu rơi vào một trong bốn trường hợp:

| Trường hợp | Hiện gì |
|---|---|
| Đã có thẻ của mình, hoặc có trong bộ thẻ của bài | Như bây giờ |
| Có đúng một nghĩa | Nghĩa, từ loại, phiên âm. Thẻ đã vào bộ "Từ tôi đã lưu" |
| Có nhiều nghĩa | Thẻ đã tạo với nghĩa đầu tiên, và Bu nhắc xem lại |
| Không tìm thấy | Ô trống để tự nhập, như bây giờ |

**Bu nhắc:** một dải ở đầu danh sách, có hình Bu: "3 từ có nhiều nghĩa. Bạn chọn nghĩa đúng trong bài nhé." Chỉ một dải cho cả danh sách. Nút trong dải đưa tới từ đầu tiên cần xem.

**Chọn nghĩa:** hàng của từ hiện câu chứa từ và các nghĩa kèm từ loại, nghĩa đang dùng được chọn sẵn. Hiện 4 nghĩa, còn lại sau nút "Xem thêm". Cuối danh sách là ô tự nhập nghĩa khác. Chọn nghĩa nào, kể cả giữ nghĩa đang có, thì lời nhắc của từ đó mất. Hết từ cần xem thì dải của Bu mất. Nút bút chì vẫn mở lại được danh sách này.

Từ cũ đang trống nghĩa cũng có danh sách để chọn. Không tự tạo thẻ cho từ cũ.

Dưới danh sách, khi có nghĩa lấy từ từ điển: "Nghĩa từ Wiktionary tiếng Việt, CC BY-SA 4.0", có liên kết tới nguồn và giấy phép.

Dùng được ở 390 px, bằng bàn phím và trình đọc màn hình. Đủ vi và en. Không thêm chữ hướng dẫn.

## Tra theo thứ tự nào

1. Thẻ của chính người học.
2. Thẻ của bộ thuộc bài đọc đó.
3. Danh sách nghĩa, gộp từ hai nơi và bỏ nghĩa trùng: thẻ trong các bộ công khai trước (đã có người duyệt), rồi từ điển.
4. Không có gì: để trống.

**Dạng của từ:** tìm đúng từ trước. Từ chỉ là dạng biến đổi thì tìm từ gốc: `'s`, số nhiều, `-ed`, `-ing`, `-er`, `-est`, `-ly`, phụ âm gấp đôi. Dạng bất quy tắc (came, drove) được nối sẵn khi dựng dữ liệu. Từ vừa có nghĩa riêng vừa là dạng của từ khác (left, found, saw) thì hiện cả hai nhóm nghĩa. Thẻ giữ đúng chữ người học đã lưu.

**Phiên âm:** lấy của thẻ công khai cùng từ, sau đó tới từ điển, theo đúng dạng đã lưu. Không suy từ từ gốc. Không có thì để trống. Không còn phiên âm Mỹ.

## Dữ liệu

Nguồn đã kiểm ngày 31/12/2026:

| Nguồn | Lấy gì | Giấy phép |
|---|---|---|
| Wiktionary tiếng Việt, bản trích của kaikki.org | Nghĩa, từ loại | CC BY-SA và GFDL |
| ipa-dict `en_UK` | Phiên âm Anh | MIT |
| Britfone 3.0.1 | Phiên âm Anh, bổ sung | MIT |

Đo trên 40 bài đọc đã đăng: 5.652 từ khác nhau, tìm thấy 5.230 (93%). Phần còn lại chủ yếu là tên riêng và dạng bất quy tắc. 53% số từ có một hoặc hai nghĩa.

Một bảng mới, migration kế tiếp của schema `vocabulary`:

```sql
CREATE TABLE vocabulary.dictionary_word (
  term text NOT NULL,
  ipa text,
  base text,
  senses jsonb NOT NULL DEFAULT '[]',
  CONSTRAINT pk_dictionary_word PRIMARY KEY (term)
);
```

- `term` là chữ thường. `base` là từ gốc của dạng bất quy tắc. `senses` là danh sách `{partOfSpeech, meaningVi}` theo thứ tự.
- `saved_word` thêm `needs_check boolean NOT NULL DEFAULT false`. Không thêm giá trị mới vào `status` hay `VocabSource`, vì bản web trước phải đọc được. Thẻ từ từ điển dùng `MANUAL`.
- Postgres là đủ: mỗi lần nộp bài chỉ tra vài chục từ, một câu truy vấn theo khoá chính. Không hashmap, không Redis: hai backend cùng chạy khi phát hành và dữ liệu phải giống nhau.

**Dựng dữ liệu:** `tools/dictionary` có một script đọc ba file nguồn và ghi một file nén, cùng một script nạp file đó vào Postgres.

- Bỏ nghĩa chỉ nói "Quá khứ của…", "Số nhiều của…" và ghi `base` thay vào.
- Bỏ nghĩa được đánh dấu cổ hoặc hiếm, nghĩa trùng, nghĩa dài quá 200 ký tự. Tối đa 8 nghĩa mỗi từ, chia đều cho các từ loại và giữ thứ tự của nguồn.
- Phiên âm đổi về cách viết của thẻ BandUp: `/təˈmɑːtəʊ/`, dấu nhấn đứng trước âm tiết, `r` thay `ɹ`, không có khoảng trắng.
- Từ đọc khác nhau theo nghĩa (record, present, lead, live) thì để trống phiên âm, không đoán. Nhận ra bằng danh sách cố định và khi các nguồn đặt dấu nhấn ở chỗ khác nhau.
- Nạp lại bao nhiêu lần cũng được, trong một transaction, không khoá người đang đọc.

File dữ liệu không vào repo công khai mà nằm ở repo riêng `bandup-content`, cùng bản nguồn đã dùng, vì kaikki.org dựng lại file theo thời gian. Repo này chỉ có script, địa chỉ nguồn, ngày tải và một mẫu nhỏ tự viết cho test. Ghi giấy phép MIT của hai nguồn phiên âm cạnh script.

**Bảng trống thì sao:** từ không có thẻ để trống nghĩa, như hôm nay. Vì vậy web lên trước, nạp dữ liệu sau, và xoá hết dòng trong bảng là cách tắt.

## API

- `SavedWordResponse` thêm `needsCheck` và `senses`. Lấy nghĩa của mọi từ trong một truy vấn, không hỏi từng từ.
- `PUT /api/v1/saved-words/{id}` nhận thêm `partOfSpeech`, không bắt buộc. Lưu thành công thì `needsCheck` về `false`. Khi tạo thẻ mới ở đây thì điền cả phiên âm.
- Nút `Thêm vào bộ thẻ` của lượt làm cũ cũng tra từ điển, vì không còn gì rời máy chủ.

## Bỏ AI

Backend thôi gọi AI cho từ đã lưu. `WordMeaningJob` giữ tên và tham số, vì JobRunr có thể còn việc đang chờ, nhưng chỉ còn việc gom từ. Công tắc `WORD_MEANINGS` không hiện ở trang admin nữa; giá trị enum giữ lại cho bản trước. Phần code AI ở `ai-service` và phần thừa ở backend xoá ở bản phát hành sau, thành một task riêng.

Trang quyền riêng tư và `docs/architecture/personal-data.md`: từ đã lưu và câu chứa nó không gửi cho AI. Đủ vi và en.

## Kiểm thử

- Dạng từ: từng đuôi, phụ âm gấp đôi, bất quy tắc, từ có hai nhóm nghĩa, từ không được cắt nhầm (news, thing, red).
- Thứ tự tra: thẻ của mình, bộ của bài, thẻ công khai, từ điển, không có gì. Bộ chưa duyệt không lộ nghĩa.
- Một nghĩa, nhiều nghĩa, giữ nghĩa đầu, đổi nghĩa, tự nhập, bộ thẻ đầy, sửa lại lần hai. Người khác không sửa được.
- Bảng trống: nộp bài và trang kết quả vẫn chạy.
- Không có lời gọi nào tới `ai-service` cho từ đã lưu.
- Script dựng: mẫu nhỏ cho từng quy tắc ở trên, và chạy hai lần cho cùng kết quả.
- Trong trình duyệt ở 1280 và 390 px. Test cũ của BAND-131 về AI được đổi, không xoá phần còn đúng.

## Thứ tự lên web

1. Merge, phát hành. Chưa có gì đổi với người học, trừ các nghĩa lấy từ thẻ công khai.
2. Dựng file, xem thử nghĩa và phiên âm của 100 từ thật cùng owner.
3. Owner đồng ý thì nạp vào database.

## Không làm

Trang tra từ điển riêng, tra khi đang làm bài, tiếng của từ điển, cụm từ không có trong nguồn, nhắc xem lại nghĩa ở trang bộ thẻ.

## Tôi tự chọn, owner sửa nếu không đúng

- **Từ nhiều nghĩa vào bộ thẻ ngay với nghĩa đầu tiên.** Ít nhất một nửa số từ có từ hai nghĩa, nên gần như lượt làm nào Bu cũng nhắc. Ai bỏ qua lời nhắc có thể học một nghĩa không đúng với bài. Cách khác: chưa tạo thẻ cho tới khi chọn nghĩa, không học sai nhưng ai bỏ qua thì mất từ đó khỏi bộ thẻ.
- Nghĩa trong thẻ công khai đứng trước nghĩa của từ điển.
- Thẻ từ từ điển lưu nguồn là `MANUAL`, nên sau này không lọc riêng được chúng. Dòng ghi nguồn ở trang quyền riêng tư nói chung cho cả web, vì người học có thể chia sẻ bộ thẻ có nghĩa từ Wiktionary.

## Làm cùng lúc với BAND-112

Hai task cùng thêm migration cho `vocabulary` và cùng sửa `messages`, `openapi.json`, `schema.d.ts`. Task này lấy V12, BAND-112 lấy V13. Ai merge sau thì cập nhật từ main, đổi sang số trống kế tiếp và tạo lại hai file sau.
