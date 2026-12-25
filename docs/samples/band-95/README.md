# Đề nháp cho bài kiểm tra nhanh (BAND-95)

Hai đề ngắn để ước tính điểm xuất phát. Chữ trong đề do Claude viết riêng cho BandUp, không chép từ đề thật. Người và địa điểm là hư cấu. Nguồn ghi trong file là `COMMUNITY`, vì từ BAND-57 chỉ server mới gắn được `AI_GENERATED`. **Chưa ai duyệt và chưa đăng ở đâu.** Độ khó từng đoạn là ước lượng của người viết, chưa thử với người học.

| File | Phần | Câu | Thời lượng | Đoạn 1, 2, 3 |
|---|---|---|---|---|
| [vstep-listening-placement.json](vstep-listening-placement.json) | Nghe phần 2 | 12 | 7 phút | B1, B2, C1 |
| [vstep-reading-placement.json](vstep-reading-placement.json) | Đọc bài 1 | 10 | 8 phút | B1, B2, C1 |

Số câu theo luật xuất bản của từng phần (`VstepExamPolicy`), nên không đổi được.

## Đưa vào dùng

1. Nhập file ở `/my/tests`. Đề Nghe cần tải thêm file âm thanh, chưa có sẵn: tạo bằng Azure Speech từ transcript như [BAND-52](../band-52/README.md), việc này có phí.
2. Gửi duyệt. Một người khác có quyền duyệt đọc lại và xuất bản.
3. Người có quyền `content:publish` chọn hai đề ở cuối trang `/placement`.
