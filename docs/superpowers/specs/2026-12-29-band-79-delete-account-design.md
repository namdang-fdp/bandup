# BAND-79: Xoá tài khoản và dữ liệu người dùng

**Chờ owner duyệt** · 29/12/2026 · Kaneo BAND-79

## Vấn đề

Trang quyền riêng tư hứa trả lời yêu cầu xoá trong 2 ngày làm việc và xoá xong trong 20 ngày. Hiện chưa có công cụ, owner phải xoá tay ở hơn mười schema, kho file và auth. Sót một bảng thì không ai biết.

## Kết quả cần có

- Admin xoá trọn một tài khoản từ portal và thấy từng phần đã xong chưa.
- Đứt giữa chừng thì chạy tiếp được, không xoá nhầm người khác.
- Bảng mới sinh ra sau này mà quên khai báo xoá thì CI báo đỏ.
- Khôi phục từ bản sao lưu thì biết phải xoá lại những ai.

**Không làm:** nút tự xoá cho người học, tải về dữ liệu của mình, tự đọc email yêu cầu.

## Bốn điểm cần owner duyệt

| | Câu hỏi | Đề xuất |
|---|---|---|
| 1 | Người khác đã làm đề của người bị xoá | Xoá đề. Người khác giữ điểm và câu trả lời của họ, trang xem lại ghi "Đề này đã bị gỡ". Trang quyền riêng tư đã hứa xoá đề |
| 2 | Giữ lại gì | Đơn mua gói và giao dịch, mã băm tài khoản Google đã nhận lượt miễn phí, số tiền AI đã tốn. Không giữ tên và email. Đây là những gì trang quyền riêng tư đang nói |
| 3 | Có chờ trước khi xoá không | Khoá ngay, chờ 24 giờ rồi mới xoá. Admin bấm nhầm thì huỷ được trong 24 giờ đó |
| 4 | Phòng học người đó làm chủ | Giao cho thành viên khác theo luật rời phòng đang có. Không còn ai thì đóng và xoá phòng |

## Phương án

| | Cách | Đánh giá |
|---|---|---|
| **A** | **Mỗi module tự xoá phần của mình qua một interface chung, một job gọi lần lượt** | Chọn. Giữ ranh giới module, biết phần nào xong, chạy lại được |
| B | Phát một event, module nào nghe thì xoá | Không biết đã đủ chưa, và lỗi của một listener khó thấy |
| C | Một script SQL xoá khắp các schema | Phá ranh giới, bỏ sót file trong kho lưu trữ, quên cập nhật khi thêm bảng |

## Thiết kế

### Các bước với admin

1. Ở `/admin/users`, mở người học, chọn **Xoá tài khoản**.
2. Bảng xem trước: số bài làm, đề, bộ thẻ, bài viết, phòng, và những gì được giữ lại. Còn gói trả tiền thì cảnh báo.
3. Admin gõ lại email của người đó và lý do, rồi xác nhận.
4. Tài khoản bị khoá ngay, mọi thiết bị bị đăng xuất, token bị gỡ, trang công khai tắt.
5. Sau 24 giờ job chạy. Admin thấy từng phần: chờ, xong, hoặc lỗi kèm nút chạy lại.

Cần quyền `user:manage`. Không xoá được chính mình hoặc người đang có quyền admin: phải gỡ quyền trước. Mỗi lệnh đều ghi vào nhật ký admin, không ghi tên và email của người bị xoá.

Gửi một thư báo khi khoá và một thư báo đã xoá xong. Thư thứ hai cần địa chỉ email sau khi dữ liệu mất, nên auth gửi thư này ngay trước khi xoá bản ghi của mình, tức là bước gần cuối.

### Interface

Đặt ở phần dùng chung để `identity` gọi được mà không phụ thuộc module tầng trên, cùng kiểu với `IntakeHandler`:

```java
public interface PersonalData {
    String part();
    Map<String, Long> count(UUID userId);
    void erase(UUID userId);
}
```

`erase` chạy lại bao nhiêu lần cũng được, xoá theo lô, không giữ một transaction dài. Trước khi xoá dòng phải ghi lại các object key cần xoá, để đứt giữa chừng không để lại file mồ côi.

Thứ tự: `room` → `community` → `engagement`, `analytics` → `practice` → `vocabulary` → `content` → `intake` → `monitor`, `control` → `billing` → ai-service → auth → `identity`.

Tiến độ nằm ở `identity.account_erasure` và `identity.account_erasure_step`: mã người dùng, ai ra lệnh, lúc nào, trạng thái từng phần, loại lỗi. Xoá xong thì giữ dòng này 100 ngày, chỉ còn mã, không có tên và email.

