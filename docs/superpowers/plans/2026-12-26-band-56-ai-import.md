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
6. **Xoá nháp không sửa code của `catalog`** (làn B đang sửa): `import_file.import_job_id` thành `ON DELETE SET NULL`, một job mỗi 5 phút xoá object trên MinIO rồi xoá dòng. Job này cũng xoá file quá 30 ngày và xoá chữ khi đề đã xuất bản.
7. **Thử lại là việc mới** với id mới, nhận lại các file; việc hỏng cũ bị xoá. Bắt đầu một lượt nhập mới cũng xoá việc hỏng cũ, để mỗi người giữ nhiều nhất một bộ file hỏng.
8. **6 lần bấm mỗi ngày mỗi người**, trừ admin. Hỏng thì trả lượt, nên thiếu trần này một người cố tình làm hỏng có thể đốt hết 2 USD của cả ngày.
9. Đề Word và chữ dán không có trang: tính 4.000 ký tự là một trang, tối đa 120.000 ký tự cả lượt.
10. Ảnh được trang web thu nhỏ trước khi tải lên: 30 ảnh điện thoại lọt 20 MB, và vị trí chụp trong ảnh không bị gửi đi.
11. **Trang có một ảnh phủ quá 60% và dưới 400 chữ cái** vẫn coi là scan, vì nhiều bản scan có in thêm một dòng địa chỉ trang web. Lớp chữ ẩn dưới trang scan (OCR sẵn) không gửi cho AI, vẫn cho người xem thấy.
12. **AI chép sót thì không tự phát hiện được**: code chỉ so những gì AI viết ra. Giao diện nhắc người nhập tự xem lại chỗ sót.
13. **Trang scan đã đọc thì giữ lại**: lượt nhập hỏng rồi thử lại chỉ trả tiền cho trang còn thiếu.
    Với trang scan và ảnh, "chữ gốc" cũng do AI đọc ra, nên phép so chỉ bắt được lỗi ở bước chép phần. Giao diện nhắc người nhập so thẳng với file gốc.
14. Ảnh nằm trong file Word không được đọc, chỉ ghi `[Image]`.
15. Thời lượng để trống, `kind` do code tính từ các phần tìm được.
16. Upload purpose `test-source`: 20 MB một file và cả lượt nhập, 40 lần xin form mỗi phút, 100 mỗi ngày.
17. Job gặp `OPERATION_IN_PROGRESS` thì chờ 5 giây rồi hỏi lại. JobRunr thử lại 5 lần, lần cuối vẫn lỗi thì báo hỏng và trả lượt. 30 phút không tiến triển thì đánh hỏng.
18. Không cần migration ai-service 005: giá và bảng hiện có đủ dùng.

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

Đọc từ metadata của gói đã cài ngày 26/12/2026. Không có AGPL. GPL chỉ xuất hiện trong danh sách kèm theo ở chỗ giấy phép kép (FreeType, dùng theo FTL) và ở những phần của liblzma, libgcc không nằm trong bản cài.

## Số đo

Đo ngày 26/12/2026 bằng image thật, `docker run --memory 384m --memory-swap 384m`, tổng RSS của service và tiến trình con. File mẫu tự tạo.

| Việc | Đỉnh | Thời gian |
|---|---|---|
| Service lúc chưa làm gì | 108 MB | |
| Mở PDF scan 30 trang, 300 dpi, 17 MB | 153 MB | 0,5 giây |
| Dựng 30 trang đó thành ảnh, 3 lời gọi cùng lúc | 177 MB | 0,4 giây một trang |
| PDF một trang chứa ảnh 50 triệu điểm | 158 MB | 0,6 giây |
| Ảnh JPEG 50 triệu điểm | 256 MB | 0,7 giây |
| Ảnh PNG 12 triệu điểm | 241 MB | 0,7 giây |
| Ảnh PNG, WebP, JPEG lũy tiến 50 triệu điểm | từ chối | |

Đỉnh của cả container 343 MB, không lần nào hết bộ nhớ. Lần đo đầu đặt trần tiến trình con 768 MB thì ảnh PNG và WebP 50 triệu điểm làm chết cả container, nên trần hạ còn 256 MB.

Mỗi trang scan gửi tối đa 2.500 ô, tức 3.000 token vào, khoảng 0,002 USD, cộng chữ trả về. Chưa đo bằng AI thật.
