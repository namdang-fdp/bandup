# BAND-92: Trang công khai

**Chờ owner duyệt · 25/12/2026** · Kaneo BAND-92 · [Kế hoạch](../plans/2026-12-25-band-92-public-page.md)

Owner cho code luôn, không dừng chờ duyệt spec. Các câu Q1 đến Q6 dưới đây là lựa chọn của agent, đã code theo, **chưa được duyệt**.

## Mục đích

Người học cho người học khác thấy mình là ai: ảnh, bìa, vài dòng giới thiệu. Bạn bè (BAND-94) và Giải đấu (BAND-96) dùng lại phần này.

Đã chốt trong [phần giao việc](../plans/2026-12-25-learner-personalisation.md#band-92): một công tắc, mặc định tắt; tắt thì 404 như tên không tồn tại; không bao giờ hiện điểm, bài làm, mục tiêu, ngày thi, email.

## Cần owner quyết

| # | Câu hỏi | Đang làm | Phương án khác |
|---|---|---|---|
| Q1 | Đường dẫn lấy từ đâu? | **Tự chọn**, ô nhập gợi ý sẵn từ tên. 3 đến 30 ký tự `a-z`, `0-9`, gạch nối ở giữa. Gõ chữ hoa thì tự thành chữ thường | Sinh sẵn mã ngẫu nhiên: khó nhớ, khó gửi cho bạn |
| Q2 | Đổi được mấy lần? | Lần sửa đầu tiên đổi ngay được, để chữa gõ nhầm. Sau đó **30 ngày một lần** | Không giới hạn, hoặc không cho đổi |
| Q3 | Đường dẫn cũ? | **Không dẫn sang tên mới**, và người khác lấy được | Giữ tên cũ mãi cho chủ cũ: chống giả mạo tốt hơn, cần thêm một bảng |
| Q4 | Chưa đăng nhập có xem được không? | **Không.** Về trang đăng nhập, kèm `noindex` | Công khai trên Internet |
| Q5 | Tiểu sử? | **160 ký tự**, một đoạn chữ thường. Link và HTML hiện ra dạng chữ | Dài hơn, cho link |
| Q6 | Nội dung xấu? | Người xem bấm **Báo trang này**, mở email gửi BandUp. **Admin gỡ** ngay trên trang đó | Hàng đợi báo cáo trong app |

**Tên cấm:** chứa `bandup`, hoặc có một phần là `admin`, `mod`, `support`, `official`, `quantri` và các từ tương tự. `admin-nam` bị cấm, `badminton` thì không. Vài tên như `me`, `settings` chỉ cấm khi đứng một mình.

## Màn hình

```text
/u/minh-hoc-vien                     /account/settings, thẻ thứ hai
┌────────────────────────────────┐   ┌ Trang công khai ───────────────────┐
│  ảnh bìa, hoặc tranh chung     │   │ Cho người học khác thấy mình  (○ ) │
│   ╭────╮                       │   │ Họ thấy tên, ảnh, bìa, giới thiệu, │
└───│ảnh │───────────────────────┘   │ tháng tham gia. Không thấy điểm…   │
    ╰────╯  Minh Học Viên            │ Dưới 16 tuổi? Hỏi cha mẹ hoặc      │
            Tham gia tháng 12, 2026  │ người giám hộ trước khi bật nhé.   │
    Mình học VSTEP buổi tối…         │ Đường dẫn  [minh-hoc-vien       ]  │
                                     │ Giới thiệu [                    ]  │
    [Báo trang này]  [Gỡ nội dung]   │ [Lưu]        Xem trang của mình →  │
          mọi người     chỉ admin    └────────────────────────────────────┘
```

- Công tắc có hiệu lực ngay khi gạt, không chờ nút Lưu. Tắt mà quên lưu là lộ thông tin. Chưa có đường dẫn thì công tắc khoá và có dòng chỉ dẫn.
- `/account` thêm nút đổi bìa và dòng giới thiệu. Bìa cắt giữa ở trình duyệt thành 1536×512, gửi JPEG.
- Trang công khai không có bìa thì dùng **một tranh chung**. Tranh ở `/account` đổi theo bậc mục tiêu, dùng lại là lộ mục tiêu.
- Chủ trang mở đường dẫn của mình khi đang tắt cũng thấy 404.

## Backend

| Route | Việc |
|---|---|
| `GET /learners/{handle}` | Trang công khai. Ẩn, bị khoá, đã xoá, không tồn tại, tên sai dạng: cùng một 404 |
| `PUT /profile/public-page` | Lưu đường dẫn và tiểu sử |
| `PUT /profile/visibility` | Bật hoặc tắt |
| `POST /profile/cover/uploads`, `PUT`, `DELETE /profile/cover` | Như ảnh đại diện |
| `DELETE /admin/users/{id}/public-page` | Cần `user:manage`. Tắt trang, xoá ảnh, bìa, tiểu sử, đường dẫn, đưa tên về "Người học" |

- Migration `identity` V5: năm cột trên `app_user`. Đường dẫn duy nhất nhờ ràng buộc của database, nên hai người giành cùng lúc chỉ một người được.
- Trang công khai có khuôn trả về riêng, không dùng chung với hồ sơ. Test khoá đúng danh sách trường.
- `PUT /profile` không nhận các trường mới, để form cũ không xoá tiểu sử hay bật công tắc.
- `IdentityApi.learnerCards(ids)`: id, tên, ảnh, đường dẫn, có công khai không. Người đang ẩn hoặc bị khoá thì ảnh và đường dẫn trống.

## Điều cần biết

- **Dò được tên của tài khoản đang ẩn.** Thử lấy một tên mà bị từ chối, trong khi `/u/{tên}` là 404, thì biết có người đang giữ tên đó. Không biết là ai. Đây là cái giá của việc cho tự chọn đường dẫn (Q1). Mỗi người chỉ thử được 10 lần mỗi phút, 30 lần mỗi ngày.
- Tài khoản đã xoá vẫn giữ đường dẫn. BAND-79 phải trả lại tên và xoá file ảnh bìa.
- Link ảnh đã ký vẫn mở được tối đa **5 phút** sau khi tắt. Admin gỡ thì file bị xoá, link hỏng ngay.
- `id` trong phản hồi là UUID v7, giải ra được thời điểm tạo tài khoản. BAND-94 cần id này để mời.
- Mã HTTP của trang web `/u/...` là 200 trong mọi trường hợp, chỉ API trả 404. Next gửi khung trang trước khi có dữ liệu.
- Admin gỡ xong, người đó bật lại được. Tái phạm thì khoá tài khoản.

## Không làm

Chuỗi ngày, huy hiệu, XP, tìm người, hàng đợi báo cáo, khung chỉnh vùng cắt, email báo cho người bị gỡ.
