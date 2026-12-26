# Mọi loại nội dung đều có đường nạp

**Owner yêu cầu ngày 26/12/2026, làm luôn trong epic Nguồn đề. Các mục Q chờ owner xem lại** · Kaneo BAND-69 và epic Nguồn đề · [Spec epic](2026-12-25-epic-exam-sources-design.md)

## Mục đích

BandUp cần nhiều loại dữ liệu, và loại nào cũng phải nạp được mà không cần sửa code. Hiện tại người nạp. Sau này một data pipeline hoặc một agent qua MCP nạp, nên mỗi loại có đúng một dạng JSON, dùng chung cho màn hình và cho máy.

## Nạp ở đâu

| Nội dung | Người nạp | Máy gọi (`/api/v1`) | Quyền | Người học thấy khi nào |
|---|---|---|---|---|
| Đề thi | `/my/tests`: dán từ AI ngoài, file JSON, BandUp đọc file, hoặc soạn tay | `POST /my/tests/import` | `content:write` | Sau khi được duyệt |
| Audio, ảnh của đề | Trang soạn đề | API tải file của bản nháp | `content:write` | Cùng với đề |
| Bài nghe ngắn (chép, nhại) | `/admin/lessons` | API bài nghe, xem `tools/voa-lessons/load.py` | `content:review`, đăng cần `content:publish` | Khi được đăng |
| Bài kiểm tra đầu vào | Nhập như đề thi, rồi chọn đề ở `/placement` | `PUT /placement/papers/{skill}` | `content:publish` | Ngay khi chọn |
| Bộ thẻ của mình | `/decks`: gõ, dán bảng, **dán từ AI ngoài (mới)** | `POST /decks`, `POST /decks/{id}/items` | Ai cũng được | Chỉ mình thấy |
| **Bộ thẻ chung (mới)** | Tạo bộ như trên, bấm "Chia sẻ cho mọi người" | `PUT /shared-decks/{id}` | `content:publish` | Ngay khi chia sẻ |
| **Câu hỏi "Biến ý thành câu" (mới)** | `/ideas`, nút "Thêm câu hỏi" | `POST /ideas/questions` | `content:publish` | Ngay khi thêm |

Ví dụ request của từng route nằm trong `bruno/`, kiểu dữ liệu đầy đủ trong `backend/openapi.json`.

## Dạng JSON mới

Thẻ. Dán vào bộ có sẵn thì chỉ cần `items`; `POST /decks` thêm `title` và `description`:

```json
{"items": [{"term": "cut down on", "meaningVi": "cắt giảm", "partOfSpeech": "cụm động từ", "ipa": "/kʌt daʊn ɒn/", "exampleEn": "…", "exampleVi": "…", "collocations": ["cut down on waste"]}]}
```

Câu hỏi. `topic` là một trong `ENVIRONMENT`, `EDUCATION`, `TECHNOLOGY`, `HEALTH`, `TRAVEL`, `FAMILY`; `kind` là `SPEAKING_1`, `SPEAKING_3` hoặc `WRITING`:

```json
{"questions": [{"topic": "TRAVEL", "kind": "SPEAKING_1", "promptEn": "…", "promptVi": "…"}]}
```

Màn hình có nút chép câu lệnh cho AI ngoài, như phần nhập đề. Thẻ được điền vào bảng để sửa trước khi lưu. Câu hỏi được xem lại trước khi thêm.

## Các quyết định

| # | Câu hỏi | Đã làm | Phương án khác |
|---|---|---|---|
| Q1 | Học bộ thẻ của người khác bằng cách nào | **Chép về thành bộ riêng**, đúng đề xuất trong BAND-69. Bộ gốc bị sửa, gỡ hay xoá thì bản chép và lịch sử ôn vẫn còn | Học chung một bộ: phải đổi cách khoá, và chủ xoá bộ thì mọi người mất lịch sử |
| Q2 | Ai đưa bộ thẻ vào kho | **Người duyệt và admin** (`content:publish`), chỉ với bộ của mình, không qua bước duyệt. Người học chưa chia sẻ được, nên chưa cần báo lỗi và kiểm duyệt bộ thẻ | Ai cũng chia sẻ được: phải làm thêm duyệt, báo lỗi, xử lý bản quyền |
| Q3 | Ai gỡ | **Ai có `content:publish`** cũng gỡ được bộ của người khác | |
| Q4 | Có hiện tên người đăng không | **Không**, kể cả tiến độ ôn của họ | Hiện tên: phải thêm vào trang quyền riêng tư |
| Q5 | Giới hạn | Bộ đang chia sẻ **không tính vào mức 100 bộ** của người nạp. Một lần thêm tối đa 100 câu hỏi | |
| Q6 | Sửa câu hỏi | **Không sửa.** Xoá được khi chưa ai trả lời, vì bài viết trỏ tới câu đó | Ẩn câu đã có người trả lời: cần thêm cột, làm khi cần |
| Q7 | Gửi lại cùng danh sách câu hỏi | **Câu trùng chữ tiếng Anh bị bỏ qua**, nên máy gửi lại an toàn | |
| Q8 | Câu ví dụ trên thẻ | Câu lệnh yêu cầu **AI tự viết câu mới**, không chép từ sách | |

## Để sau

- **Cho máy nạp:** token riêng cho pipeline và một MCP server gọi các route trên. Hiện script phải đăng nhập bằng tài khoản, như `load.py`.
- Người học chia sẻ bộ thẻ, tên người đăng và báo lỗi bộ thẻ: phần còn lại của BAND-69.
- Chủ đề mới ngoài sáu chủ đề hiện có: cần migration và chữ trên màn hình.
- Người từng là người duyệt mà mất quyền thì vẫn sửa được bộ mình đã chia sẻ. Admin gỡ bộ đó được.

## Bảo mật

Bộ riêng tư trả 404 ở mọi đường dẫn của kho chung, kể cả với admin. Bộ chung chỉ trả tên, mô tả và chữ trên thẻ. Chữ do người nạp dán vào được hiện dạng chữ thường, không chạy HTML. Không có dữ liệu cá nhân mới, nên trang quyền riêng tư giữ nguyên.
