# BAND-78: Trang cá nhân

**Owner đã duyệt, Q1 và Q2 theo đề xuất · 25/12/2026** · Kaneo BAND-78 · [Kế hoạch](../plans/2026-12-25-band-78-personal-page.md)

> **Mở lại phạm vi · 25/12/2026.** Bản này mô tả đúng phần đã làm. Sau đó owner mở thêm trang công khai, ảnh bìa, tiểu sử, bạn bè, huy hiệu, chuỗi ngày và bảng xếp hạng, nên Q1, Q2 và mục "Không làm" không còn là giới hạn cho các đợt sau. Xem [kế hoạch tổng](2026-12-25-learner-personalisation-roadmap.md).

## Mục đích

`/account` hiện là một form cài đặt. Owner muốn nó thành trang cá nhân kiểu Facebook: mở ra thấy mình là ai, đang nhắm gì, đã học được đến đâu. Người học cũng chưa đổi được ảnh đại diện.

## Owner đã chốt

| # | Câu hỏi | Đã chốt | Phương án không chọn |
|---|---|---|---|
| Q1 | Ai xem được trang? | **Chỉ chủ tài khoản.** Trang có mục tiêu, ngày thi và kết quả học | Công khai như Duolingo: cần đường dẫn riêng cho từng người, chọn ẩn hiện, API công khai và viết lại chính sách riêng tư. Nên là ticket riêng |
| Q2 | Ảnh bìa và tiểu sử tự nhập? | **Chưa làm.** Bìa dùng tranh có sẵn của BandUp. Khi chỉ mình bạn xem thì hai thứ này không có người đọc | Có: thêm hai cột (migration V5) và một luồng tải ảnh nữa |

## Tham khảo

