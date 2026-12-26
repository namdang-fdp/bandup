# BAND-21 — Người dùng đăng đề, người duyệt xuất bản

**Đã duyệt · 23/12/2026** · Kaneo BAND-21 · [Kế hoạch triển khai](../plans/2026-12-23-band-21-content-admin.md)

BAND-16 và BAND-20 đã Done. BAND-21 đang chặn BAND-22.

## Task này làm gì

Sau BAND-20, chỉ người duyệt soạn được đề, và chưa có API nào để xuất bản. Backend cũ thì nhập đề từ ổ `D:\` của một máy Windows, xuất bản thẳng không qua ai xem, và chạy lại là sinh thêm một bộ đề trùng.

Sau BAND-21:

- **Mọi tài khoản đăng được đề**: tự soạn hoặc nhập từ file JSON, rồi gửi duyệt.
- **Người duyệt đề và admin** xem hàng chờ, xuất bản hoặc trả về kèm lý do, và gỡ được đề đã xuất bản.
- **Không ai duyệt được đề của chính mình.**
- Mỗi bước lưu lại ai làm, lúc nào, ghi chú gì.
- Gửi lại cùng một file bao nhiêu lần cũng chỉ có một bản nháp.

## Ai làm được gì

BandUp mở cho mọi người. Owner chốt 23/12: học viên cũng đăng được đề, thay cho giả định hai người dùng trong thiết kế v2.

| Việc | Học viên `USER` | Người duyệt `CONTENT_REVIEWER` | Admin `ADMIN` |
|---|---|---|---|
| Học và làm đề đã xuất bản | ✓ | ✓ | ✓ |
| Soạn, nhập, sửa, xoá, gửi duyệt đề **của mình** | ✓ | ✓ | ✓ |
| Xem đề người khác **đã gửi duyệt**, có đáp án | | ✓ | ✓ |
| Xuất bản hoặc trả về đề người khác | | ✓ | ✓ |
| Xuất bản đề của chính mình | | | |
| Gỡ đề đã xuất bản | | ✓ | ✓ |
| Cấp role | | | ✓ |

- Mọi tài khoản đều có role `USER`, nên cột một áp dụng cho cả ba. Quyền mới là `content:write`, gắn vào `USER`. Admin vẫn phải bật 2FA và đăng nhập chưa quá 12 giờ như BAND-19.
- Bản nháp là của riêng người soạn. Người khác, kể cả người duyệt, nhận 404.
- Người duyệt không sửa đề của người khác. Thấy sai thì trả về kèm lý do. Đề đã xuất bản mà sai thì người duyệt tạo phiên bản mới, khi đó họ là người đăng và phải có người khác duyệt.

## Cần owner quyết

Owner đã chốt cả 9 câu. Plan viết theo các lựa chọn này.

| # | Câu hỏi | Đề xuất | Nếu chọn khác |
|---|---|---|---|
| Q1 | "Nhập đề hiện có" là nhập từ đâu? | **Đã chốt 23/12:** File JSON đúng định dạng bản nháp của BAND-20. Bỏ hẳn bộ đọc file crawl. Nhập ảnh/PDF bằng AI để task riêng, vì Kaneo ghi "chưa mở tính năng AI mới" | |
| Q2 | Có làm màn hình quản trị trong task này không? | **Đã chốt 23/12:** làm ngay sau task này, thành task riêng BAND-49, theo quy tắc mỗi task một nhánh và một PR | |
| Q3 | Có được xuất bản thẳng từ nháp không? BAND-20 đang cho phép | **Đã chốt 23/12:** Không. Mọi đề phải qua `IN_REVIEW`, đúng [thiết kế v2](2026-12-19-bandup-v2-vstep-design.md). Người duyệt bấm xuất bản sau khi xem | |
| Q4 | Ai đăng, ai duyệt? | **Đã chốt 23/12:** mọi user đăng được. Người duyệt đề và admin duyệt. Người đăng không duyệt được đề của mình | |
| Q5 | Slice `importing` có được dùng DTO và enum của `catalog` không? Hai slice cùng module `content`. [modules.md](../../architecture/modules.md) cho gọi service của slice khác và không nhắc tới DTO, nhưng `ArchitectureRulesTest` chỉ cho chạm `service` và `entity`. `TestDraftService.create` nhận `SaveTestRequest`, nên hiện không slice nào khác gọi được nó | **Đã chốt 23/12:** dùng chung `SaveTestRequest`. Sửa test và tài liệu: cho phép `dto` và `enumType` giữa các slice cùng module, vẫn cấm `repository` | |
| Q6 | [ADR-011](../../adr/011-web.md) giao cho task này việc lọc HTML khi lưu. Còn cần không? | **Đã chốt 23/12:** Không lọc. BAND-20 đã chốt nội dung là Markdown, bộ lọc HTML sẽ làm hỏng chữ như `a < b`. Màn hình hiển thị bắt buộc tắt HTML, và ADR-011 được sửa cho khớp | |
| Q7 | Duyệt và xuất bản là một bước hay hai? Thiết kế DB có hành động `APPROVE`, nhưng không có trạng thái "đã duyệt" | **Đã chốt 23/12:** Một bước: bấm xuất bản nghĩa là đã duyệt, lịch sử ghi `PUBLISH`. Bước thứ hai không thêm người kiểm nào | |
| Q8 | Xoá bản nháp là xoá thật? BAND-12 mặc định không dùng `CASCADE` và ưu tiên xoá mềm bằng trạng thái | **Đã chốt 23/12:** Xoá thật, kèm `CASCADE` ở hai bảng sổ ghi. Nháp chưa ai làm bài nên không cần giữ | |
| Q9 | Đề chép từ sách có được xuất bản không? | **Đã chốt 23/12:** code không chặn. `sourceType` vẫn ghi `BOOK` để người duyệt nhận ra, đề đi qua duyệt như mọi đề. Bản quyền do người duyệt quyết | |

## Hướng làm phần nhập đề

| Phương án | Đánh giá |
|---|---|
| **A. JSON đúng định dạng bản nháp, chạy ngay trong request** (đề xuất) | Dùng lại toàn bộ kiểm tra và cách lưu của BAND-20. Chỉ ghi DB nên không cần job nền. Mọi nguồn sau này, kể cả AI, cũng đổ về đúng định dạng này |
| B. Chuyển bốn bộ đọc file crawl sang backend mới | 1.819 dòng, bóc HTML của một trang bên thứ ba. File JSON đã bị xoá khỏi repo theo D5, và [target.md](../../architecture/target.md) cấm seed crawl |
| C. Nhận file, đẩy vào JobRunr xử lý sau | Đúng khuôn [ADR-003](../../adr/003-jobs.md), nhưng khuôn đó dành cho việc gọi dịch vụ ngoài. Ở đây chỉ thêm trạng thái chờ và màn hình theo dõi cho một thao tác ghi DB. Dùng khi có OCR |

## API

Mọi route cần đăng nhập, ghi dữ liệu cần `Origin` và `X-XSRF-TOKEN` như các route khác.

**Người đăng** — quyền `content:write`, chỉ thấy đề của mình:

| Route `/api/v1/my/tests` | Nội dung |
|---|---|
| `GET /` | Đề của tôi, mới tạo trước. Lọc `status`, `examCode`, `title`. `page` từ 0, `size` tối đa 100 |
| `POST /`, `GET /{id}`, `PUT /{id}`, `POST /uploads`, `POST /{id}/revisions` | Các route của BAND-20, chuyển từ `/admin/tests` sang và thêm kiểm người đăng |
| `DELETE /{id}` | Xoá bản nháp và file không còn ai dùng |
| `POST /import` | Tạo bản nháp từ JSON. Trả `{created, test}` |
| `POST /{id}/submit` | Nháp → chờ duyệt. Đề phải đúng luật kỳ thi |
| `GET /{id}/reviews` | Lịch sử duyệt, cũ trước |

**Người duyệt:**

| Route `/api/v1/admin/tests` | Quyền | Nội dung |
|---|---|---|
| `GET /` | `content:review` | Đề đã gửi duyệt trở đi, cùng bộ lọc |
| `GET /{id}` | `content:review` | Đủ nội dung và đáp án. Đề còn nháp trả 404 |
| `GET /{id}/reviews` | `content:review` | Lịch sử duyệt |
| `POST /{id}/request-changes` | `content:review` | Chờ duyệt → nháp. Bắt buộc `note` |
| `POST /{id}/revisions` | `content:review` | Bản nháp mới từ đề đã xuất bản, người gọi là người đăng |
| `POST /{id}/publish` | `content:publish` | Chờ duyệt → xuất bản. Kiểm luật lần nữa. Bắt buộc `submissionId`: ID dòng `SUBMIT` mới nhất mà người duyệt đã đọc |
| `POST /{id}/archive` | `content:publish` | Gỡ đề đã xuất bản. Bắt buộc `note` |

Chuyển đường dẫn lúc này không ảnh hưởng ai, vì chưa màn hình nào gọi các route của BAND-20.

Bốn thao tác đổi trạng thái trả về dòng lịch sử vừa ghi: `id`, `action`, `actorId`, `note`, `createdAt`. Response chỉ có ID người đăng và người duyệt, chưa có tên. BAND-49 quyết cách lấy tên.

| Mã lỗi mới | HTTP | Khi nào |
|---|---|---|
| `OWN_TEST` | 409 | Tự xuất bản đề mình đăng |
| `SUBMISSION_OUTDATED` | 409 | Người đăng đã gửi bản mới hơn bản người duyệt đọc |
| `TOO_MANY_DRAFTS` | 409 | Đã có 10 đề chưa xuất bản |
| `TEST_TOO_LARGE` | 422 | Media của một đề quá 200 MB |

Các lỗi khác dùng mã sẵn có: sai trạng thái là `TEST_NOT_EDITABLE`, sai luật là `TEST_INVALID`, bản gốc đã bị thay hoặc bị gỡ là `TEST_OUTDATED`.

## Giới hạn khi mở cho mọi người

VPS dùng chung chỉ còn khoảng 58 GB đĩa, mà ai cũng đăng ký được. Tôi chọn các ngưỡng này, áp dụng cho mọi role:

> Từ BAND-56 (25/12/2026): 100 đề và tổng 2 GB file chưa xuất bản mỗi người, admin không bị trần. Xem [spec chung](2026-12-25-epic-exam-sources-design.md). Các số dưới đây là của BAND-21.

- Mỗi người tối đa 10 đề đang nháp hoặc chờ duyệt. Hàng chờ duyệt cũng không bị một người làm ngập.
- Mỗi đề tối đa 200 MB media, nên phần chưa xuất bản của một người không quá 2 GB.
- Xin tải file giảm từ 100 xuống 30 lần mỗi ngày, vẫn 20 lần mỗi phút. Một đề đủ bốn kỹ năng cần khoảng 10 file.

Loại file vẫn do trình duyệt khai như [ADR-006](../../adr/006-storage.md) ghi. Chưa thêm bước kiểm nội dung, vì trước khi xuất bản chỉ người đăng và người duyệt mở được file, và file chỉ được phục vụ dưới dạng audio hoặc ảnh.

## Vòng đời

```mermaid
stateDiagram-v2
    [*] --> DRAFT: soạn hoặc nhập
    DRAFT --> DRAFT: sửa
    DRAFT --> [*]: xoá
    DRAFT --> IN_REVIEW: submit
    IN_REVIEW --> DRAFT: request-changes
    IN_REVIEW --> PUBLISHED: publish
    PUBLISHED --> ARCHIVED: archive hoặc có bản mới
