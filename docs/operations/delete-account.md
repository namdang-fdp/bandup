# Xoá tài khoản theo yêu cầu

Dành cho người trả lời hộp thư và quản trị viên. Dữ liệu nào bị xoá, dữ liệu nào ở lại: xem [danh sách đầy đủ](../architecture/personal-data.md).

## Hạn

| Việc | Hạn |
|---|---|
| Trả lời thư | 2 ngày làm việc |
| Xoá xong | 20 ngày kể từ ngày nhận thư |
| Bản sao lưu cuối cùng còn dữ liệu đó hết hạn | khoảng 3 tháng |

## Khi nhận thư

1. **Kiểm người gửi.** Thư phải đến từ đúng email đã đăng ký. Tìm email đó ở `/admin/users`. Không khớp thì trả lời, nhờ họ gửi lại từ email đã đăng ký. Đừng nói email kia có tài khoản hay không.
2. **Người không vào được hộp thư cũ** thì không xoá theo lời kể. Nhờ họ đăng nhập và đổi email trước.
3. **Còn gói trả tiền?** Hỏi họ về hoàn tiền và làm xong ở trang đơn hàng trước. Xoá xong thì đơn vẫn còn, nhưng không còn biết của ai.
4. Trả lời thư: đã nhận, tài khoản bị khoá ngay khi mình bấm, 24 giờ sau dữ liệu bắt đầu bị xoá và không lấy lại được.

## Trên portal

1. Vào `/admin/users`, mở người đó, bấm nút ba chấm rồi **Xoá tài khoản**. Người đang là quản trị viên thì gỡ vai trò trước.
2. Đọc bảng xem trước. Con số lạ (ví dụ người học mà có hàng trăm đề) là dấu hiệu nhầm người: dừng lại.
3. Gõ lại email của người đó, lý do và mã xác thực của chính bạn. Đừng ghi tên hay email vào lý do, vì lý do nằm lại trong nhật ký quản trị.
4. Tài khoản bị khoá ngay, mọi thiết bị bị đăng xuất, token bị gỡ, trang công khai tắt. Người đó nhận một thư.

**Đổi ý trong 24 giờ:** mở lại trang người đó, bấm **Huỷ lệnh xoá**, nhập mã. Tài khoản mở lại, trừ khi nó đã bị khoá từ trước. Chưa có gì bị xoá.

**Sau 24 giờ:** trang hiện từng phần, chờ, xong hay lỗi. Thường xong trong vài phút. Người đó nhận thư cuối ngay trước khi phần đăng nhập bị xoá. Trang này còn xem được 100 ngày bằng đường dẫn cũ, dù người đó không còn trong danh sách.

## Khi có phần báo lỗi

Mỗi phần tự thử lại vài lần trước khi báo lỗi. Bấm **Chạy lại**: phần đã xong chạy lại cũng không sao. Vẫn lỗi thì xem mã lỗi cạnh tên phần:

- `ai`: ai-service đang tắt hoặc sai khoá dịch vụ. Bật lại rồi chạy lại.
- `auth`: service đăng nhập không trả lời.
- Phần khác: tìm mã người dùng trong nhật ký backend quanh lúc đó.

Đừng xoá tay bằng SQL. Làm vậy sẽ sót file, và lần chạy lại không biết phần nào đã xong.

## Sau khi khôi phục database từ bản sao lưu

Bản sao lưu cũ còn dữ liệu của người đã xoá. Mỗi lần xoá có một file `erasures/<mã người dùng>` trong kho lưu trữ, chỉ có mã và ngày, giữ 100 ngày. Lệnh dưới đây đọc các file đó và hẹn xoá lại ngay.

**Làm trước khi cho người dùng vào lại**, và chỉ khi kho lưu trữ còn nguyên:

1. Dừng `bandup-frontend` và `bandup-backend`. Khôi phục đủ ba phần của database: các schema của backend, `auth` và `ai_cost`.
2. Chạy lệnh một lần, trong thư mục `deploy`, trên máy có khoá giải mã:

   ```sh
   sops exec-env secrets.prod.enc.env 'docker compose -f compose.prod.yaml run --rm --no-deps \
     -e BANDUP_ERASURE_AFTER_RESTORE=true \
     -e JOBRUNR_BACKGROUND_JOB_SERVER_ENABLED=false \
     bandup-backend'
   ```

   Nó tự tắt khi xong. Dòng cuối ghi `<số> accounts will be deleted again`.
3. Dòng cảnh báo `was waiting to be deleted` nghĩa là bản sao lưu có một lệnh xoá đang chờ mà chưa bắt đầu. Lệnh đó bị huỷ và tài khoản vẫn khoá, vì có thể nó đã được huỷ sau lúc sao lưu. Xem lại thư của người đó rồi ra lệnh xoá mới, hoặc mở khoá.
4. Bật lại backend và frontend. Việc xoá chạy trong khoảng một phút, không gửi thư lần nữa.
5. Mở `/admin/users/<mã người dùng>` của vài mã trong `erasures/` để xem các phần đã xong.

Chạy lệnh này hai lần không gây hại. Bỏ qua bước này là để dữ liệu người đã yêu cầu xoá sống lại.

## Sau mỗi lần phát hành có đổi phần này

Tạo một tài khoản thử có vài bài làm và một bộ thẻ, xoá nó, xem đủ các phần báo xong.