- Duolingo web, xem qua ảnh chụp [cuối 2025](https://www.uxsnaps.com/user-profile) và [2022](https://mobbin.com/explore/screens/7874e062-cc9b-4fba-928a-4531c715904c): bìa màu, ảnh đại diện lớn, tên, ngày tham gia, ô thống kê 2×2, thành tích. Trang không chứa form cài đặt.
- [Airbnb](https://www.airbnb.com/help/article/3386): trang hồ sơ và phần cài đặt tài khoản tách riêng.
- [Notion](https://www.notion.com/help/account-settings): thông tin cá nhân và bảo mật nằm chung trong Cài đặt.

## Màn hình

```text
/account
┌──────────────────────────────────────────────┐
│  tranh hẻm bậc thang của BandUp              │
│   ╭────╮                                     │
└───│ảnh │─────────────────────────────────────┘
    ╰──✎─╯  Minh Học Viên            [Cài đặt]
            Tham gia tháng 12, 2026
┌ Mục tiêu ─────────┐ ┌ Kết quả ──────────────┐
│ VSTEP C1          │ │ 12 bài đã nộp         │
│ còn 79 ngày       │ │ 84 từ đã thuộc        │
│ [Đổi mục tiêu]    │ │ 5 bộ thẻ              │
└───────────────────┘ └───────────────────────┘
┌ Bài làm gần đây ──────────────── Xem tất cả ┐
│ 5 bài mới nhất, tên đề, điểm hoặc trạng thái │
└──────────────────────────────────────────────┘
```

- Điện thoại: một cột, cùng thứ tự.
- Chưa có bài hoặc bộ thẻ nào: hiện lời mời làm bài đầu tiên, không hiện một dãy số 0.
- Một phần tải lỗi thì chỉ phần đó báo lỗi và cho thử lại.
- Không để chỗ trống cho chuỗi ngày học và huy hiệu. Chuỗi ngày chờ BAND-27, huy hiệu chưa có task.

**`/account/settings` (mới)** có hai tab: Chung (tên, ngôn ngữ giải thích, múi giờ) và Bảo mật. Tab Bảo mật vẫn ở `/account/security`, vì email đã gửi dẫn tới đó. `/account/goal` giữ nguyên, auth service đang chuyển người mới tới đó. Không sửa auth.

**Menu ở avatar:** Trang cá nhân, Cài đặt, một dòng đổi sang ngôn ngữ kia, Đăng xuất. Bảo mật rời menu khi trang Cài đặt có mặt.

## Ảnh đại diện

- Nhận JPG, PNG, WebP. Trình duyệt cắt giữa thành hình vuông 512 px và gửi JPEG, nên vị trí chụp trong ảnh gốc không được gửi đi. Chưa có khung chỉnh vùng cắt.
- Có nút xoá để về lại khuôn mặt vẽ sẵn (Peek).
- Ảnh hiện ở trang cá nhân và thanh bên. Trang quản trị và duyệt đề vẫn dùng Peek, vì đưa ảnh cho người khác xem cần đổi `IdentityApi`.
- Đường dẫn ảnh sống tối đa một giờ. Khi ảnh không tải được thì hiện Peek và tải lại hồ sơ một lần.

## Backend

**identity**

| Route | Việc |
|---|---|
| `POST /api/v1/profile/avatar/uploads` | Cấp form tải lên: chỉ JPEG, tối đa 1 MB, có giới hạn số lần |
| `PUT /api/v1/profile/avatar` | Nhận khoá tạm, chép sang khoá bền, lưu, trả hồ sơ mới |
| `DELETE /api/v1/profile/avatar` | Xoá ảnh, trả hồ sơ mới |

- `ProfileResponse` thêm `avatarUrl` (có thể null) và `joinedAt`.
- Cột `avatar_key` và `created_at` đã có sẵn, nên **không cần migration**.
- Theo cách `TestDraftServiceImpl` đang làm: `promote` ngoài transaction, lưu lỗi thì xoá bản vừa chép, ảnh cũ chỉ xoá sau khi commit.
- Không ghi khoá tạm, đường dẫn đã ký hay trường của form vào log.

**practice:** `GET /attempts` nhận nhiều `status` trong một lần gọi. Một bài đã nộp có thể đang ở `SUBMITTED`, `GRADING` hoặc `GRADED`. Gọi với một `status` vẫn chạy như cũ.

**vocabulary:** không đổi. Mỗi người tối đa 100 bộ và `/decks` trả được 100 bộ một trang, nên cộng `knownCount` ở trình duyệt là đủ và đúng. BAND-65 có thể đổi nghĩa "đã thuộc", con số sẽ theo API.

Không có API gộp cho trang cá nhân. Trang gọi từng module, đúng [luật số 7, mục 3 của kiến trúc module](../../architecture/modules.md).

## Frontend

- Trang ở `src/app/` ghép phần của identity, practice và vocabulary. Feature không import ruột của nhau.
- `use-upload.ts` đang thuộc content. Chuyển phần gửi file ra chỗ dùng chung, nhận hàm xin form làm tham số.
- Lưu tên hay đổi mục tiêu không được ghi đè lẫn nhau, như hiện tại.

## Riêng tư

Thêm ảnh đại diện vào trang chính sách, cả vi và en, trong cùng PR. Câu "không lưu ảnh của Google, Facebook, GitHub" vẫn đúng. Xoá tài khoản đang làm bằng tay qua email, nên người xử lý phải xoá cả file ảnh, vì xoá dòng trong database không xoá file.

## Các cách đã cân nhắc

1. **Trang riêng của chủ tài khoản (đề xuất).** Dùng gần hết dữ liệu có sẵn, thêm ba route.
2. **Trang công khai.** Giống Facebook và Duolingo hơn, nhưng kéo theo quyền xem và chính sách mới.
3. **Chỉ sửa giao diện.** Nhanh nhất, nhưng vẫn không đổi được ảnh đại diện.

## Chia PR

1. Bốn thay đổi owner đã duyệt, cộng menu gọn. Đã code.
2. Trang cá nhân và Cài đặt, kèm `joinedAt` và lọc nhiều `status`.
3. Ảnh đại diện từ backend tới giao diện, kèm chính sách riêng tư.

## Nghiệm thu

- Không gắn được khoá tải lên của người khác. Sai loại hoặc quá 1 MB bị từ chối.
- Thay hoặc xoá ảnh không để lại file cũ. Lưu lỗi không mất ảnh đang dùng.
- Số liệu khớp với `/attempts` và `/decks`. Chỉ đọc được dữ liệu của mình.
- `/account/security` và `/account/goal` vẫn mở được.
- Kiểm trên trình duyệt thật: vi và en, bàn phím, 390 px, tài khoản mới và tài khoản đã có dữ liệu.
- `mvnw verify`, `openapi.json`, Bruno, test frontend, build và smoke đều qua.

## Không làm

Bạn bè, bài đăng, theo dõi, bảng xếp hạng, ảnh bìa tự tải, tiểu sử, huy hiệu, chuỗi ngày học, khung chỉnh vùng cắt.
