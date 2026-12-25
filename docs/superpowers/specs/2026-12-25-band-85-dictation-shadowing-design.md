# BAND-85 — Nghe chép và nói theo

**Đã duyệt · 25/12/2026** · Kaneo BAND-85 · Nối tiếp BAND-77 · Bật cho người học thật qua BAND-84

## Task này làm gì

Người học mở một đoạn video ngắn, nghe từng câu, rồi chép lại hoặc nói theo. Nói xong khoảng 1–3 giây thì biết từ nào sai và **sai âm nào**.

Mục tiêu là tốt hơn parroto.app cả tính năng lẫn giao diện. Tôi đã dùng thử trang đó ngày 25/12/2026, chưa đăng nhập.

| | Parroto | BandUp |
|---|---|---|
| Chấm nói | Có vẻ chỉ so từ: sai 1 trên 8 từ thì được 88 | Phát âm, trôi chảy, ngữ điệu, đủ từ. Chỉ ra âm đọc nhầm |
| Lần nói đầu tiên | Tải khoảng 77 MB, chờ chừng 30 giây | Không tải model |
| So giọng | Nghe lại bản ghi | Hai dải sóng mẫu và mình, nghe riêng từng từ |
| Phụ đề in sẵn trong video | Thấy hiện đủ câu ở chế độ shadowing. Chưa kiểm ở nghe chép | Che lại tới khi chép xong câu |
| Màn hình | Quảng cáo, nút chia sẻ, bình luận quanh bài | Chỉ có bài học |
| Gắn với kỳ thi | Bài IELTS, TOEIC riêng | Dùng luôn bài nghe VSTEP, IELTS của BandUp |

## Owner đã chốt (25/12/2026)

- Bài nghe của BandUp trước, sau đó hội thoại ngắn do AI tạo (BAND-57). Chưa dùng YouTube.
- Chấm phát âm bằng Azure.
- Trình duyệt nhận sẵn lời của câu đang luyện. Lúc thi thử thì khoá cả hai chế độ (BAND-53).
- Nhiều worktree làm song song, gom vào **một PR duy nhất**.

## Owner duyệt cả ba đề xuất (25/12/2026)

| # | Câu hỏi | Đề xuất |
|---|---|---|
| 1 | **Thêm kho video VOA không?** Bạn mới chốt dùng bài nghe của mình. Chỉ có đề thì ít việc hơn (bỏ bảng `lesson`, màn admin, script tải), nhưng kho gần như trống và không có video | Thêm. Đổi lại bạn phải duyệt lời 40 bài, mỗi bài khoảng 1 phút |
| 2 | **Lời gửi xuống trình duyệt tới đâu?** Bạn đã đồng ý với câu đang luyện | Đúng mức đó cho mọi nguồn: server chỉ gửi lời khi mở câu, câu chưa mở chỉ có số chữ. Ai mở lần lượt hết các câu vẫn đọc được trọn lời đề, như bây giờ bấm bỏ qua |
| 3 | **Giới hạn chấm nói?** | 20 câu mỗi phút, 150 câu mỗi ngày cho mỗi người, không trừ lượt AI |

## Đã đo trước khi viết

| Câu hỏi | Kết quả |
|---|---|
| Lấy được mốc thời gian từng câu không | Được. Hai bài mẫu khớp 94% và 98% số từ. Cả hai là giọng máy đọc đúng lời đó, nên đây là mức đẹp nhất. Cả 156 ranh giới câu khớp được đều rơi vào khoảng lặng thật. 14 trên 92 câu thiếu một ranh giới, phần lớn là dòng "Question N." sẽ bị bỏ |
| Người thật nói, có nhạc nền | Một video VOA 60 giây tách câu tốt, nhưng máy nghe sai vài từ ("slates" thành "suites"). **Người phải duyệt lời** |
| Chấm một câu mất bao lâu | 0,7–2,5 giây cho câu dài 1–6 giây |
| Có biết sai âm nào không | Có, mới thử một câu giọng máy với lời bị đổi vài từ. Azure trả đúng "cần /k/, nghe thấy /p/" |
| Người học không nói gì | 0,6 giây, mọi từ đều báo thiếu. Coi là "chưa nghe thấy bạn nói", không cho 0 điểm |