```

- Đổi trạng thái và ghi lịch sử nằm chung một transaction, dưới khoá dòng mà BAND-20 đang dùng. Hai người bấm cùng lúc thì chỉ một người thành công.
- Đề đang chờ duyệt không sửa được. Muốn sửa thì chờ người duyệt trả về. Chưa có nút tự rút lại.
- Đề đã xuất bản không xoá được, vì bài làm sẽ trỏ tới nó. `archive` thay cho xoá: đề biến khỏi danh sách nhưng người đang làm dở vẫn mở được theo ID.
- Khi bản mới thay bản cũ, lịch sử chỉ có dòng `PUBLISH` ở bản mới. Bản cũ tra được qua `derivedFromTestId`.

## Nhập đề không trùng

1. Body là JSON giống `POST /my/tests`, qua đúng các kiểm tra đó. Đề được phép dở dang, `problems` cho biết còn thiếu gì.
2. Server chuẩn hoá request rồi tính SHA-256. Đổi khoảng trắng hoặc thứ tự khoá trong file không làm đổi mã này.
3. Người gửi đã nhập mã này: trả lại đề cũ với `created: false`, không ghi gì, không đè lên những chỗ đã sửa sau khi nhập.
4. Chưa nhập: tạo bản nháp và dòng `import_job` trong một transaction. Process chết giữa chừng thì không còn gì, gửi lại là xong.
5. Hai request cùng lúc: mỗi người chỉ tạo hoặc lưu một đề tại một thời điểm, nên request sau chờ rồi trả lại đề của request trước. Ràng buộc UNIQUE là lớp chặn cuối.

Chống trùng theo từng người. Hai người nhập cùng file có hai bản nháp riêng, vì không ai được thấy nháp của người khác. Người duyệt loại bản trùng. Xoá bản nháp thì nhập lại được từ đầu. Sửa file rồi nhập lại sẽ thành đề khác.

File nhập không kèm media, có `media` thì nhận 400. Lý do: mỗi lần tải lên sinh một `uploadKey` mới, nên cùng một đề sẽ ra hai mã. Đề Nghe thì nhập chữ trước, gắn audio vào bản nháp sau.

Nhập nhiều đề thì gọi nhiều lần. Không có route nhập hàng loạt.

## Ranh giới trong module content

| Slice | Giữ gì | Trạng thái |
|---|---|---|
| `catalog` | Đề, trạng thái của đề, media, luật kỳ thi. Nơi duy nhất ghi bảng `test` | Có từ BAND-20, thêm người đăng, danh sách, xoá, giới hạn, `submit`, trả về, gỡ |
| `review` | `test_review` và các route đổi trạng thái. Gọi service của `catalog` | Làm ở đây |
| `importing` | `import_job` và việc chống trùng. Gọi `TestDraftService.create` | Làm ở đây, chỉ JSON. Ảnh/PDF dùng thêm `import_file` và job, ở task sau |
| `generation` | `generation_job`. Tạo **bản nháp** qua `TestDraftService.create` như `importing`, rồi đi cùng đường duyệt. Không bao giờ tự xuất bản | Chỉ chốt ranh giới |
| `topic` | Bốn bảng `topic*` và `sentence_frame`, gồm cả trạng thái của chủ đề. Không phải đề thi nên không đi qua `catalog` | Chỉ chốt ranh giới |

Hai chỗ DB hiện chưa đỡ được chủ đề, đề xuất cho task làm `topic`, chưa sửa ở đây:

- **Lịch sử duyệt:** `test_review` chỉ trỏ tới đề. Slice `topic` tự giữ bảng `topic_review` cùng hình dạng và cùng bốn hành động, thay vì để `test_review` trỏ tới hai loại.
- **Chủ đề do AI sinh:** `generation_job` chỉ có `test_id`. Thêm `topic_id`, mỗi job có tối đa một trong hai. `generation` gọi service của `topic` để tạo chủ đề nháp.

## Dữ liệu

Hai migration, vẫn 63 bảng.

`identity/V3`: quyền `content:write`, gắn cho role `USER`.

`content/V2`:

- `import_job` thêm `content_hash text` và ràng buộc UNIQUE theo (`requested_by`, `content_hash`). Cột được phép null cho nguồn ảnh/PDF sau này.
- `test_review.test_id` và `import_job.test_id` thêm `ON DELETE CASCADE`. Đây là ngoại lệ so với mặc định `NO ACTION` của BAND-12, owner đã chốt ở Q8. Lý do: hai bảng này chỉ là sổ ghi của một đề và thuộc slice khác, nên `catalog` không được tự xoá chúng. `generation_job` chưa có dữ liệu, task sinh đề sẽ quyết. Chỉ bản nháp mới xoá được, nên lịch sử của đề đã xuất bản không bao giờ mất.

## Đối chiếu API cũ (ADR-012)

| Endpoint cũ | Xử lý |
|---|---|
| `POST /admin/craw-tests/{reading,listening}/import-all`, `/import-batch`, `reading/import/{testNumber}`, `{speaking,writing}/import-all` (7 route) | **Loại.** Đọc ổ đĩa của server và xuất bản thẳng. Thay bằng `POST /api/v1/my/tests/import` |
| `DELETE /tests/{id}` | **Giữ, thu hẹp.** Bản nháp: `DELETE /api/v1/my/tests/{id}`. Đề đã xuất bản: `/api/v1/admin/tests/{id}/archive` |
| `DELETE /tests/{userId}/by-status` | **Loại.** Xoá hàng loạt đề của một người, kể cả đề đã xuất bản |

## Ngoài phạm vi

| Việc | Để ở đâu |
|---|---|
| Màn hình quản trị và soạn đề | BAND-49 |
| Một người mở cùng bản nháp ở hai tab (lần lưu sau ghi đè) | BAND-49 |
| Báo người đăng khi đề được duyệt hoặc trả về | Chưa có task. Tạm thời xem trong "Đề của tôi" |
| Khoá người đăng bậy | BAND-34 (khoá tài khoản) |
| Nhập ảnh/PDF, AI sinh đề, bộ chủ đề | Sau BAND-39 |
| Cờ lỗi câu hỏi (`question_flag`) | Sau BAND-22. Cờ tính từ bài làm thật, giờ chưa có bài làm nào. Chưa có task Kaneo |
| Đưa đề đã gỡ trở lại | Chưa làm. Đề `ARCHIVED` không tạo được phiên bản mới |

## Nghiệm thu

| Tiêu chí Kaneo | Bằng chứng tự động |
|---|---|
| Nháp đến xuất bản | Qua HTTP: học viên nhập đề, gửi duyệt, bị trả về, sửa, gửi lại, xuất bản, người học thấy trong danh sách. Lịch sử đủ bốn dòng đúng thứ tự, đúng người |
| Không đi tắt | Xuất bản từ nháp, gửi duyệt hai lần, sửa hoặc xoá đề đang chờ duyệt hay đã xuất bản: đều 409, DB không đổi |
| Tranh chấp | Sửa và gửi duyệt cùng lúc 20 vòng: đề chờ duyệt luôn đúng luật. Hai người xuất bản cùng lúc: một thành công, một dòng `PUBLISH` |
| Người đăng không tự duyệt | Người duyệt và admin tự xuất bản đề mình đăng nhận 409 `OWN_TEST`. Người duyệt khác xuất bản được |
| Cấm user thường | Học viên gọi mọi route `/admin/tests` nhận 403, ẩn danh 401. Người chỉ có `content:review` không xuất bản và không gỡ được |
| Đề của ai người nấy thấy | Học viên khác và người duyệt đọc, sửa, xoá, gửi duyệt, tạo phiên bản từ nháp của người khác đều nhận 404 giống hệt ID không tồn tại |
| Giới hạn | Đề thứ 11, đề quá 200 MB và lần xin tải thứ 31 trong ngày bị từ chối. Xuất bản một đề thì đăng tiếp được |
| Retry nhập không trùng | Gửi lại sau khi xong, gửi 8 request cùng lúc, đổi khoảng trắng và thứ tự khoá: luôn một đề, một `import_job`. Hai người nhập cùng file không thấy đề của nhau. Lỗi giữa chừng không để lại gì |
| Ghi rõ endpoint giữ hoặc loại | Bảng trên, chép vào [legacy-endpoints.md](../../audit/legacy-endpoints.md) |

Fixture dùng chữ tự đặt. Không dùng JSON crawl còn trong bản clone cũ.

## Rủi ro

- **Công việc của người duyệt tăng theo số người đăng.** Chưa có thông báo khi có đề mới. Nếu chỉ có một người duyệt thì đề của chính họ không ai duyệt được, nên cần ít nhất hai.
- **Bản quyền không do code giải quyết** (Q9). Người đăng có thể khai sai nguồn, và mọi người duyệt đều xuất bản được đề sách. Người duyệt cần biết quy ước này.
- **Một người lập nhiều tài khoản** vẫn vượt được giới hạn dung lượng. Theo dõi đĩa ở BAND-32, giới hạn theo IP ở BAND-37.
- **Gỡ đề không chặn hẳn việc đọc.** Người học có ID vẫn xem được thông tin đề đã gỡ. BAND-22 cần quyết: đề đã gỡ có cho bắt đầu bài mới không.
