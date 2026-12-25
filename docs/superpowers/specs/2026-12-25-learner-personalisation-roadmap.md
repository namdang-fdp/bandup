# Cá nhân hoá người học: kế hoạch tổng

**Owner đã duyệt · 25/12/2026** · Lane BAND-78 · Trạng thái từng task nằm ở Kaneo

Owner mở toàn bộ phạm vi ngày 25/12/2026, gồm những thứ trước đây để sau: giải đấu, XP, bạn bè, trang công khai, ảnh bìa, tiểu sử, huy hiệu, bài đầu vào.

Đây là bản đồ chung: làm gì, thứ tự nào, ai được sửa phần nào. Mỗi worktree con tự viết spec và plan riêng trước khi code.

## Owner đã chốt (25/12/2026)

| # | Câu hỏi | Đã chốt |
|---|---|---|
| Q1 | Gom code thế nào? | **Mỗi đợt một PR.** Worktree con tách từ nhánh lane này, xong thì gộp về đây. Là ngoại lệ của luật một task một PR, giống BAND-85 |
| Q2 | Chia chỗ với BAND-85? | **Tổng cộng tối đa 5 agent.** BAND-85 chạy đủ 5 worktree thì lane này chỉ làm đợt 0, rồi mở đợt 1 khi có chỗ trống |
| Q3 | Người khác thấy gì về mình? | **Một công tắc "Cho người học khác thấy mình", mặc định tắt.** Bật thì mới có trang công khai, kết bạn và vào giải đấu. Không bao giờ hiện điểm thi, bài làm, mục tiêu, ngày thi, email |
| Q4 | Thu và giữ dữ liệu học thế nào? | **Thu tối đa, giữ bản thô tới khi xoá tài khoản**, để sau này đưa qua một pipeline dữ liệu. Chi tiết ở [ADR-008](../../adr/008-events.md) |

Module `community` được mở cho phần bạn bè tại [ADR-013](../../adr/013-community-friends.md). Blog và bình luận (BAND-29) vẫn để nguyên.

## Sau cùng web có gì

| Người học muốn | Trước | Sau |
|---|---|---|
| Biết hôm nay học gì | Vào thẳng trang cá nhân, tự chọn | Trang chủ xếp sẵn việc hôm nay |
| Giữ thói quen | Không có | Mục tiêu ngày, chuỗi ngày học, email nhắc |
| Không quên từ | Tự nhớ mở lại bộ thẻ | Từ sắp quên tự quay lại |
| Biết mình yếu ở đâu | Điểm từng bài | Phần yếu, "chắc mà sai", đã sẵn sàng thi chưa |
| Biết bắt đầu từ đâu | Tự khai mục tiêu | Bài đầu vào hoặc nhập điểm cũ |
| Có động lực | Không có | XP, huy hiệu, kỷ lục, giải đấu tuần |
| Học cùng người khác | Không có | Trang công khai, bạn bè |

## Các đợt

```mermaid
flowchart TD
    P0[Đợt 0: phần chung] --> H[Thói quen]
    P0 --> T[Tiến độ]
    P0 --> R[Lịch ôn từ]
    P0 --> F[Trang công khai]
    H --> X[XP, huy hiệu]
    F --> B[Bạn bè]
    T --> D[Bài đầu vào]
    R --> I[Từ còn thiếu]
    X --> L[Giải đấu]
    B --> L
    L --> Z[Trang chủ đầy đủ]
```

Trang chủ chỉ thật sự cần Thói quen, Tiến độ và Lịch ôn từ. Xếp nó cuối để không phải sửa lại khi có XP và giải đấu. Muốn có sớm thì làm ngay sau đợt 1.

### Đợt 0: phần chung, làm một mình trên lane

