# Bài nghe từ VOA Learning English

`lessons.json` là 40 video ngắn của VOA Learning English: 30 bài "English in a Minute" (thành ngữ) và 10 bài "Everyday Grammar" (ngữ pháp). `load.py` tải từng video rồi tạo bài nháp kèm lời ở `/admin/lessons`, không cần AI. Script không bao giờ đăng bài: người duyệt kiểm lời rồi tự bấm đăng.

## Chạy

Cần Python 3, không cần cài thêm gì. Dùng một tài khoản có quyền `content:review` và không bật xác thực hai bước.

```sh
export BANDUP_URL=http://localhost:3000   # địa chỉ của proxy, đúng như trên trình duyệt
export BANDUP_EMAIL=...
read -rs BANDUP_PASSWORD && export BANDUP_PASSWORD
python3 tools/voa-lessons/load.py --limit 3   # bỏ --limit để nạp cả 40 bài
```

- Chạy lại không tạo trùng. Bài được nhận ra bằng link gốc, ở mọi trạng thái, kể cả đã đăng hay đã gỡ.
- Bài đã có trong app thì được giữ nguyên, kể cả khi lời trong `lessons.json` đã đổi. Chỉ bài trống lời mới được xin máy nháp.
- 40 video chiếm khoảng 375 MB trong kho file. Video và ảnh không nằm trong Git.
- Khi AI bật, mỗi bài được đăng dùng thêm một lượt nhận giọng nói để chia câu, tổng cộng khoảng 50 phút cho 40 bài.
- `python3 tools/voa-lessons/load.py --check` chỉ kiểm danh sách. `python3 -m unittest discover tools/voa-lessons` chạy test của script.

Từ BAND-102 còn một đường khác: gửi bài nghe thành lô bằng [`tools/intake/send.py`](../intake/README.md) với `--type LESSON`, cần token nạp lớn. Script ở đây vẫn dùng được như cũ.

## Lời bài

Ngày 25/12/2026, Azure nghe cả 40 video rồi lời được sửa theo phụ đề in sẵn trong hình. Chỗ khác với phụ đề: "Dr." viết thành "Doctor", số viết thành chữ, bỏ dấu ngoặc và chú thích hành động, vì người học chép những gì nghe được. Câu chỉ hiện bằng chữ minh hoạ thì lấy từ bản máy nghe. **Chưa có người nghe lại**: owner duyệt trước khi đăng.

## Bản quyền

[Điều khoản của VOA Learning English](https://learningenglish.voanews.com/p/6861.html) nói chữ, MP3, ảnh và video của họ thuộc phạm vi công cộng, dùng lại phải ghi nguồn `learningenglish.voanews.com`. Nội dung của AP, Reuters và AFP thì không được dùng lại. BandUp ghi nguồn và link trang gốc ở mỗi bài.

Ngày 25/12/2026, với từng bài trong danh sách:

- Đã mở trang gốc: không có chữ nào ghi nguồn AP, Reuters hay AFP.
- Đã xem ảnh bìa và 12 khung hình cách đều của video: chỉ có người dẫn của VOA, hình minh hoạ và ảnh kho, không thấy logo hay dòng ghi nguồn của hãng tin.
- Chưa nghe phần tiếng. Người duyệt nghe khi kiểm lời, và không đăng nếu thấy tiếng của hãng tin.

Không lấy "English @ the Movies" vì có cảnh phim của hãng phim, và các bản tin vì hay dùng hình của hãng tin. Danh sách chỉ có thành ngữ và ngữ pháp, nên ba chủ đề đời sống, phim ảnh và khoa học chưa có bài.

Trình độ (`level`) là ước lượng của BandUp, VOA không ghi.
