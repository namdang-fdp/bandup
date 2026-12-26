# BAND-29: Blog và bình luận

**26/12/2026** · Kaneo BAND-29 · [ADR-015](../../adr/015-blog.md) · Bản vẽ: `Blog`, `BlogDetail`, `BlogEditor` trong [design/screens](../../../design/README.md)

Owner chốt làm đủ tính năng và cho code luôn, xem một lần ở PR. Điều này thay cho "đóng băng phạm vi" trong ticket và tài liệu cũ.

## Mục đích

Người học viết và đọc bài chia sẻ kinh nghiệm thi, thả cảm xúc, bình luận dưới bài viết và dưới đề. Bài đã duyệt đọc được khi chưa đăng nhập. Không có công tắc bật tắt: merge là chạy.

## Đã chốt với owner

| Việc | Cách làm |
|---|---|
| Bình luận dưới đề | Gắn với **từng phần** của đề. Chỉ người đã nộp phần đó đọc và viết được. Người học được nộp riêng một phần, nên kiểm "đã nộp đề" thôi thì vẫn lộ đáp án phần khác |
| Đề có bản mới | Bình luận đi theo đề qua mọi phiên bản. Bình luận viết ở bản khác có nhãn |
| Bình luận dưới bài viết | Ai cũng đọc được. Viết, trả lời, báo cáo và thả cảm xúc mới cần đăng nhập (owner đổi ngày 26/12 sau khi xem bản đầu). Khách chỉ thấy tên người viết, không có mã, ảnh hay link. Ô viết nói rõ ai cũng đọc được |
| Cảm xúc | Hai loại: **Thích** và **Hữu ích**. "Thích" và "Yêu thích" nói cùng một điều nên gộp lại |
| Tên tác giả | Khách chỉ thấy tên. Người đã đăng nhập thấy thêm ảnh và link, nếu tác giả đang bật trang công khai |
| Lượt xem | Mỗi người một lượt mỗi ngày cho mỗi bài, chỉ tính sau 10 giây mở bài |
| Tự duyệt | Cần `user:manage`, giống đề thi ở BAND-56 |

## Vòng đời bài viết

Tác giả sửa **bản làm việc** (`post`). Người ngoài chỉ đọc **bản đã đăng** (`post_publication`), nằm ở bảng riêng. Mọi truy vấn công khai chỉ chạm bảng thứ hai, nên nháp, bài riêng tư và bài bị gỡ không lọt ra được: chúng không có dòng nào ở đó.

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> IN_REVIEW: gửi duyệt
    IN_REVIEW --> DRAFT: rút lại, hoặc bị trả về kèm lý do
    IN_REVIEW --> PUBLISHED: duyệt, chép sang bản đã đăng
    PUBLISHED --> DRAFT: sửa bài (bản đã đăng vẫn hiện)
    PUBLISHED --> REMOVED: người duyệt gỡ, xoá bản đã đăng
    DRAFT --> REMOVED: gỡ khi đang có bản đã đăng
    REMOVED --> DRAFT: tác giả sửa lại