### Xoá và giữ

| Phần | Xoá | Giữ hoặc đổi |
|---|---|---|
| auth | user, session, account, khoá hai bước, xác minh | nhật ký bảo mật: bỏ mã người dùng, IP và trình duyệt |
| identity | tài khoản, hồ sơ, quyền, token, ảnh đại diện và ảnh bìa | |
| practice | bài làm, điểm, bài viết, chép và nói theo, buổi nói, bản ghi, giám khảo tự tạo | |
| content | đề, bài nghe do người đó tạo, lần nhập và sinh đề, file | bước duyệt người đó làm trên đề của người khác: giữ bước, bỏ mã người |
| vocabulary | bộ thẻ, thẻ, lịch sử ôn, bản chia sẻ | bản người khác đã chép là của họ |
| community | bài viết, ảnh, cảm xúc, bài đã lưu, bạn bè, chặn | bình luận có trả lời: xoá chữ, còn chỗ trống, dùng `Comment.erase` |
| room | tin nhắn, thành viên, phiên học, việc cần làm, cuộc gọi, lời mời | phòng giao cho người khác |
| engagement, analytics, monitor | mọi dòng của người đó | số tổng theo ngày |
| intake | lô và mục đã gửi | |
| billing | gói, lượt đã dùng, lượt được tặng | đơn, giao dịch, mã băm Google |
| ai-service | kết quả tạm | dòng chi phí, thay mã người dùng bằng mã chung |

Bảng này là điểm bắt đầu. Agent phải đọc migration của mọi schema và lập danh sách đầy đủ, gồm cả cột chỉ người khác như `granted_by`, `handled_by`, `resolved_by`, `chosen_by`, và payload trong `platform.event_publication` và JobRunr. Cache Redis của người đó cũng phải xoá.

### Không để sót

Một test đọc `information_schema` sau khi chạy đủ migration, tìm mọi cột trỏ tới người dùng, rồi so với danh sách khai báo: mỗi cột phải ghi rõ xoá, bỏ mã hay giữ kèm lý do. Thêm bảng mới mà quên khai báo thì test đỏ. Tương tự cho mọi tiền tố file trong kho lưu trữ.

### Bản sao lưu

Bản sao lưu giữ lâu nhất khoảng 3 tháng, và danh sách người đã xoá nằm trong chính database đó. Vì vậy mỗi lần xoá còn ghi một file nhỏ vào MinIO, `erasures/<mã người dùng>`, chỉ có mã và ngày, giữ 100 ngày. Sau khi khôi phục database, một lệnh của backend đọc các file này và tạo lại lệnh xoá cho những mã còn tồn tại.

Viết quy trình vào `docs/operations/delete-account.md`: nhận thư, kiểm đúng email đã đăng ký, hạn trả lời, các bước trên portal, việc phải làm sau khi khôi phục.

### Trang quyền riêng tư

Phần "Xoá tài khoản và dữ liệu" đang nói đúng cách làm. Chỉ thêm: tài khoản bị khoá ngay, xoá bắt đầu sau 24 giờ, và những gì được giữ lại. Đổi ngày cập nhật, đủ vi và en.

## Kiểm thử

- Hai người có dữ liệu ở mọi module, xoá một người: người kia còn nguyên từng dòng.
- Quét mọi schema và kho file: không còn mã người bị xoá, trừ những cột đã khai báo giữ.
- Lỗi ở từng bước rồi chạy lại: kết quả giống chạy một lần.
- Huỷ trong 24 giờ: mở khoá, không mất gì. Sau 24 giờ: không huỷ được nữa.
- Người khác xem lại bài làm của đề đã bị xoá: thấy điểm, không lỗi 500.
- Xoá chính mình, xoá admin, gõ sai email, thiếu quyền: từ chối.
- Đăng ký lại bằng cùng email: là tài khoản mới, trống. Cùng tài khoản Google thì không nhận lại lượt AI miễn phí.
- Chạy lại sau khi khôi phục: tạo đúng lệnh cho người còn tồn tại.
- Đang nói trong phòng nói, đang gọi nhóm hay đang có đơn chờ thanh toán lúc bị khoá: đóng sạch, đơn đã trả tiền không mất.

## Tranh chấp với việc khác

BAND-117 thêm bảng `practice.section_marks`. Ai merge sau thì khai báo bảng đó vào danh sách xoá. Migration ở schema `identity`, không trùng số với BAND-109, 117 và 118.

## Việc của owner sau khi release

Tạo một tài khoản thử có vài bài làm và một bộ thẻ, xoá nó, xem đủ các phần báo xong.
