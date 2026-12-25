# Cá nhân hoá người học: giao việc đợt 1

**Owner cho mở đợt 1 · 25/12/2026.** Kế hoạch tổng: [2026-12-25-learner-personalisation-roadmap.md](../specs/2026-12-25-learner-personalisation-roadmap.md). Đợt 0 đã gộp.

| Task | Nhánh | Được sửa |
|---|---|---|
| [BAND-27](#band-27) · Thói quen | `feature/band-27-habit` | `modules/engagement/**`, `auth/**`, `frontend/src/features/engagement/**`, route `/account/habit` |
| [BAND-26](#band-26) · Tiến độ | `feature/band-26-progress` | `modules/analytics/**`, `frontend/src/features/analytics/**`, màn làm bài và kết quả trong `frontend/src/features/practice/**`, route `/progress` |
| [BAND-65](#band-65) · Lịch ôn từ | `feature/band-65-review-schedule` | `modules/vocabulary/**`, `frontend/src/features/vocabulary/**`, route `/review` |
| [BAND-92](#band-92) · Trang công khai | `feature/band-92-public-page` | `modules/identity/**`, `frontend/src/features/identity/**` trừ thanh bên, route `/u/[handle]` và `/account` |

Test, Bruno và chữ của phần mình thì được sửa kèm.

## Luật chung cho mọi worktree

Mục này thay quy định "một task một PR" của `AGENTS.md`.

1. **Viết spec ngắn trước, dừng lại cho owner duyệt, rồi mới code.** Spec ở `docs/superpowers/specs/2026-12-25-band-N-<tên>-design.md`, tiếng Việt, kèm phác thảo màn hình. Câu nào chưa chốt thì nêu đề xuất và để owner chọn.
2. **Commit trên nhánh của mình rồi dừng.** Không push, không mở PR, không merge, không sửa Kaneo. Session ở worktree BAND-78 review, gộp, chuyển trạng thái task và mở PR.
3. Commit nhỏ, tiếng Anh, có mã task.
4. Ngoài cột "Được sửa" thì hỏi trước. Nhất là `common/`, `infrastructure/`, `api/` và `event/` của module khác. Thấy phần chung của đợt 0 thiếu thì báo kèm đề xuất.
5. **Thanh bên, trang chủ và menu do BAND-78 gắn.** Giao route và component chạy được, ghi vào báo cáo cần gắn ở đâu.
6. **`/privacy` không sửa ở đây.** Ghi vào báo cáo đoạn chữ vi và en cần thêm. BAND-78 gom và đổi trang một lần trước khi phát hành. Không thu loại dữ liệu nào trước lúc đó trên production.
7. **Migration và Bruno** chỉ dùng số đã giao ở mục "Ai sửa phần nào" của kế hoạch tổng. Thêm bảng thì sửa số bảng trong `BaselineSchemaTest`; BAND-78 cộng lại lúc gộp.
8. Đổi API thì sinh lại `openapi.json` và `schema.d.ts`. BAND-78 sinh lại lần nữa lúc gộp.
9. Sự kiện có thể đến hai lần, đến muộn, hoặc sai thứ tự. Luôn có test cho cả ba. Ngày học tính theo `IdentityApi.timeZone`. Test phát sự kiện thì dùng `CommittedEvents`.
10. Theo [backend/AGENTS.md](../../../backend/AGENTS.md) và [README frontend](../../../frontend/README.md). JPA, không SQL thô trong code. Mọi câu chữ có ở `vi.json` và `en.json`, mỗi task một nhóm khoá riêng.
11. **Việc nặng xếp hàng**, vì máy có 14 GB RAM và BAND-85 cũng đang chạy. `mvnw verify`, `next build`, `docker compose build` chạy qua `flock ~/.cache/bandup-heavy.lock <lệnh>`. Test lẻ thì chạy tự do.
12. `.env` đã có cổng riêng và giữ `AI_PROVIDER=fake`. Không gọi AI thật. Khoá PayOS trong `.env` là khoá production, không tạo đơn. Không gửi email thật: ở máy mọi thư vào Mailpit.
13. Không dùng `git stash` trần. Trước khi báo xong: tắt container và server đã mở, xoá file nháp lớn.
14. Báo cáo cuối gồm: commit, lệnh đã chạy và kết quả, điều chưa kiểm, chữ cho `/privacy`, chỗ cần gắn, điều cần owner quyết.

**Nghiệm thu chung:** `sh mvnw verify`, rồi `bun run lint`, `check-types`, `test`, `build`, `test:smoke`. Thử trên trình duyệt thật: vi và en, chỉ dùng bàn phím, 390 px, tài khoản mới và tài khoản có dữ liệu. Tài khoản khác không đọc được dữ liệu của mình.

## BAND-27

**Thói quen: mục tiêu ngày, chuỗi ngày, email nhắc.** Bản vẽ: `design/screens/OnboardingHabit`, `AProfile`, `Home`, `EmailReminder`.

**Đã chốt**
- Mục tiêu 10, 20 hoặc 40 phút mỗi ngày. Chuỗi ngày học có ngày nghỉ được bù. Không bán ngày bù.
- Người học tự bật email nhắc và chọn giờ. Mỗi thư có link tắt, bấm là tắt mà không cần đăng nhập.
- Nguồn hoạt động: `WordsReviewedEvent`, `SentencePracticedEvent` và `AttemptSubmittedEvent` (thời gian làm bài lấy từ `PracticeApi`). `SentencePracticedEvent` do BAND-85 phát, ở nhánh này chưa có ai phát: test bằng sự kiện tự tạo.
- Backend không có email người học. `engagement` quyết định nhắc ai, lúc nào. auth gửi thư qua một route `/internal/` mới, theo mẫu trong `auth/src/http/gateway.ts`.

**Cần chốt trong spec**
- Chuỗi ngày tính khi có học bất kỳ hay khi đạt mục tiêu.
- Cách đổi hoạt động ra phút khi `durationMs` trống, và trần để bỏ máy cả ngày không thành 10 giờ học.
- Mỗi tuần được bù mấy ngày, bù tự động hay tự bấm. Gói gửi muộn có nối lại chuỗi đã đứt không. Đổi múi giờ thì sao.
- Tối đa mấy thư mỗi ngày. Bỏ lâu không học thì ngừng nhắc sau bao lâu. Giọng văn của thư.
- Số từ đến hạn trong thư thuộc BAND-65, nên thư đợt này chưa nhắc tới nó.

**Nghiệm thu riêng**
- Phát lại toàn bộ sự kiện không đổi kết quả. Biên nửa đêm, đổi múi giờ, gói muộn nhiều ngày.
- Job nhắc chạy lại không gửi hai thư. Vừa đạt mục tiêu thì không gửi. auth hỏng thì không mất và không gửi trùng.
- Link tắt không đoán được và không lộ tài khoản.

## BAND-26

**Tiến độ: thu dữ liệu, độ tự tin, trang Tiến độ.** Bản vẽ: `design/screens/Progress`, `AProgress`, `Result`, `ResultConfirm`. Luật dữ liệu: [ADR-008](../../adr/008-events.md).

**Đã chốt**
- Thu tối đa mọi thao tác trong bài làm: mở câu, đổi đáp án trước và sau, quay lại, đánh dấu, rời tab, thời gian, phát, dừng, tua, tốc độ, bản nháp bài viết, ngữ cảnh thiết bị. Bản thô chỉ thêm, không sửa, giữ tới khi xoá tài khoản.
- Không thu từng phím, mật khẩu, token, vị trí hay nội dung ngoài bài học.
- Độ tự tin so với nhịp của chính người đó, bằng luật đơn giản và giải thích được. Người học xác nhận hoặc sửa được, và lần tính lại không đè lên.
- Kiểm chủ bài bằng `PracticeApi.attempt`. Điểm Viết về sau, nghe `AiGradingFinishedEvent`.
- Thiếu dữ liệu thì nói còn thiếu gì, không đoán.

**Cần chốt trong spec**
- Danh sách loại sự kiện và khuôn từng loại, kèm phiên bản cấu trúc. Bảng hiện tại chỉ cho 10 loại, nên cần V2.
- Kích thước lô, giới hạn số lần gọi, giữ bao nhiêu ở trình duyệt khi mất mạng.
- "Phần yếu" tính từ bao nhiêu câu, và dẫn tới bài luyện nào.
- "Sẵn sàng" nghĩa là gì: mấy bài gần nhất, ổn định tới đâu, tỉ lệ "chắc" bao nhiêu.
- Bài cũ đã nộp trước khi có tính năng: đưa vào Tiến độ hay bắt đầu từ bây giờ.

**Nghiệm thu riêng**
- Lô trùng, đảo thứ tự, khác chủ, sai loại, quá cỡ. Lô đến sau khi nộp vẫn tính lại đúng.
- Chặn hẳn đường gửi: làm bài, lưu và nộp vẫn bình thường.
- Đo số byte mỗi bài làm và ghi vào báo cáo.
- Log không có đáp án hay bài viết.

## BAND-65

**Lịch ôn từ: nhắc lại đúng lúc sắp quên.** Bản vẽ: `design/screens/Vocab`, `ReviewEnVi`, `ReviewViEn`, `ReviewDone`, `AVocab`, `AReview`. Phạm vi, các câu cần chốt và nghiệm thu nằm trong mô tả task BAND-65 trên Kaneo; đọc phần đó trước.

**Thêm từ kế hoạch cá nhân hoá**
- `WordsReviewedEvent` đã có và phải giữ nguyên hình dạng, vì BAND-27 đang dùng. Mọi đường ôn mới đều phát sự kiện này, chỉ với câu trả lời vừa được tính.
- Thu tối đa: giữ đủ `review_log`. Lưu thêm phiên bản thuật toán và lịch đã tính ở mỗi lần ôn, để sau này so được "dự đoán" với "thực tế".
- Đưa ra số từ đến hạn hôm nay qua API, để trang chủ dùng lại.
- Migration là `vocabulary` V4. BAND-82 giữ V5.

## BAND-92

**Trang công khai, ảnh bìa, tiểu sử, công tắc hiện mình.** Trang cá nhân hiện có: [spec BAND-78](../specs/2026-12-25-band-78-personal-page-design.md). Chưa có bản vẽ cho trang công khai.

**Đã chốt**
- Một công tắc "Cho người học khác thấy mình", mặc định tắt. Tắt thì trang trả 404 ngay, giống hệt một tên không tồn tại.
- Trang công khai hiện: tên, ảnh, bìa, tiểu sử, tháng tham gia. Không bao giờ hiện điểm, bài làm, mục tiêu, ngày thi, email.
- Chỗ cho chuỗi ngày, huy hiệu và XP: chưa để, vì đợt 2 mới có.
- Cạnh công tắc có dòng nhắc người dưới 16 tuổi hỏi cha mẹ hoặc người giám hộ.
- Ảnh bìa đi theo đường của ảnh đại diện: cắt ở trình duyệt, `promote` ngoài transaction, xoá ảnh cũ sau commit.
- Thêm vào `IdentityApi` thẻ người học (id, tên, ảnh, đường dẫn, có công khai không), vì Bạn bè và Giải đấu sẽ dùng.

**Cần chốt trong spec**
- Đường dẫn: tự chọn hay sinh sẵn, đổi được mấy lần, tên cấm, đường dẫn cũ có dẫn tới tên mới không.
- Người chưa đăng nhập có xem được không. Đề xuất: không, và chặn máy tìm kiếm.
- Tiểu sử dài bao nhiêu, có cho link không. Đề xuất: chữ thường, không link.
- Nội dung xấu trong tên, ảnh, tiểu sử: ai báo, ai gỡ. Đề xuất: admin gỡ được ngay từ đợt này.

**Nghiệm thu riêng**
- So phản hồi của tài khoản đang ẩn, bị khoá và không tồn tại: không phân biệt được.
- Hai người giành cùng một đường dẫn. Ký tự lạ, tên giống nhau chỉ khác hoa thường.
- Tiểu sử chứa HTML hiện ra dạng chữ. Thay hoặc xoá bìa không để lại file cũ.
