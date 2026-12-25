# BAND-56 việc 2: nhập đề bằng AI

Theo [spec chung](../specs/2026-12-25-epic-exam-sources-design.md), mục "Nhập bằng AI" và "Chi phí và quyền riêng tư". Nhánh `feature/band-57-exam-sources-ai`. Chưa gọi AI thật lần nào.

## Đường đi

`file hoặc chữ dán → chữ từng trang → dàn ý (vị trí) → từng phần → code so lại → bản nháp`

Backend điều khiển, ai-service không giữ trạng thái. Mỗi lời gọi model là một operation, `requestId` = `JobIds.stable("content.import:<bước>", id việc)`, nên chạy lại thì ai-service trả kết quả cũ, không tốn tiền.

| Bước | Route của ai-service | Tính năng trong sổ | Tốn tiền |
|---|---|---|---|
| Lấy chữ | `POST /internal/v1/document-readings` | không vào sổ | Không |
| Chép trang scan, ảnh | `POST /internal/v1/page-transcriptions` | `test-import-page` | Có |
| Dàn ý | `POST /internal/v1/test-outlines` | `test-import-outline` | Có |
| Tách một phần | `POST /internal/v1/test-parts` | `test-import-part` | Có |

Trần ngày cộng mọi tính năng bắt đầu bằng `test-import-` và `test-generation-`. BAND-57 chỉ cần đặt tên theo tiền tố này.

## Quyết định tự đưa ra

1. **File lạ mở trong tiến trình con**, bị giết khi quá giờ, có trần bộ nhớ và không thấy biến môi trường. Giới hạn giờ trên thread không dừng được pdfium, và pdfium sập thì không kéo ai-service theo.
2. **Mỗi trang scan một lời gọi**, thay vì vài trang. Trang không lẫn vào nhau, hỏng một trang chỉ trả tiền lại một trang. Tốn thêm phần chỉ dẫn, khoảng 0,0003 USD một trang. Backend chạy tối đa 3 lời gọi cùng lúc.
3. **Chữ ẩn vẫn nằm trong chữ gửi cho AI**, và được liệt kê riêng cho người nhập và người duyệt. Bỏ nó đi thì chữ trắng trên nền đậm (tiêu đề bảng) cũng mất. Người đọc luôn thấy đúng thứ AI thấy.
4. **Không có đoạn đáp án thì code xoá mọi đáp án AI trả về.** Có đoạn đáp án mà không thấy đáp án đó cạnh số câu thì đánh dấu.
5. **Bảng `content.running_ai_work`**, khoá chính là người dùng: một người một việc, dùng chung cho nhập và sinh. Index trên `import_job` không thấy được `generation_job`.
6. **Xoá nháp không sửa code của `catalog`** (làn B đang sửa): `import_file.import_job_id` thành `ON DELETE SET NULL`, một job mỗi phút xoá object trên MinIO rồi xoá dòng. Job này cũng xoá file quá 30 ngày và xoá chữ khi đề đã xuất bản.
7. **Thử lại là việc mới** với id mới, nhận lại các file; việc hỏng cũ bị xoá. Bắt đầu một lượt nhập mới cũng xoá việc hỏng cũ, để mỗi người giữ nhiều nhất một bộ file hỏng.
8. **6 lần bấm mỗi ngày mỗi người**, trừ admin. Hỏng thì trả lượt, nên thiếu trần này một người cố tình làm hỏng có thể đốt hết 2 USD của cả ngày.
9. Đề Word và chữ dán không có trang: tính 4.000 ký tự là một trang, tối đa 120.000 ký tự cả lượt.
10. Ảnh được trang web thu nhỏ trước khi tải lên: 30 ảnh điện thoại lọt 20 MB, và vị trí chụp trong ảnh không bị gửi đi.
11. Thời lượng để trống, `kind` do code tính từ các phần tìm được.

## Thứ tự

1. Backend: job, giữ lượt, trần ngày, timeout, dọn; chạy được với chữ dán. ai-service: dàn ý, tách phần.
2. Word, PDF có chữ. Giao diện: thẻ thứ ba, tiến độ, màn kiểm tra. `/privacy`. **Commit cụm chạy được.**
3. Ảnh và scan: `LlmRequest.images`, giá trần, chép trang, đo bộ nhớ, `tests/live_import.py`.
4. Gộp lại nhánh epic, khối chữ cho người duyệt. ADR-005, ADR-006, README.

## Giấy phép

| Thư viện | Bản | Giấy phép | Để làm gì |
|---|---|---|---|
| `pypdfium2` | 5.16.0 | BSD-3-Clause, Apache-2.0; PDFium và thư viện kèm theo BSD, MIT, Apache, FreeType, libtiff, IJG | Đọc và dựng trang PDF |
| `pillow` | 13.0.0 | MIT-CMU | Mở ảnh lạ, xoay theo EXIF, thu nhỏ, nén JPEG |

Đọc từ metadata của gói đã cài ngày 26/12/2026. Không có GPL/AGPL.

## Số đo

_Điền khi đo._
