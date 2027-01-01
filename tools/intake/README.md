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
- `--type` chọn loại: `TEST` (mặc định), `DECK`, `POST`, `IDEA_QUESTION`, `LESSON`. Hai loại cuối cần token gửi số lượng lớn. `POST` viết bằng Markdown. Ảnh đứng riêng một đoạn, `![mô tả](mã "chú thích")`, ảnh bìa là `cover`; mã lấy từ `prepare_upload` hoặc `POST /api/v1/intake/uploads` với `kind` là `IMAGE`, chỉ JPEG tới 2 MB. Script chưa tự tải ảnh của bài viết. `IDEA_QUESTION` chỉ gửi được với `--submit`. Bài nghe viết file là `"mediaFile": "a.mp4"` và `"posterFile": "a.jpg"`, script thay bằng `mediaUploadKey` và `posterUploadKey`.
- `--check` chỉ hỏi BandUp có nhận không. Không gửi, không tải file. Muốn biết lô có xin duyệt được không thì viết cả `--check --submit`; chỉ `--check` thì được xét như bản nháp.
- `--submit` xin duyệt luôn: mục còn lỗi thì không được nhận. Không có `--submit` thì đề nằm ở bản nháp của bạn, còn thiếu cũng được.
- `--notes ghi-chu.json` gửi kèm chỗ không chắc, để người duyệt biết mà xem. Mục có ghi chú không đăng theo cả lô, phải có người mở ra bấm. Khoá là tên file của mục, `part` và `question` có thì ghi:

  ```json
  {"de-1.json": [{"part": "READING_PASSAGE_1", "question": 7, "text": "Sách in mờ, có thể là 1890"}]}
  ```
- BandUp báo `DUPLICATE_OWN` khi mục giống đề chưa đăng hoặc bộ thẻ bạn đã có. Lô có `--submit` thì chỉ `--check` mới báo, vì người duyệt đọc kết quả của lô mà nháp là của riêng bạn.
- Chạy lại với cùng `--ref` và cùng nội dung thì nhận lại lô cũ. Cùng `--ref` mà nội dung khác thì bị từ chối với `SENDER_REF_USED`: đổi `--ref`.
- Mã file đã tải nằm trong `.bandup-uploads.json` ở thư mục đó, để lần gửi lại giống hệt lần đầu. Đừng xoá khi còn muốn gửi lại. Đổi sang tài khoản khác thì xoá nó đi.
- Script thoát với mã 1 khi có mục không được nhận hoặc khi BandUp từ chối.

Test của script: `python3 -m unittest discover tools/intake`.

## Nối thẳng AI bằng MCP

Claude Code, Codex và Claude trên web nối được vào `/api/v1/mcp` với cùng token đó, không cần script. Cách nối ở trang `/account/tokens/connect` trên web. File không đi qua MCP: công cụ `prepare_upload` cho AI một chỗ để tự tải lên, nên AI phải chạy được lệnh trên máy. Nhiều đề hoặc nhiều file thì `send.py` nhanh hơn, và một lần gọi MCP chỉ chứa được chừng 1 MB.

Sau khi gửi, AI còn làm được:

| Việc | Công cụ |
|---|---|
| Đọc lại nội dung hiện tại của một mục | `get_item` |
| Sửa một đề, bộ thẻ hoặc bài viết chưa đăng | `update_item`, kèm `version` từ `get_item` |
| Sửa một đề đã đăng: tạo phiên bản mới chờ duyệt, người học vẫn thấy bản cũ | `update_item`, như trên |
| Thêm thẻ vào bộ thẻ chưa đăng, mỗi lần chừng 100 thẻ | `append_cards` |
| Xoá một bản nháp | `delete_draft` |
| Hỏi từ nào đã có trong bộ thẻ của bạn hoặc thư viện chung | `lookup_terms` |

`check_package`, `send_package`, `update_item` và `append_cards` nhận tham số `content`: cùng dữ liệu đó, viết thành một chuỗi JSON. Dùng nó khi app của AI điền được một chuỗi từ file.

## Dặn Claude Code, Codex

Chép đoạn này vào lời nhắc:

> Đổi tài liệu thành các file JSON, mỗi đề một file, theo `GET $BANDUP_URL/api/v1/intake/types/TEST` (gửi kèm `Authorization: Bearer $BANDUP_TOKEN`). Giữ nguyên chữ và số câu của tài liệu, không tự thêm đáp án: chỗ nào không chắc thì để `answers` trống và báo lại cho tôi. `sourceType` không được là `AI_GENERATED`; nếu máy viết nội dung thì để `COMMUNITY` và ghi rõ trong `sourceRef`. Chạy `python3 tools/intake/send.py <thư mục> … --check --submit`, sửa tới khi không còn dòng "lỗi", rồi chạy lại không có `--check`. Không in token ra màn hình, không ghi token vào file. Ghi chỗ không chắc vào một file và gửi bằng `--notes`. Cuối cùng đưa tôi link của lô và danh sách đó.