Chưa đo: giọng người Việt thật, micro điện thoại, nhiều người chấm cùng lúc. Các phép đo đã dùng khoảng 8 phút trong 5 giờ miễn phí của tháng.

## Màn hình

Dữ liệu trong hình là mẫu, trừ video và lời của bài A Clean Slate.

![Nghe chép](2026-12-25-band-85-dictation.jpg)
![Nói theo](2026-12-25-band-85-shadowing.jpg)
![Kho bài](2026-12-25-band-85-library.jpg)
![Điện thoại](2026-12-25-band-85-phone.jpg)

**Chung cho hai chế độ**
- Chọn Nghe chép hay Nói theo ở hộp chọn ngoài kho bài. Trong bài không có nút chuyển, để mỗi màn chỉ có một việc. Owner đổi ngày 25/12/2026, nên các hình trên còn vẽ nút chuyển cũ.
- Phát từng câu, tự dừng cuối câu, nghe lại, 3 tốc độ. Bấm một câu trong danh sách để nhảy tới.
- Bài đang dở mở lại đúng câu chưa làm.
- Phím tắt không đụng phím Tab, vì người dùng bàn phím cần nó để di chuyển.

**Nghe chép**
- Gõ liền một mạch, phím cách sang từ kế. Từ đúng xanh, từ sai đỏ ngay lúc gõ xong từ đó.
- Dễ cho sẵn khoảng nửa số từ, Vừa cho sẵn khoảng một phần tư, Khó không cho từ nào. Từ cho sẵn không tính điểm, từ bấm mở tính là sai.

**Nói theo**
- Nghe mẫu, bấm micro, nói. Tự dừng khi im lặng, tối đa 20 giây.
- Mỗi lần chỉ nhấn vào **một âm cần sửa nhất**, kèm cách đặt miệng. Câu hướng dẫn viết sẵn theo lỗi hay gặp của người Việt (âm cuối, /θ/, /iː/ và /ɪ/…), không gọi AI.
- Điểm luôn ghi "ước tính".
- Từ chối micro, AI tắt hoặc hết lượt thì vẫn thu và nghe so được, chỉ không có điểm. Bản ghi khi đó không rời máy.

**Kho bài**
- Lọc theo chủ đề và bậc bằng một thanh gọn cạnh tiêu đề, theo cách của Airbnb. Đề VSTEP, IELTS nằm chung kho và không có bậc, nên chọn đề thì ô bậc ẩn đi.
- Bấm một bài thì mở hộp chọn cách luyện, có tiến độ của từng cách.
- Thay trang danh sách nghe chép của BAND-77.

## Nội dung: VOA Learning English (câu hỏi 1)

