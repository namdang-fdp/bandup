# Ảnh bìa cho mọi nội dung và ba cải tiến phần từ vựng

**26/12/2026 · owner đã duyệt cùng ngày** · BAND-97, BAND-66, BAND-67, BAND-83 · nhánh `feature/band-66-covers-and-word-games` · một PR

## Mục đích

Danh sách đề, bộ thẻ và câu hỏi đang trông giống nhau, nhìn lướt không phân biệt được. Phần từ vựng thiếu cách học trong câu, thiếu tiếng, và còn một đoạn chữa tạm cho lỗi 403 đã sửa.

**Luật chung (owner chốt): không chỗ nào để trắng.** Có ảnh tải lên thì hiện ảnh đó. Không có, hoặc ảnh lỗi, thì hiện bìa tự vẽ.

Xong thì: nạp 500 đề, cả 500 có bìa mà không ai phải làm gì. Học từ có thêm hai trò và nghe được phát âm.

Tham khảo: Quizlet (cách chơi), Duolingo (phản hồi khi đúng sai), Airbnb (lưới có ảnh). Màu và nét vẽ theo bộ tranh Bu đang có ở `/listening`.

## 1. Ảnh bìa

### Bìa tự vẽ

Bìa được vẽ bằng SVG ngay trong trình duyệt, không lưu file, không tốn tiền. Màu và tranh chọn theo mã của nội dung, nên một đề luôn giữ một bìa.

| Nội dung | Tranh chọn theo | Hiện ở đâu |
|---|---|---|
| Đề nhiều kỹ năng | Tranh riêng cho đề đủ phần | `/practice`, trang đề, Đề của tôi, trang duyệt |
| Đề một kỹ năng, part lẻ | Kỹ năng, mỗi kỹ năng 3 tranh × 6 màu nền | như trên |
| Phần nghe của đề | Giữ tranh theo loại bài đang có | `/listening` |
| Bộ thẻ | Giữ chồng thẻ kèm từ đầu tiên, từ 3 lên 8 màu nền, 3 kiểu xếp | `/decks`, kho chung |
| Biến ý thành câu | 6 chủ đề, mỗi chủ đề một tranh, màu theo loại câu | `/ideas` |

- `/practice` đổi từ danh sách dòng sang **lưới thẻ có bìa**, như `/listening`. Trang quản lý đề và `/ideas` giữ dạng dòng, bìa là ảnh nhỏ bên trái, vì ở đó người ta đọc chữ và bấm nút là chính.
- Hai đề cùng kỹ năng vẫn có thể trùng tranh. Tên đề mới là thứ phân biệt chính. Bìa là trang trí, trình đọc màn hình bỏ qua.
- Blog có bìa riêng ở nhánh khác, không làm ở đây.

### Ảnh tự tải

| | Đề (gồm BAND-97) | Bộ thẻ chung |
|---|---|---|
| Ai | Người soạn đề, khi đề còn là nháp | Người có `content:publish`, với bộ của mình |
| Chỗ tải | Ô "Ảnh bìa" ở **mỗi phần** trong trang soạn đề | Hộp sửa bộ thẻ |
| Loại file | PNG, JPEG, WebP, tối đa 5 MB | như bên trái |

- **Ảnh gắn theo từng phần, đề không có ảnh riêng.** Bìa của đề là ảnh của phần đầu tiên có ảnh. Người soạn chỉ phải hiểu một luật, và mỗi phần nghe có ảnh riêng ở `/listening`.
- Lưu thành loại file mới `COVER` trong `content.media_asset`. Nhờ vậy sửa đề đã đăng, bản chụp khi gửi duyệt, giới hạn dung lượng và dọn file chạy theo đường có sẵn.
- Mỗi phần tối đa một `COVER`. Nhóm câu và câu hỏi không nhận loại này. Ảnh bìa không hiện trong lúc làm bài. Người duyệt thấy ảnh trước khi duyệt.
- Nhập đề từ file JSON không kèm ảnh, giống audio hiện nay: tải ảnh ở trang soạn sau khi nhập.
- Bộ thẻ: thêm cột `deck.cover_object_key`. Người học chép bộ chung thì bản chép giữ ảnh. File chỉ bị xoá khi không còn bộ nào dùng.
- Ảnh hỏng hoặc link hết hạn thì hiện lại bìa tự vẽ.

