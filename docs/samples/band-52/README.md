# Đề mẫu của BAND-52

Năm đề nhỏ để thử màn làm bài: mỗi kỳ thi một phần Nghe và một bài Đọc, thêm một bài Viết VSTEP. Chữ trong đề do Claude viết riêng cho BandUp, không chép từ đề thật. Người, thị trấn và địa điểm trong bài là hư cấu. Nguồn ghi trong file là `COMMUNITY`, vì từ BAND-57 chỉ server mới gắn được `AI_GENERATED`. Đề cần người xem lại trước khi dùng cho người học thật.

| File | Kỳ thi, phần | Câu | Dạng câu |
|---|---|---|---|
| [vstep-listening-1.json](vstep-listening-1.json) | VSTEP, Nghe phần 1 | 8 | Chọn một |
| [vstep-reading-1.json](vstep-reading-1.json) | VSTEP, Đọc bài 1 | 10 | Chọn một |
| [vstep-writing-1.json](vstep-writing-1.json) | VSTEP, Viết bài 1 | 1 | Viết thư |
| [ielts-listening-1.json](ielts-listening-1.json) | IELTS, Nghe phần 1 | 10 | Điền, chọn một, chọn hai |
| [ielts-reading-1.json](ielts-reading-1.json) | IELTS, Đọc bài 1 | 13 | Đúng/Sai/Không có, nối đoạn, chọn hai, điền từ, ngân hàng từ |

`frontend/tests/unit/features/content/samples.test.ts` kiểm cả năm file bằng đúng schema của ô nhập đề.

## Nhập một đề

1. Vào `/my/tests`, nhập file JSON.
2. Với đề Nghe, tải file âm thanh lên trong trang soạn đề. File JSON không chứa âm thanh.
3. Gửi duyệt. Một tài khoản khác có quyền duyệt mở `/admin/tests` và xuất bản. Không ai tự duyệt đề của mình.

## File âm thanh

Không nằm trong Git. Đã tạo một lần bằng Azure Speech ngày 24/12/2026, qua `synthesize` trong `ai-service/src/bandup_ai/azure_speech.py`. Giọng `en-GB-SoniaNeural` và `en-GB-RyanNeural` đọc transcript trong file JSON, mỗi lượt lời một lần gọi, rồi ghép bằng `ffmpeg`. Đề VSTEP nghỉ 12 giây sau mỗi đoạn. Có thể tạo lại từ transcript, việc này gọi dịch vụ có phí.
