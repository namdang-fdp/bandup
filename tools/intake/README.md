# Gửi nội dung vào BandUp

`send.py` gửi một thư mục JSON thành một lô. Script không bao giờ đăng: người duyệt xem lô rồi bấm đăng trên web. Mọi thứ script làm được thì gọi thẳng API cũng được, xem nhóm **Intake** trong `backend/openapi.json`.

## Chạy

Cần Python 3, không cần cài thêm gì. Tạo token ở `/account/tokens`; token chỉ hiện một lần.

```sh
export BANDUP_URL=http://localhost:3000   # địa chỉ của proxy, đúng như trên trình duyệt
read -rs BANDUP_TOKEN && export BANDUP_TOKEN

python3 tools/intake/samples.py ~/lo-mau   # 40 đề mẫu để thử: 31 đạt, 7 trùng, 2 hỏng
python3 tools/intake/send.py ~/lo-mau --title "Đề mẫu" --ref mau-1 --source COMMUNITY --source-name "samples.py" --check --submit
python3 tools/intake/send.py ~/lo-mau --title "Đề mẫu" --ref mau-1 --source COMMUNITY --source-name "samples.py" --submit
```

Token thường gửi được 20 mục một lô. Lô 40 đề mẫu cần token gửi số lượng lớn, chỉ quản trị viên tạo được.

- Mỗi file `.json` là một mục, tên file là mã của mục. Hình dạng của một đề và một ví dụ được nhận: `GET /api/v1/intake/types/TEST`.
- File đi kèm viết là `{"kind": "AUDIO", "file": "a.mp3"}`. Script tải file lên rồi thay `file` bằng `uploadKey`. File phải nằm trong thư mục đó.
- `--type` chọn loại: `TEST` (mặc định), `DECK`, `POST`, `IDEA_QUESTION`, `LESSON`. Hai loại cuối cần token gửi số lượng lớn. `POST` viết bằng Markdown và không có ảnh. `IDEA_QUESTION` chỉ gửi được với `--submit`. Bài nghe viết file là `"mediaFile": "a.mp4"` và `"posterFile": "a.jpg"`, script thay bằng `mediaUploadKey` và `posterUploadKey`.
- `--check` chỉ hỏi BandUp có nhận không. Không gửi, không tải file. Muốn biết lô có xin duyệt được không thì viết cả `--check --submit`; chỉ `--check` thì được xét như bản nháp.
- `--submit` xin duyệt luôn: mục còn lỗi thì không được nhận. Không có `--submit` thì đề nằm ở bản nháp của bạn, còn thiếu cũng được.
- Chạy lại với cùng `--ref` và cùng nội dung thì nhận lại lô cũ. Cùng `--ref` mà nội dung khác thì bị từ chối với `SENDER_REF_USED`: đổi `--ref`.
- Mã file đã tải nằm trong `.bandup-uploads.json` ở thư mục đó, để lần gửi lại giống hệt lần đầu. Đừng xoá khi còn muốn gửi lại. Đổi sang tài khoản khác thì xoá nó đi.
- Script thoát với mã 1 khi có mục không được nhận hoặc khi BandUp từ chối.

Test của script: `python3 -m unittest discover tools/intake`.

## Nối thẳng AI bằng MCP

Claude Code, Codex và Claude trên web nối được vào `/api/v1/mcp` với cùng token đó, không cần script. Cách nối ở trang `/account/tokens/connect` trên web. MCP không gửi được file: đề có audio thì dùng `send.py`.

## Dặn Claude Code, Codex

Chép đoạn này vào lời nhắc:

> Đổi tài liệu thành các file JSON, mỗi đề một file, theo `GET $BANDUP_URL/api/v1/intake/types/TEST` (gửi kèm `Authorization: Bearer $BANDUP_TOKEN`). Giữ nguyên chữ và số câu của tài liệu, không tự thêm đáp án: chỗ nào không chắc thì để `answers` trống và báo lại cho tôi. `sourceType` không được là `AI_GENERATED`; nếu máy viết nội dung thì để `COMMUNITY` và ghi rõ trong `sourceRef`. Chạy `python3 tools/intake/send.py <thư mục> … --check --submit`, sửa tới khi không còn dòng "lỗi", rồi chạy lại không có `--check`. Không in token ra màn hình, không ghi token vào file. Cuối cùng đưa tôi link của lô và danh sách chỗ không chắc.