| Việc | Chi tiết |
|---|---|
| Sự kiện ôn từ | `WordsReviewedEvent` trong `vocabulary/event`: id sự kiện, người học, và từng câu trả lời **vừa được tính** (id, đúng hay sai, thời gian làm, giờ trả lời). Không có chữ đã gõ |
| Sự kiện nghe chép, nói theo | `SentencePracticedEvent`: mỗi lần thử một sự kiện. Ở đây chỉ chốt hình dạng. **BAND-85 phát sự kiện này**, vì task đó thay toàn bộ API nghe chép cũ. Không gắn vào code sắp bị xoá |
| `PracticeApi` | Hiện đang trống. Thêm một lệnh đọc bài làm: chủ bài, giờ bắt đầu và nộp, từng câu, điểm từng kỹ năng. Sự kiện chấm Viết xong kèm id bài làm |
| `IdentityApi` | Thêm múi giờ. Thẻ người học (tên, ảnh, đường dẫn, có công khai không) do worktree Trang công khai thêm, vì cần cột mới |
| Luật module | ADR mới cho `community` ở tầng quan sát, sửa `modules.md` và test ArchUnit trong cùng commit. Ghi Q4 vào ADR-008 |

Bộ nghe sự kiện phải chịu được việc nhận trùng: cùng một id thì chỉ tính một lần. Test sự kiện bằng `CommittedEvents`, vì sự kiện phát ngoài transaction sẽ không tới được module khác.

### Đợt 1: bốn worktree song song

| Worktree | Kaneo | Người học có gì | Module |
|---|---|---|---|
| Thói quen | 27, mở rộng | Mục tiêu 10/20/40 phút mỗi ngày, chuỗi ngày học, ngày nghỉ được bù, email nhắc đúng giờ mình chọn | `engagement`, `auth` |
| Tiến độ | 26, mở rộng | Trang Tiến độ theo từng kỹ năng, phần yếu và bài nên luyện, "chắc mà sai", đã sẵn sàng thi chưa | `analytics`, màn làm bài |
| Lịch ôn từ | 65 | Hôm nay ôn từ nào, từ sắp quên quay lại đúng lúc | `vocabulary` |
| Trang công khai | 92 | Ảnh bìa và tiểu sử tự nhập, công tắc ở Q3, trang `/u/{tên}` | `identity` |

- **Email nhắc:** chỉ auth có địa chỉ email và đường gửi. Backend quyết định nhắc ai, lúc nào; auth gửi qua một route nội bộ. Người học tự bật, và mỗi email có link tắt.
- **Tiến độ thu dữ liệu thao tác** theo ADR-008, cả phần nghe, viết và ngữ cảnh. Trang `/privacy` đổi trước khi bật.
- **"Sẵn sàng"** chỉ hiện khi đủ bài để kết luận. Chưa đủ thì nói còn thiếu gì, không đoán.
- Giao việc chi tiết: [kế hoạch đợt 1](../plans/2026-12-25-learner-personalisation.md).

### Đợt 2: bốn worktree song song

| Worktree | Kaneo | Người học có gì | Module |
|---|---|---|---|
| XP và huy hiệu | 93 | XP cho việc học, huy hiệu, kỷ lục của mình | `engagement` |
| Bạn bè | 94 | Tìm người, gửi và nhận lời mời, chặn, xem bạn học tuần này | `community` |
| Bài đầu vào | 95 | Bài thử khoảng 15 phút hoặc nhập điểm cũ, ra điểm xuất phát | `practice`, `analytics` |
| Từ còn thiếu | 82 | Viết trộn tiếng Việt, AI điền chỗ bí, lưu cụm từ | `vocabulary` |

- Giao việc chi tiết: [kế hoạch đợt 2](../plans/2026-12-25-learner-personalisation-wave-2.md).
- **XP không cày được:** mỗi bài, mỗi thẻ chỉ tính một lần mỗi ngày và có mức trần ngày. XP không bao giờ mua được bằng tiền.
- **Bài đầu vào cần đề.** Tôi soạn nháp, bạn duyệt rồi mới đăng. Kết quả luôn ghi là ước tính.
- Từ còn thiếu gửi bài viết tới AI, nên chỉ mở cho người học thật sau BAND-84.

