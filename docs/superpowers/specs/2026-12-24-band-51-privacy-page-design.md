# BAND-51: Trang chính sách riêng tư

Trạng thái: **owner đã trả lời các câu cần chốt**. Ngày 24/12/2026.

## Mục đích

Người dùng thật biết BandUp làm gì với dữ liệu của họ, và Google, Facebook có một URL cho màn hình xin quyền đăng nhập. Trang phải có trước khi bài của người học được gửi tới AI (BAND-24).

**Ngoài phạm vi:** điều khoản sử dụng, banner cookie, ô đánh dấu đồng ý lúc đăng ký, nút xoá tài khoản, xuất dữ liệu, chính sách mua gói (BAND-63).

## Cách làm đã chọn

Owner chọn ngày 24/12: **trang chỉ nói về thứ đang chạy.** Đoạn về AI và thanh toán nằm ở [phụ lục](#phụ-lục-đoạn-chờ), thêm vào trong đúng bản phát hành bật tính năng đó. Cách còn lại (ghi trước dạng "khi bạn dùng AI…") bị loại vì nói về thứ chưa có.

Chữ để ở đâu:

| Cách | Được | Mất |
|---|---|---|
| **`messages/vi.json`, `en.json` (chọn)** | Đúng quy ước "mọi chữ nằm ở messages", đổi ngôn ngữ như mọi trang | File JSON dài thêm |
| Một file Markdown cho mỗi ngôn ngữ | Sửa văn bản dễ hơn | Thêm cách tải chữ thứ hai |

## Trang

- `/privacy`, nhóm route `(public)`, đọc được khi chưa đăng nhập, công cụ tìm kiếm được đọc. Component ở `features/legal/`.
- Có nút đổi ngôn ngữ, title và description riêng. Tiếng Việt mặc định. Bản tiếng Anh dịch sát bản tiếng Việt dưới đây.
- Mục xoá dữ liệu có neo cố định `/privacy#delete-data`, dùng cho ô "Data deletion instructions URL" của Meta.
- Link ở chân trang chủ, và ở khung đăng nhập/đăng ký (`AuthShell`). Đặt ở khung vì đăng nhập Google ở màn đăng nhập cũng tạo tài khoản mới.
- Test: thêm `/privacy` vào smoke test (200 khi chưa đăng nhập).

## Nội dung nháp

Chỗ trong `[NGOẶC VUÔNG]` điền lúc phát hành.

---

### Chính sách riêng tư

Cập nhật lần cuối: [ngày phát hành]

**Tóm tắt:** BandUp chỉ lưu những gì cần để bạn đăng nhập và học. Không quảng cáo, không bán dữ liệu, không cookie theo dõi. Muốn xem hay xoá dữ liệu, bạn gửi email cho chúng tôi.

#### Ai chịu trách nhiệm

BandUp (bandup.dorriss.com) do Đặng Phương Nam vận hành. Liên hệ: namdangcoder@gmail.com.

#### Chúng tôi lưu gì, để làm gì

| Dữ liệu | Để làm gì |
|---|---|
| Tên, email, mật khẩu (chỉ lưu dạng đã băm, không đọc ngược được) | Tạo tài khoản, đăng nhập, gửi thư xác minh và cảnh báo bảo mật |
| Nếu đăng nhập bằng Google, Facebook hoặc GitHub: tên, email, mã số tài khoản bên đó. Không lưu mật khẩu, khoá truy cập hay ảnh đại diện của bên đó | Nhận ra bạn ở lần đăng nhập sau |
| Khoá xác thực hai bước và mã dự phòng (đã mã hoá), nếu bạn bật | Bảo vệ tài khoản |
| Kỳ thi, trình độ mục tiêu, ngày thi, ngôn ngữ, múi giờ | Hiển thị đúng lộ trình và ngôn ngữ |
| Đề bạn soạn, file âm thanh và ảnh bạn tải lên | Duyệt và đăng đề |
| Bài làm: câu trả lời, điểm, thời gian làm | Cho bạn xem kết quả và tiến bộ |
| Bộ thẻ từ vựng và lịch sử ôn: câu bạn gõ, đúng hay sai, thời gian | Lên lịch ôn lại |
| Loại trình duyệt và thiết bị của mỗi phiên đăng nhập | Cho bạn thấy và đăng xuất các thiết bị |
| Nhật ký bảo mật: việc đã làm (đăng nhập, đổi mật khẩu…), kết quả, địa chỉ IP, trình duyệt. Lần thử không gắn được với tài khoản nào thì lưu email dạng đã băm | Phát hiện đăng nhập lạ, chống dò mật khẩu |

Địa chỉ IP còn được giữ tạm trong bộ nhớ máy chủ để giới hạn số lần gọi.

#### Cookie

Chỉ có cookie cần để trang chạy. Không có cookie quảng cáo hay theo dõi.

| Việc | Giữ bao lâu |
|---|---|
| Giữ bạn đăng nhập | 30 ngày |
| Nhận ra trình duyệt bạn đã dùng, để báo khi có đăng nhập từ trình duyệt lạ | 1 năm |
| Các bước đăng ký, xác minh email, đăng nhập hai bước, đăng nhập qua bên thứ ba | Từ vài phút đến 1 ngày |
| Chống yêu cầu giả mạo từ trang khác | Đến khi đóng trình duyệt |
| Nhớ ngôn ngữ | 1 năm |
| Nhớ thanh bên mở hay đóng | 7 ngày |

Trình duyệt của bạn cũng tự nhớ vài tuỳ chọn hiển thị. Khi làm bài, câu trả lời chưa gửi được lên máy chủ nằm tạm trong trình duyệt, gửi xong thì xoá.

#### Ai xem được

- Đề bạn gửi duyệt: người duyệt xem được đề và tên bạn.
- Đề đã đăng: người đã đăng nhập làm được, không hiện tên bạn cho người làm.
- Quản trị viên xem được tên, vai trò, trạng thái và ngày tạo tài khoản. Họ có thể khoá tài khoản, đăng xuất mọi thiết bị hoặc đặt lại xác thực hai bước; mỗi lần đều ghi lý do và gửi email cho bạn.
- Người vận hành máy chủ truy cập được cơ sở dữ liệu để chạy dịch vụ và sửa lỗi.

#### Gửi cho bên nào

| Bên | Nhận gì |
|---|---|
| Cloudflare | Mọi lượt truy cập đi qua Cloudflare, nên họ xử lý được địa chỉ IP và nội dung trao đổi. Bản sao lưu đã mã hoá cũng lưu ở Cloudflare |
| Resend | Địa chỉ email của bạn và nội dung thư chúng tôi gửi |
| VPSSIEUTOC (vpssieutoc.vn) | Cho thuê máy chủ đặt tại Việt Nam, nơi BandUp lưu dữ liệu |
| Google, Facebook, GitHub | Chỉ khi bạn chọn đăng nhập bằng họ |

Máy chủ của BandUp đặt tại Việt Nam. Cloudflare, Resend, Google, Facebook và GitHub có máy chủ ngoài Việt Nam. Chúng tôi không bán và không chia sẻ dữ liệu cho quảng cáo.

#### Giữ bao lâu

- Tài khoản và những gì bạn tạo: đến khi bạn xoá hoặc yêu cầu xoá. Đề nháp bạn tự xoá được.
- Nhật ký bảo mật: 90 ngày.
- Một lần đăng nhập có hiệu lực 30 ngày và được gia hạn khi bạn dùng tiếp.
- Sao lưu cơ sở dữ liệu: mỗi ngày một lần lúc 2 giờ sáng (giờ Việt Nam), mã hoá, giữ 7 bản theo ngày, 4 bản theo tuần, 3 bản theo tháng. Dữ liệu đã xoá vẫn nằm trong bản sao lưu tới khi bản đó hết hạn, lâu nhất khoảng 3 tháng.
- File âm thanh và ảnh chưa được sao lưu. Bạn nên giữ bản gốc.

#### Quyền của bạn

Bạn có quyền được biết, đồng ý hoặc rút lại đồng ý, xem, sửa, yêu cầu cung cấp, xoá, hạn chế, phản đối việc xử lý dữ liệu của mình, và khiếu nại theo pháp luật Việt Nam.

Ngay trong phần tài khoản, bạn tự đổi được tên, email, mật khẩu, gỡ cách đăng nhập và đăng xuất thiết bị. Việc khác, gửi email cho namdangcoder@gmail.com.

#### Xoá tài khoản và dữ liệu (neo `delete-data`)

Hiện chưa có nút xoá tài khoản. Cách làm:

1. Từ đúng email đã đăng ký, gửi thư tới namdangcoder@gmail.com, tiêu đề "Xoá dữ liệu BandUp".
2. Chúng tôi trả lời trong 2 ngày làm việc.
3. Dữ liệu được xoá trong 20 ngày. Bản sao lưu còn giữ lâu nhất khoảng 3 tháng rồi tự mất.

Đề bạn đã đăng công khai cũng được xoá cùng lúc.

#### Người dưới 16 tuổi

Nếu bạn dưới 16 tuổi, hãy hỏi cha mẹ hoặc người giám hộ trước khi tạo tài khoản. Cha mẹ hoặc người giám hộ có thể thay bạn yêu cầu xem hoặc xoá dữ liệu.

#### Khi chính sách thay đổi

Trang này ghi ngày cập nhật. Thay đổi lớn, ví dụ gửi dữ liệu cho một bên mới, chúng tôi cập nhật trang trước khi áp dụng.

---

## Nguồn của từng điều

| Điều trên trang | Nguồn |
|---|---|
| Băm mật khẩu, xác minh email | `auth/src/auth.ts` (Better Auth), `auth/src/login/password.ts` |
| Không lưu khoá truy cập, ảnh của bên thứ ba | `auth/src/login/session.ts` (hai câu `insert` vào `user`, `account`), `auth/src/http/gateway.ts` (yêu cầu đăng nhập mạng xã hội bị viết lại) |
| Hai bước được mã hoá | `auth/src/security/factor.ts` |
| Hồ sơ học, bài làm, bộ thẻ, lịch sử ôn | migration V1 của `identity`, `practice`, `vocabulary` |
| Phiên chỉ có trình duyệt, không có IP | `auth/src/login/session.ts` |
| Nhật ký, email băm, xoá sau 90 ngày | `auth/src/audit.ts`, `AUTH_AUDIT_RETENTION_DAYS` |
| IP trong bộ nhớ | `backend/.../infrastructure/ratelimit/RateLimiter.java`, giới hạn của Better Auth |
| Cookie | `auth/src/auth.ts`, `auth/src/http/gateway.ts`, `auth/src/login/session.ts`, `frontend/src/i18n/locale.ts`, `components/ui/sidebar.tsx`, `lib/api/client.ts`, `features/practice/utils/pending-answers.ts` |
| Ai xem được | `TestDraftServiceImpl`, `TestSummaryResponse`, `TestOverviewResponse`, `UserResponse`, `SecurityConfiguration`, `AdminSecurityController`, `auth/src/admin/internal.ts` |
| Cloudflare, Resend, ba nhà đăng nhập | header trả về của bandup.dorriss.com, `auth/src/email/mailer.ts`, `/api/auth/providers` |
| Sao lưu hằng ngày lúc 2 giờ | Owner xác nhận 24/12, khớp comment ngày 22/12 của BAND-32 |
| Giữ 7/4/3, không có file | Comment ngày 22/12 của BAND-32. **Chưa đối chiếu với cấu hình Databasus** |
| Người vận hành, liên hệ, nơi đặt máy chủ, nhà cung cấp | Owner cung cấp 24/12 |
| Quyền của người dùng | Luật 91/2025/QH15, Điều 4 |
| 2 ngày làm việc, 20 ngày | Nghị định 356/2025/NĐ-CP, Điều 5 |
| Dưới 16 tuổi | Luật Trẻ em 102/2016/QH13, Điều 1. Luật 91, Điều 24: người đại diện thực hiện quyền thay trẻ em |
| Cách yêu cầu xoá ghi ngay trên trang | Điều khoản của Meta về xoá dữ liệu người dùng |

Luật 91 và Nghị định 356 có hiệu lực từ 01/01/2026, Nghị định 356 thay Nghị định 13/2023. Tôi đọc **bản dịch tiếng Anh không chính thức**, chưa đọc bản tiếng Việt.

## Owner đã chốt (24/12)

1. Người chịu trách nhiệm: Đặng Phương Nam, namdangcoder@gmail.com.
2. Máy chủ ở Việt Nam, thuê của VPSSIEUTOC.
3. Ghi mốc 2 ngày làm việc và 20 ngày theo luật, dù công cụ và quy trình xoá chưa có. Đây là ngoại lệ của nguyên tắc "không hứa trước", chỉ cho phần pháp luật bắt buộc. Quy trình xoá làm ở task riêng (BAND-79); trước khi có, owner xoá tay.
4. Xoá tài khoản thì đề đã công khai cũng xoá.
5. Sao lưu mỗi ngày một lần lúc 2 giờ sáng.

## Câu hỏi còn mở

Các câu cần người có chuyên môn pháp luật xem và các việc vận hành thấy ra ngoài task này ghi ở task BAND-51 trên Kaneo, không ghi trong repo công khai.

## Phụ lục: đoạn chờ

Chưa đưa lên trang.

**Khi bật AI thật (BAND-24, BAND-75):**

> Khi bạn dùng tính năng có AI, phần chữ được gửi tới Groq, Cloudflare hoặc Microsoft Azure để tạo câu trả lời. Bản ghi âm chỉ gửi tới Microsoft Azure. Chúng tôi giữ kết quả AI trả về 7 ngày.

Thêm Groq và Azure vào bảng "Gửi cho bên nào". Kiểm lại Zero Data Retention của Groq lúc đó.

**Khi người học bắt đầu dùng lượt AI miễn phí (BAND-24):** mã băm tài khoản Google, để mỗi người chỉ nhận lượt miễn phí một lần; nói rõ mã này có được giữ sau khi xoá tài khoản không. API nhận lượt (`POST /api/v1/billing/free-ai`) đã có trên `main` và lên production ở bản phát hành kế tiếp, nhưng chưa màn hình nào gọi.

**Khi mở bán gói (BAND-62):** thanh toán qua payOS.

## Nguồn

Đọc ngày 24/12/2026:

- [Luật 91/2025/QH15, bản tiếng Anh](https://static3.luatvietnam.vn/uploaded/vietlawfile/2025/7/91_2025_qh15_incom_110725173542.pdf)
- [Nghị định 356/2025/NĐ-CP, bản tiếng Anh](https://english.luatvietnam.vn/decree-no-356-2025-nd-cp-dated-december-31-2025-of-the-government-detailing-a-number-of-articles-and-measures-for-the-implementation-of-the-law-on-p-422896-doc1.html)
- [Luật Trẻ em 102/2016/QH13](https://english.luatvietnam.vn/law-no-102-2016-qh13-dated-april-05-2016-of-the-national-assembly-on-children-104818-doc1.html), chưa kiểm bản hợp nhất 2025
- [Google: yêu cầu xác minh OAuth](https://support.google.com/cloud/answer/13464321), đọc qua kết quả tìm kiếm
- [Meta: xoá dữ liệu người dùng](https://developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback), đọc qua kết quả tìm kiếm