Parroto dùng video YouTube miễn phí, có cả video cho trẻ em. Miễn phí xem không có nghĩa là được dùng lại. [VOA Learning English](https://learningenglish.voanews.com/p/6861.html) thì ghi rõ bài đọc, MP3, ảnh và video của họ thuộc phạm vi công cộng, dùng được cả cho mục đích thương mại, chỉ cần ghi nguồn. Phần lấy từ AP, Reuters, AFP thì không được dùng.

- **Đợt đầu 40 bài**, chủ yếu loạt "English in a Minute" dài khoảng 1 phút. Tự lưu file nên không phụ thuộc trình phát của YouTube, và che được phụ đề.
- Mỗi bài ghi nguồn và link gốc. Bỏ bài có hình hoặc tiếng của hãng tin.
- Một script tải theo danh sách trong repo rồi đăng qua API admin. File video không vào Git. Bản 360p khoảng 5 MB mỗi phút, cả đợt khoảng 200 MB.
- Máy viết nháp lời, agent đối chiếu với phụ đề in trong hình, bài nằm ở "chờ duyệt". **Bạn bấm đăng.**

## Cách làm

```mermaid
flowchart TD
    A[Admin đăng bài ngắn] --> C[content]
    B[Đề Nghe đã đăng] --> C
    C --> J[Job chuẩn bị bài]
    J --> AI[ai-service: mốc câu, bản dịch, phiên âm]
    AI --> P[practice: bài và từng câu]
    P --> M[Màn nghe chép, nói theo]
    M -->|bản ghi một câu| P2[practice kiểm lượt]
    P2 --> AZ[ai-service chấm bằng Azure]
```

| Phần | Việc |
|---|---|
| **content** | Bảng `lesson`: tên, chủ đề, bậc, nguồn, file video hoặc audio, ảnh, lời, có phụ đề in sẵn hay không, trạng thái. API admin. `ContentApi` cho lấy danh sách và một đoạn nghe, từ đề hoặc bài ngắn |
| **practice** | Bảng `clip`, `clip_sentence` (lời, mốc đầu và cuối, bản dịch, phiên âm), `sentence_practice` (kết quả gần nhất và cao nhất), `sentence_try` (mọi lần thử, thêm ngày 25/12/2026 theo ADR-008 của lane BAND-78). Job 5 phút đối chiếu với content, nên đề cũ cũng tự có mốc câu |
| **ai-service** | Chuẩn bị bài: nghe, khớp với lời, dịch, tra phiên âm từ từ điển. Chấm câu: gọi REST của Azure với lời mẫu |
| **frontend** | Bộ phát từng câu dùng chung, hai màn luyện, kho bài, màn admin |

**Cắt câu và mốc thời gian**
- `SentencePolicy` của practice là nơi duy nhất cắt câu, và bỏ dòng "Question N.". ai-service nhận sẵn danh sách câu, chỉ trả mốc.
- Từ đầu hoặc cuối câu không khớp thì lấy mốc từ từ nghe được liền trước hoặc liền sau.
- Khớp dưới 80% số từ thì đoạn đó không có mốc câu.

**Chưa có mốc câu thì vẫn nghe chép được** với trình phát cả file của BAND-77.

### API `/api/v1`

| Route | Việc |
|---|---|
| `GET /listening/clips` | Kho bài kèm tiến độ của mình, lọc `topic`, `level`, `source` |
| `GET /listening/clips/{id}` | Link phát, mốc và độ dài từng câu, kết quả cũ. Chỉ câu đã mở mới có lời |
| `POST /listening/clips/{id}/sentences/{n}/open` | Lời, bản dịch, phiên âm của một câu. Chỗ để BAND-53 khoá lúc thi thử |
| `POST /listening/clips/{id}/sentences/{n}/dictation` | Lưu câu đã chép. Server tự tính điểm |
| `POST /listening/clips/{id}/sentences/{n}/shadowing` | Gửi WAV 16 kHz, nhận điểm ngay |
| `/admin/lessons` | Thêm, sửa, viết nháp lời, đăng, gỡ |

Bỏ `/dictations` của BAND-22, vì chưa có màn hình nào phát hành dùng tới. Migration xoá bảng `dictation_sentence`; trước khi deploy phải kiểm bảng này trên VPS còn trống.

### Chấm nói là lời gọi trực tiếp

Chấm Viết chạy bằng job vì mất hàng chục giây. Chấm một câu nói thì người học đứng chờ, nên controller gọi thẳng ai-service, ngoài transaction, tối đa 12 giây kể cả xếp hàng. Quá giờ thì báo bận, không tự thử lại. Đây là cách mới, tôi sửa ADR-005 và `target.md` theo.

Giá của lượt chấm có dòng riêng trong sổ chi phí `ai_cost`.

### Khi nào báo sai âm

Báo khi Azure ghi lỗi từ, hoặc khi âm cần đọc được dưới 20 điểm mà âm khác được trên 80. Chỉ dựa vào điểm của từ thì sót: "coaster" đọc thành "poster" vẫn được 79. Hai ngưỡng này là điểm khởi đầu, chỉnh lại bằng giọng thật.

## Riêng tư, chi phí, giới hạn

- **Bản ghi không được lưu** ở backend, ai-service hay log. Backend lưu điểm, âm sai và chữ đã gõ của **mọi** lần thử. Owner quyết ngày 25/12/2026: phát hành trước, sửa `/privacy` một lần sau đó. ai-service giữ kết quả chấm 7 ngày như mọi lời gọi khác, trong đó không có âm thanh. `/privacy` phải ghi việc gửi giọng nói tới Azure trước khi bật, làm chung với BAND-84.
- **Gói miễn phí của Azure:** 5 giờ mỗi tháng và **chỉ một lượt cùng lúc**. Chưa rõ chấm phát âm có được tính trong 5 giờ đó không. Lúc máy đang chuẩn bị một bài mới (khoảng nửa thời lượng bài) thì chấm nói báo bận. Đợt 40 bài tốn khoảng 1,5 giờ.
- **Mở cho nhiều người thì nên lên gói trả tiền:** 1,3 USD mỗi giờ audio kể cả ngữ điệu, khoảng 1,8 USD cho 1.000 câu dài 5 giây.
- Chưa bật AI trên production thì đề và bài mới chưa có mốc câu.

## Chia việc

Tôi viết trước phần hợp đồng: migration, `ContentApi`, kiểu dữ liệu API, model của ai-service, giao diện bộ phát. Các file dùng chung (`openapi.json`, `schema.d.ts`, file ngôn ngữ, thanh bên) chỉ mình tôi sửa. Sau đó mở worktree hai đợt, mỗi lúc tối đa 4 cái vì máy chỉ có 14 GB RAM: đợt đầu việc 1–4, đợt sau việc 5 và 6.

| Worktree | Việc | Xong khi |
|---|---|---|
| 1 · ai-service | Chuẩn bị bài, chấm câu | Test với provider giả, cộng một lần chạy Azure thật trên 3 bài |
| 2 · content | Bảng `lesson`, API admin, upload video | `mvnw verify`, đủ test quyền |
| 3 · practice | Bài, câu, tiến độ, hai API luyện, job | `mvnw verify`, chạy lại job không sinh trùng |
| 4 · nghe chép | Bộ phát từng câu, màn nghe chép | Test, dùng được chỉ với bàn phím, 360 px |
| 5 · nói theo | Thu âm, so sóng, điểm và âm cần sửa. Cần bộ phát của việc 4 | Test, từ chối micro vẫn dùng được |
| 6 · kho bài | Trang kho, màn admin, script tải VOA. Cần API của việc 2 | Test, chạy thử script với 3 bài |

Tôi review từng nhánh rồi gộp vào `feature/band-85-dictation-shadowing`. Sau đó tôi nạp 40 bài trên máy dev, chạy trọn luồng thật qua proxy và mở PR. Test nặng của các worktree xếp hàng chạy lần lượt.

PR gom chứa cả commit của PR #68. Bạn merge #68 trước cũng được, còn không thì đóng #68 khi PR gom mở.

## Không làm ở đây

Bình luận, bảng xếp hạng, dán link YouTube, chấm nói tự do, app điện thoại, hội thoại AI (BAND-57), lưu từ đang luyện vào bộ thẻ.

## Nghiệm thu

- Một video VOA, một đề VSTEP và một đề IELTS: chép và nói theo trọn bài, vi và en, máy tính và 360 px.
- Tua tới câu nào nghe đúng câu đó, không lẹm từ đầu hay từ cuối. Kiểm bằng tai trên 30 câu lấy ngẫu nhiên.
- Đọc sai có chủ ý 10 từ: ghi lại bắt được bao nhiêu, báo oan bao nhiêu.
- Chrome và Safari iOS thu âm được. Safari cần bạn thử trên máy thật.
- Mất mạng, AI tắt, hết lượt, câu im lặng đều có thông báo đúng và không mất tiến độ.