### Đợt 3

| Việc | Kaneo | Người học có gì | Ở đâu |
|---|---|---|---|
| Giải đấu tuần | 96 | Nhóm tối đa 30 người, lên hoặc xuống hạng mỗi tuần. Bảng riêng với bạn bè | worktree con, `engagement` |
| Trang chủ đầy đủ | 78 | Việc hôm nay, chuỗi ngày, tiến độ, từ đến hạn | lane này |

- Giao việc chi tiết: [kế hoạch đợt 3](../plans/2026-12-25-learner-personalisation-wave-3.md).
- Giai đoạn đầu có rất ít người dùng. Dưới 5 người đang bật thì **không mở giải đấu**, chỉ hiện bảng bạn bè. Không dùng người giả.
- `engagement` không được gọi `community`, vì hai module cùng tầng. Nó nghe sự kiện kết bạn và giữ một bản sao danh sách bạn.

## Ai sửa phần nào

Mỗi số migration chỉ thuộc về một worktree. BAND-85 giữ `content` V4 và `practice` V5.

| Worktree | Migration | Bruno, số thứ tự |
|---|---|---|
| Đợt 0 | không có | không có |
| Thói quen | `engagement` V2 | 200–219 |
| Tiến độ | `analytics` V2 | 220–239 |
| Lịch ôn từ | `vocabulary` V4 | 240–259 |
| Trang công khai | `identity` V5 | 260–279 |
| XP và huy hiệu | `engagement` V3 | 280–299 |
| Bạn bè | `community` V2 | 300–319 |
| Bài đầu vào | `practice` V6, `identity` V6, `analytics` V3 | 320–339 |
| Từ còn thiếu | `vocabulary` V5 | 340–359 |
| Giải đấu | `engagement` V4 | 360–379 |

- **BAND-85 lên production trước lane này.** Flyway không nhận `practice` V5 sau khi V6 đã chạy.
- `openapi.json` và `schema.d.ts` luôn được sinh lại lúc gộp, không ghép tay.
- Chữ trong `messages/*.json`: mỗi worktree một nhóm khoá riêng.
- Thanh bên, trang cá nhân và trang chủ chỉ sửa trên lane này. Worktree con giao component, lane gắn vào.
- Máy có 14 GB RAM, nên mỗi lúc chỉ một worktree chạy `mvnw verify`.

## Riêng tư

- `/privacy` (vi và en) đổi một lần cho cả đợt, ở lane này, trước khi phát hành: trang công khai, bạn bè, giải đấu, email nhắc, dữ liệu thao tác làm bài.
- BandUp không hỏi ngày sinh, nên không tự biết ai dưới 16 tuổi. Cạnh công tắc Q3 có dòng nhắc hỏi cha mẹ hoặc người giám hộ.
- Tắt công tắc có hiệu lực ngay: trang trả 404, tên biến khỏi tìm kiếm và giải đấu.
- Người bị chặn không thấy và không mời lại được.
- BAND-79 (xoá tài khoản) phải tính thêm các bảng mới, dữ liệu thô và file ảnh bìa.

## Xong một đợt khi

- `mvnw verify`, test frontend, `build` và `test:smoke` đều qua trên nhánh đã gộp.
- Đã thử trên trình duyệt thật: vi và en, bàn phím, 390 px, tài khoản mới và tài khoản có dữ liệu.
- Ngày học tính đúng theo múi giờ của người học, kể cả gói gửi muộn và sự kiện nhận trùng.
- Tài khoản khác không đọc được dữ liệu riêng.
- Owner xem trên dev server và đồng ý trước khi mở PR.

## Không làm

Bài đăng, bình luận, nhắn tin, thông báo đẩy (chờ app Android), dựng pipeline dữ liệu (task riêng sau này), mua XP hoặc mua lại chuỗi ngày, phòng học (BAND-28).