```

- Bài `IN_REVIEW` không sửa được. Người duyệt đăng đúng bản mình đã đọc: lệnh đăng mang mã lần gửi, khác thì `SUBMISSION_OUTDATED`.
- "Chỉ mình tôi" có hiệu lực ngay khi lưu: bản đã đăng bị xoá. Giao diện hỏi lại trước. Muốn hiện lại thì phải gửi duyệt.
- Lưu mang `editVersion`. Lệch thì `POST_CHANGED`, tác giả chọn giữ bản nào.
- Trước khi gửi, giao diện nói rõ tên tác giả sẽ hiện cho mọi người, kể cả người chưa đăng nhập. Trang công khai không tự bật.
- Lịch sử duyệt ở `post_review`. Tác giả thấy lý do, không thấy ai duyệt.

## Nội dung

Cây JSON theo dạng của ProseMirror. `RichTextPolicy` đọc cây thô và **từ chối** mọi thứ ngoài danh sách, không lọc bỏ âm thầm:

| Khối | Thuộc tính | Con |
|---|---|---|
| `paragraph` | | chữ, `hardBreak` |
| `heading` | `level` 2, 3, 4 | chữ |
| `bulletList`, `orderedList` | `start` (chỉ danh sách số) | `listItem` |
| `blockquote` | | đoạn, danh sách |
| `callout` | `tone`: `NOTE`, `TIP`, `WARNING` | đoạn, danh sách |
| `image` | `imageId`, `alt`, `caption` | |
| `table` › `tableRow` › `tableHeader`, `tableCell` | | đoạn, danh sách |
| `horizontalRule` | | |

Dấu trên chữ: `bold`, `italic`, `link` (`href`). Link chỉ nhận `https://` có tên miền và đường dẫn trong web (`/…`, không `//`). Giới hạn: 12 tầng, 4.000 nút, 60.000 ký tự, 30 link, 30 ảnh.

Frontend vẽ cây bằng component React. Khối lạ thì không vẽ.

## Ảnh

- Chỉ JPEG, tối đa 2 MB. Trình duyệt vẽ lại ảnh cho đúng chiều và nhỏ lại. Backend không tin điều đó: `JpegCleaner` đọc byte, bỏ EXIF, XMP, bình luận và mọi thứ sau ảnh, rồi mới lưu.
- Địa chỉ cố định `GET /blog/images/{id}`: kiểm ảnh đang nằm trong một bài đã đăng, rồi chuyển hướng 302 sang URL ký 15 phút. Bucket vẫn riêng tư, file không chạy qua Spring. Trình duyệt nhớ chuyển hướng 5 phút, nên ảnh của bài vừa gỡ còn mở được tối đa 15 phút với người đã có URL.
- Bản nháp và bản chờ duyệt dùng URL ký trong phản hồi của chính API đó.
- Ảnh không còn ở bản nào thì xoá khi đăng bài hoặc xoá bài.

## Tìm, địa chỉ, SEO

- `search_text` là tiêu đề, thẻ và nội dung đã bỏ dấu và viết thường. Câu tìm được xử lý cùng cách, sáu từ đầu đều phải có mặt.
- `slug` tạo khi đăng, trùng thì thêm số. `post_slug` giữ mọi địa chỉ từng dùng: địa chỉ cũ trả bài kèm `slug` hiện tại, Next chuyển hướng 308.
- Trang bài viết render ở server bằng lời gọi **không mang cookie**, nên HTML giống nhau cho mọi người. Cảm xúc của tôi và đã lưu tải sau ở trình duyệt, bình luận tải khi người đọc cuộn tới gần. `/api/` nằm trong `robots.txt` nên tên người bình luận không vào máy tìm kiếm.
- Có `sitemap.xml`, `robots.txt`, Open Graph và JSON-LD `BlogPosting`. JSON-LD là chỗ thứ hai được dùng `dangerouslySetInnerHTML`, trong một file riêng: React escape dấu nháy trong thẻ `script` nên không có cách khác. Mọi `<` được đổi thành `\u003c`.

## Lượt xem

Trình duyệt gọi `POST /blog/posts/{id}/views` sau 10 giây trang đang hiện. Tác giả không được tính.

Người xem được nhận ra bằng HMAC của mã tài khoản, hoặc của địa chỉ IP và tên trình duyệt với khách, với một khoá ngẫu nhiên của ngày đó. Job xoá khoá và các dòng của ngày cũ, nên sau đó không ai biết ai đã đọc gì. `post_day_view` giữ tổng từng ngày cho tác giả.

## Bình luận