## 2. Trò chơi (BAND-66)

Trang bộ thẻ có thêm hai ô cạnh bốn cách học hiện tại.

### Điền chỗ trống

```text
We should ________ plastic waste.
Chúng ta nên cắt giảm rác nhựa.
[ cut down on              ]  [Kiểm tra]
```

- Lấy câu ví dụ trên thẻ, che từ cần nhớ, người học gõ lại. Có bản dịch thì hiện bản dịch, không thì hiện nghĩa.
- Tìm từ trong câu kể cả khi đã chia: thêm `s`, `ed`, `ing`, và một bảng động từ bất quy tắc hay gặp (*take up* → *took up*). Bỏ `someone`, `something` trong từ gốc khi tìm.
- Gõ đúng dạng trong câu là đúng. Gõ dạng gốc, hoặc sai một chữ cái, là **gần đúng**, tính như "Khó".
- Thẻ không có câu ví dụ, hoặc không tìm thấy từ trong câu, thì không được hỏi. Ô chơi ghi rõ "12 trên 20 thẻ chơi được". Không thẻ nào chơi được thì ô khoá kèm lý do.
- **Tính vào lịch ôn** như cách gõ từ, chiều Việt → Anh, lưu với loại mới `CLOZE`.

### Ghép cặp tính giờ

- Mỗi ván là bảng 4 × 4: 8 từ và 8 nghĩa xáo trộn trong 16 ô, đều để ngửa. Chơi bao nhiêu ván cũng được, ván sau bốc thẻ khác nếu bộ còn đủ. Bấm hai ô để nối, không cần kéo thả. Dùng được bằng bàn phím. Nối sai thì hai ô rung nhẹ rồi bỏ chọn.
- Bộ cần ít nhất 8 thẻ có từ và nghĩa khác nhau, ít hơn thì ô khoá kèm lý do. Ván nào cũng 8 cặp nên kỷ lục so được với nhau.
- Lưu **kỷ lục của mình ở từng bộ thẻ** (`deck.match_best_ms`). Đổi tab hoặc khoá máy giữa ván thì ván đó không tính kỷ lục.
- **Không tính vào lịch ôn**, cả đúng lẫn sai: đúng có thể nhờ loại trừ, sai có thể do bấm vội. Hết ván liệt kê các từ đã nối sai kèm nút học lại. Đây là chỗ khác với ticket, ticket muốn mọi trò đều tính vào ôn.
- Không có bảng xếp hạng, vì thời gian do trình duyệt gửi lên.

## 3. Nghe phát âm (BAND-67)

- Nút loa đọc từ bằng giọng có sẵn của trình duyệt. Ưu tiên giọng Anh-Anh cài trên máy, rồi tới giọng tiếng Anh khác trên máy, cuối cùng mới tới giọng qua mạng.
- Có ở danh sách từ, hộp sửa thẻ, lật thẻ, trắc nghiệm, gõ từ, điền chỗ trống và ôn từ đến hạn. Hộp sửa thẻ đọc chữ đang gõ.
- Khi câu hỏi là nghĩa tiếng Việt, nút chỉ hiện **sau khi trả lời**, để không lộ đáp án.
- Không tự phát. Máy không có giọng tiếng Anh thì ẩn nút.
- **Giọng qua mạng gửi chữ trên thẻ tới hãng làm trình duyệt.** Chrome trên Linux thường chỉ có loại này, và máy của owner chạy Linux. Trang `/privacy` thêm một câu nói rõ.
- Chưa đọc câu ví dụ, chưa cho chọn giọng, chưa dùng Azure. Cột `audio_key` để trống như cũ.

## 4. Lỗi 403 oan (BAND-83)

Nguyên nhân đã sửa trong #78: Spring không còn đổi token ở mỗi phản hồi, và `apiClient` tự gửi lại một lần khi token vừa đổi. Phần còn lại:

- Gỡ đoạn gửi lại riêng trong `use-answer-queue.ts` và sửa hai dòng ở spec BAND-64.
- Chạy lại kịch bản CPU chậm 4 lần trên Chrome qua proxy. Còn 403 thì dừng lại và báo owner, không gỡ.

## Các cách đã cân nhắc

| Việc | Chọn | Không chọn vì |
|---|---|---|
| Bìa cho 500 đề | Vẽ bằng SVG theo mã | AI vẽ ảnh: tốn tiền, nét không đều, phải lưu file. Kho ảnh có sẵn: phải kiểm bản quyền từng ảnh |
| Ảnh của đề | Gắn theo từng phần | Thêm một ảnh riêng cho cả đề: thêm một ô và một luật ưu tiên mà ít khi khác nhau |
| Phát âm | Giọng của trình duyệt | Azure: giọng đều hơn nhưng tốn tiền, và đang chung giới hạn một lời gọi với phòng nói |

## Dữ liệu và API

- `content` V12: `ck_media_asset_kind` nhận thêm `COVER`.
- `vocabulary` V6: `ck_review_log_activity` nhận thêm `CLOZE`; thêm `deck.cover_object_key`, `deck.match_best_ms`.
- Danh sách đề và chi tiết đề trả thêm `coverUrl`. Link ký có hạn một giờ.
- `POST /decks/uploads`, `PUT` và `DELETE /decks/{id}/cover`: cần `content:publish`.
- `PUT /decks/{id}/match-record`: chỉ chủ bộ thẻ, chỉ ghi khi nhanh hơn, từ chối số vô lý.
- Bộ thẻ của người khác trả 404. Tải ảnh có giới hạn tần suất.

## Kế hoạch

Mỗi bước có test và commit riêng.

1. **BAND-83:** kịch bản CPU chậm, gỡ đoạn thừa, sửa spec BAND-64.
2. **BAND-67:** nút loa, chọn giọng, câu ở `/privacy`.
3. **Điền chỗ trống:** migration V6, tìm từ trong câu, màn chơi.
4. **Ghép cặp:** ván chơi, kỷ lục.
5. **Bìa tự vẽ:** gom tranh hiện có về một chỗ dùng chung, vẽ tranh mới, lưới `/practice`, ảnh nhỏ ở các danh sách.
6. **Ảnh tự tải cho đề:** migration V12, trang soạn, trang duyệt, `/listening`.
7. **Ảnh tự tải cho bộ thẻ chung.**
8. **Kiểm toàn bộ rồi mở PR** kèm ảnh màn hình.

## Nghiệm thu

- Test bảng cho việc tìm từ trong câu: số nhiều, quá khứ, bất quy tắc, cụm từ, từ xuất hiện hai lần, không tìm thấy.
- Trả lời `CLOZE` gửi lại không tính hai lần, và ra cùng ngày ôn với gõ từ.
- Kỷ lục không ghi khi đổi tab. Người khác không đọc hay ghi được.
- Ảnh: sai loại, quá lớn, hai `COVER` một phần, `COVER` ở câu hỏi đều bị từ chối. Sửa đề đã đăng giữ ảnh. Gỡ ảnh ở bản nháp không làm mất ảnh của bản đang đăng.
- `sh mvnw verify`, lint, check-types, test, build, smoke đều qua.
- Trình duyệt thật qua proxy: `vi` và `en`, bàn phím, rộng 390 px, tắt chuyển động.
- **Owner tự nghe:** giọng đọc trên máy và điện thoại của mình.

## Đụng với việc đang chạy

- Ba agent cloud không sửa các file này. Chỗ chung là `vi.json`, `en.json`, `/privacy`, `openapi.json`, `schema.d.ts`: ai merge sau thì kéo `main` về và sinh lại.
- **Worktree BAND-56** đang làm cổng nạp, có thể cũng cần `content` V12 và cũng đã nêu ý làm bìa. Bìa làm ở nhánh này. Ai merge sau thì đổi số migration.