- Chữ thường, tối đa 2.000 ký tự, 2 link. Một tầng trả lời. Sắp theo mới nhất hoặc cũ nhất, 20 mỗi trang.
- Xoá bình luận có câu trả lời thì giữ chỗ và xoá chữ khỏi DB. Không có câu trả lời thì xoá hẳn.
- Khi đang đăng nhập, hai người chặn nhau theo chiều nào cũng không thấy bình luận của nhau, và không bình luận được vào bài của nhau. Lỗi giống hệt khi bài bị khoá bình luận (`COMMENTS_CLOSED`), để không lộ ai chặn ai.

### API bình luận dưới đề, cho thi thử (BAND-53)

`GET` và `POST /tests/{testId}/comments`, `GET /comments/{id}/replies`. Cả ba hỏi `PracticeApi.submittedParts(userId, testIds)`: tập `part_code` người đó đã nộp ở mọi phiên bản của đề. Chưa nộp phần nào thì `COMMENTS_NEED_ATTEMPT`. **Khi làm phòng thi, thi thử phải chặn ở chính hàm này**: người đang thi một đề đã từng nộp vẫn đọc được bình luận của đề đó.

## API

Gốc `/api/v1`. **K**: khách gọi được. Còn lại cần phiên đăng nhập.

| Route | Quyền | Việc |
|---|---|---|
| `GET /blog/posts` | K | Danh sách: `tag`, `q`, `authorId`, `featured`, trang |
| `GET /blog/posts/{slug}` | K | Bài, ảnh, bài liên quan |
| `GET /blog/tags`, `/blog/sitemap`, `/blog/images/{id}` | K | Thẻ có số bài, địa chỉ mọi bài, ảnh |
| `POST /blog/posts/{id}/views` | K | Đếm một lượt xem |
| `GET /blog/posts/{id}/me` | | Cảm xúc của tôi, đã lưu, thẻ tác giả |
| `PUT`, `DELETE /blog/posts/{id}/reaction` · `/saved` | | Thả, bỏ cảm xúc · lưu, bỏ lưu |
| `GET /my/saved-posts` | | Bài đã lưu |
| `GET`, `POST /blog/posts/{id}/comments` | đọc: K, viết: `blog:write` | Bình luận dưới bài viết |
| `GET`, `POST /tests/{id}/comments` | viết: `blog:write` | Bình luận dưới đề |
| `GET /comments/{id}/replies` | K, dưới bài viết | Câu trả lời |
| `PUT`, `DELETE /comments/{id}` | sửa: `blog:write` | Sửa, xoá bình luận của mình |
| `POST /blog/posts/{id}/reports` · `/comments/{id}/reports` | | Báo cáo |
| `GET`, `POST /my/posts` · `GET`, `PUT`, `DELETE /my/posts/{id}` | `blog:write` | Bài của tôi |
| `POST /my/posts/{id}/submit` · `withdraw` · `discard` | `blog:write` | Gửi duyệt, rút lại, bỏ bản sửa |
| `POST /my/posts/{id}/images/uploads` · `/images` | `blog:write` | Xin form, gắn ảnh |
| `GET /my/posts/{id}/stats` | `blog:write` | Số liệu |
| `GET /admin/blog/posts` · `/{id}` | `blog:review` | Bài đã gửi |
| `POST /admin/blog/posts/{id}/publish` · `return` · `remove` | `blog:review` | Đăng, trả về, gỡ |
| `PUT /admin/blog/posts/{id}/featured` · `comments-locked` | `blog:review` | Nổi bật (tối đa 3) · khoá bình luận |
| `POST`, `PUT`, `DELETE /admin/blog/tags…` | `blog:review` | Thẻ |
| `GET /admin/blog/reports` · `POST …/{id}/resolve` · `dismiss` | `blog:review` | Báo cáo |
| `PUT /admin/comments/{id}/hidden` | `blog:review` | Ẩn, hiện bình luận |

Bài, bình luận của người khác mà mình không được thấy: 404 như mã không tồn tại.

## Giới hạn

| Việc | Giới hạn |
|---|---|
| Bài chưa đăng · đang chờ duyệt | 20 · 3 mỗi người |
| Gửi duyệt | 10 mỗi ngày |
| Ảnh | 30 lần tải mỗi ngày, 40 mỗi bài |
| Bình luận | 6 mỗi phút, 100 mỗi ngày |
| Cảm xúc và lưu bài | 60 mỗi phút |
| Báo cáo | 20 mỗi ngày, một báo cáo đang mở cho mỗi thứ |
| Để gửi duyệt | Tiêu đề 10 đến 150 ký tự, ít nhất 300 ký tự nội dung, 1 đến 5 thẻ |

Lời gọi từ server Next tới Spring không có IP của khách nên không bị giới hạn theo IP, giống các lời gọi server khác đang có.

## Báo cáo

Lý do: `SPAM`, `OFFENSIVE`, `WRONG`, `COPYRIGHT`, `PRIVATE_INFO`, `OTHER`. Gỡ bài hoặc ẩn bình luận tự đóng mọi báo cáo đang mở về nó. Người duyệt không xử lý báo cáo về nội dung của chính mình, trừ `user:manage`. Họ đọc lý do và lời nhắn, không thấy ai gửi, giống báo lỗi đề. Báo cáo đã đóng quên người gửi sau 90 ngày.

## Dữ liệu

| Migration | Việc |
|---|---|
| community V3 | Sửa `post`, thêm `post_publication`, `post_slug`, `post_review`, `post_image`; `post_tag` giữ thẻ của bản đã đăng; tám thẻ ban đầu |
| community V4 | `saved_post`, `post_view`, `post_view_key`, `post_day_view`; `comment` thêm `part_code`, `edited_at`, `hidden_at` |
| community V5 | `report` |
| community V6 | `post_reaction.type` còn `LIKE`, `INSIGHTFUL` |
| identity V8 | Quyền `blog:write`, `blog:review`. |
| engagement V7 | Năm loại thông báo, `post_id`, `post_slug`, `amount`, bảng `notification_comment` |

`post`, `comment` và các bảng liên quan đang trống trên production vì chưa có code nào ghi, nên V3 đổi cột mà không chép dữ liệu.

## Xoá tài khoản (BAND-79)

Chưa có công cụ. Khi làm, `community` phải: xoá mọi bài của người đó kèm ảnh trong kho, bình luận dưới bài đó và địa chỉ cũ; xoá chữ trong bình luận của người đó ở nơi khác, giữ chỗ khi có câu trả lời; xoá cảm xúc và bài đã lưu; đặt `report.reporter_id` thành trống. `engagement` xoá `notification` và `notification_comment` của người đó. Lượt xem không gắn với tài khoản nên không cần xử lý.

## Thông báo

Dùng chuông và bảng `engagement.notification` của BAND-55. `community` phát event, `engagement` nghe.

| Loại | Ai nhận | Mở ra |
|---|---|---|
| `POST_PUBLISHED` | Tác giả | Bài trên blog |
| `POST_RETURNED`, `POST_REMOVED` | Tác giả, kèm lý do | Bài của tôi |
| `POST_COMMENTED` | Tác giả bài viết | Bình luận dưới bài |
| `COMMENT_ANSWERED` | Người viết bình luận được trả lời | Bình luận dưới bài hoặc dưới đề |

- Bình luận chưa đọc ở cùng một chỗ gộp thành một dòng: "3 bình luận mới dưới bài …". Đọc rồi mà có thêm thì là dòng mới.
- Một bình luận chỉ báo một lần cho mỗi người: tác giả được trả lời thì không nhận thêm dòng "bình luận mới".
- Việc mình tự làm thì không báo. Admin tự duyệt bài của mình cũng vậy.
- Không ghi ai duyệt, ai bình luận, bình luận viết gì. Bình luận có thể bị xoá hoặc ẩn, và hai người có thể chặn nhau sau đó.
- Tác giả của **đề** không nhận thông báo về bình luận dưới đề: họ chỉ đọc được khi đã nộp bài.
- Người từng trả lời trong cùng một bình luận không được báo về câu trả lời sau. Muốn có thì cần nhắc tên, chưa làm.
- Giữ 90 ngày như mọi thông báo.

## Trang đọc

Owner xem bản đầu và yêu cầu chỗ đọc gọn hơn.

- **Một cột chữ 44rem ở giữa trang**, bên cạnh chỉ có mục lục. Bài liên quan nằm cuối trang, sau bình luận.
- **Mục lục** có một đường chạy dọc các đề mục, phần sáng phủ những đề mục đang ở trên màn hình và trượt theo khi cuộn. Cách làm theo mục lục "clerk" của Fumadocs. Trang hẹp thì thành thanh dính ở trên, ghi đề mục đang đọc. Tắt JavaScript thì là danh sách link.
- **Cảm xúc, bình luận, lưu và chia sẻ** ở ngay dưới tên bài. Hai cảm xúc lặp lại ở cuối bài, chỗ người đọc vừa đọc xong. Mỗi loại một màu.
- Khách bấm thả cảm xúc hay bình luận thì sang trang đăng nhập rồi **quay lại đúng bài** (`lib/auth/return-to.ts`, nhớ 30 phút trong tab đó). Đăng nhập bằng Google, GitHub hay Facebook thì chưa quay lại được.
- **Trang chủ**: Blog là tấm biển vàng trên thanh điều hướng, có cả trên điện thoại. Cuối trang có ba bài mới, bài nổi bật trước. Chưa có bài nào thì không hiện.
- **Thông báo** mở thành khung cao tối đa 32rem cạnh sidebar, chia Hôm nay và Trước đó.
- **Sidebar** thu gọn cuộn được khi cửa sổ thấp và luôn cuộn tới mục đang mở.
- **Phòng học (BAND-28) đi theo sang blog.** `/blog` nằm ngoài khu học, nên layout của blog gắn thêm kết nối và khung phòng học cho người đã đăng nhập (`room-elsewhere.tsx`). Cuộc gọi chờ tối đa 5 giây để trang sau nhận tiếp, còn rời phòng thì ngắt ngay.

## Màn hình đã chạy

Chụp từ bản build thật qua proxy, dữ liệu tự viết.

| | |
|---|---|
| ![Mục blog trên trang chủ](2026-12-26-band-29-landing.jpg) | ![Đọc tới giữa bài, mục lục sáng theo](2026-12-26-band-29-reading.jpg) |
| ![Trang blog](2026-12-26-band-29-list.jpg) | ![Trang bài viết của khách](2026-12-26-band-29-article.jpg) |
| ![Trình soạn](2026-12-26-band-29-editor.jpg) | ![Trang duyệt](2026-12-26-band-29-review.jpg) |
| ![Cảm xúc và bình luận](2026-12-26-band-29-comments.jpg) | ![Bài viết trên điện thoại](2026-12-26-band-29-phone.jpg) |
| ![Thông báo](2026-12-26-band-29-bell.jpg) | |

Script tải về khi mở trang, đã nén, đo bằng Chromium với bản build thật:

| Trang | Khách | Đã đăng nhập |
|---|---|---|
| `/blog` | 362 kB | |
| Bài viết | 383 kB | 447 kB |
| `/privacy`, để so | 342 kB | |

Phần dùng chung của mọi trang chiếm hầu hết. Bài viết thêm khoảng 41 kB cho khách, bình luận tải riêng khi cuộn tới. Tiptap (150 kB) chỉ tải ở trình soạn.

## Không làm

Sửa nội dung bài của người khác, tầng trả lời thứ hai, nhắc tên, RSS, dịch bài, chuyển dữ liệu bản cũ, tìm mờ khi gõ sai chữ.
