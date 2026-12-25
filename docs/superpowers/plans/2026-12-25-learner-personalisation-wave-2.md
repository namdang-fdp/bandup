# Cá nhân hoá người học: giao việc đợt 2

**Owner cho mở đợt 2 · 25/12/2026.** Kế hoạch tổng: [roadmap](../specs/2026-12-25-learner-personalisation-roadmap.md). Đợt 1 (BAND-27, 26, 65, 92) đã gộp vào `feature/band-78-ui-feedback`.

| Task | Nhánh | Được sửa | Migration | Bruno |
|---|---|---|---|---|
| [BAND-93](#band-93) · XP, huy hiệu, kỷ lục | `feature/band-93-xp-badges` | `modules/engagement/**`, `frontend/src/features/engagement/**`, route `/achievements` | `engagement` V3 | 280–299 |
| [BAND-94](#band-94) · Bạn bè | `feature/band-94-friends` | `modules/community/**`, `frontend/src/features/community/**`, route `/friends`, nút kết bạn trên `/u/[handle]`, phần tìm người trong `modules/identity` | `community` V2 | 300–319 |
| [BAND-95](#band-95) · Bài đầu vào | `feature/band-95-placement` | `modules/practice/**`, `modules/analytics/**`, phần hồ sơ trong `modules/identity`, `frontend/src/features/{practice,analytics}/**`, route `/placement` | `practice` V6, `identity` V6, `analytics` V3 | 320–339 |
| [BAND-82](#band-82) · Từ còn thiếu | `feature/band-82-missing-words` | `modules/vocabulary/**`, `ai-service/**`, `frontend/src/features/vocabulary/**`, route `/ideas` | `vocabulary` V5 | 340–359 |

Test, Bruno, tài liệu kiến trúc và chữ của phần mình thì được sửa kèm.

## Luật chung

Theo nguyên [Luật chung của đợt 1](2026-12-25-learner-personalisation.md#luật-chung-cho-mọi-worktree), trừ khi owner nói khác lúc giao. Thêm:

1. **Không in giá trị trong `.env`, `auth/.env`.** Ba agent đợt 1 đã lỡ in khoá ra log. Cần cổng thì chỉ lấy dòng cổng: `grep -E '^[A-Z_]+_PORT=' .env`. Không `cat`, `source` rồi `env`, hay `docker compose config` không lọc.
2. Dùng lại cái đã có, không viết lại: `IdentityApi.learnerCards`, `IdentityApi.timeZone`, `PracticeApi.attempt`, bảng `engagement.activity`, `CommittedEvents` trong test.
3. **Module cùng tầng (`engagement`, `analytics`, `community`) không gọi nhau**, và event chỉ đi một chiều: `engagement` nghe `community` (cho BAND-96). `community` nghe ngược lại sẽ tạo vòng và Modulith báo lỗi.
4. `mvnw verify` cần khoảng 4 phút và nhiều RAM. Chạy qua `flock ~/.cache/bandup-heavy.lock` và không chạy build khác cùng lúc. Mã thoát 137 là máy hết RAM, không phải test hỏng: chạy lại, đừng coi là đạt.
5. Thêm listener cho `AttemptSubmittedEvent` thì `AttemptHistoryTest` đã chờ sẵn mọi listener, không cần sửa.

## BAND-93

**XP, huy hiệu, kỷ lục của mình.** Chưa có bản vẽ.

**Đã chốt:** mỗi bài, mỗi thẻ tính một lần mỗi ngày. Có trần ngày. XP không mua được bằng tiền. Kỷ lục chỉ so với chính mình.

**Cần chốt trong spec**
- XP từng việc, trần ngày, danh sách huy hiệu và điều kiện.
- Hoạt động có trước tính năng này: tính bù hay bắt đầu từ bây giờ. `engagement.activity` chỉ có từ khi BAND-27 phát hành.
- Huy hiệu đã nhận có bị thu lại khi dữ liệu được tính lại không. Đề xuất: không.
- Trang công khai có hiện huy hiệu không. Đề xuất: chưa, chờ owner quyết.

`activity` ghi theo gói, không ghi từng thẻ, nên "mỗi thẻ một lần mỗi ngày" cần dữ liệu riêng lấy từ `WordsReviewedEvent.itemId`.

**Để sẵn cho BAND-96:** XP từng ngày, truy vấn được theo khoảng ngày.

**Nghiệm thu riêng:** sự kiện trùng, muộn, sai thứ tự; hai sự kiện cùng lúc sát trần ngày; biên nửa đêm; đổi múi giờ.

## BAND-94

**Bạn bè.** Chưa có bản vẽ. Luật module: [ADR-013](../../adr/013-community-friends.md).

**Đã chốt:** chỉ người đang bật công tắc mới tìm được và kết bạn được. Tắt thì biến mất ngay với mọi người. Người bị chặn không thấy và không mời lại được.

**Cần chốt trong spec**
- Tìm theo đường dẫn chính xác hay theo tên. Đề xuất: theo đường dẫn hoặc đầu tên, tối thiểu 3 ký tự, có giới hạn tần suất. Cần thêm một lệnh vào `IdentityApi`.
- Số lời mời mỗi ngày, số bạn tối đa, bao lâu mời lại được sau khi bị từ chối.
- Tắt công tắc: giữ quan hệ và ẩn, hay huỷ. Đề xuất: giữ và ẩn.
- Bảng `friendship` có một dòng cho mỗi cặp: `BLOCKED` hiện không lưu ai là người chặn. Hai người chặn nhau thì sao.
- **"Xem bạn học tuần này":** số phút học nằm ở `engagement`, mà `community` không được nghe hay gọi module đó. Đề xuất: BAND-94 chỉ phát event kết bạn và huỷ bạn, còn bảng học tuần của bạn bè làm trong BAND-96. Người học phải biết bạn bè thấy số phút của mình.

**Để sẵn cho BAND-96:** event khi thành bạn, thôi bạn, chặn.

**Nghiệm thu riêng:** hai người mời nhau cùng lúc ra một quan hệ; bị chặn và không tồn tại trả lời giống hệt nhau; tắt công tắc giữa lúc có lời mời; không dò được tài khoản đang ẩn.

## BAND-95

**Bài đầu vào hoặc nhập điểm cũ.** Bản vẽ: `design/screens/Onboarding`.

**Đã chốt:** khoảng 15 phút, hoặc nhập điểm cũ. Kết quả luôn ghi là ước tính. Đề do agent soạn nháp, giấy phép sạch, owner duyệt rồi mới đăng.

**Cần chốt trong spec**
- Một chế độ của bài làm hay một loại đề. Không tự thêm mảng con cho `practice`.
- Bỏ qua, làm lại, và khi nào điểm xuất phát hết giá trị.
- Không có đề đã duyệt thì màn hình thế nào. Đề xuất: chỉ hiện nhập điểm cũ.
- Bài đầu vào có tính vào "Sẵn sàng" và đường điểm của trang Tiến độ không.

**Chú ý:** `practice` V5 thuộc BAND-85 và chưa có ở nhánh này, nên test số phiên bản sẽ nhảy từ 4 lên 6. **BAND-85 phải lên production trước lane này**, nếu không Flyway từ chối V5 vì đến sau V6. BAND-85 cũng sửa `practice` và `content`, nên tránh sửa lan sang phần nghe chép.

**Nghiệm thu riêng:** bỏ dở giữa bài rồi quay lại; điểm cũ ngoài thang; nhập điểm IELTS khi mục tiêu là VSTEP.

## BAND-82

**Từ còn thiếu: viết trộn tiếng Việt, AI điền chỗ bí, lưu cụm từ.** Bản vẽ: `design/screens/IdeaTopics`, `IdeaBefore`, `IdeaAfter`, `AIdea`. Phạm vi, câu cần chốt và nghiệm thu nằm trong mô tả task trên Kaneo; đọc phần đó trước.

**Thêm từ kế hoạch cá nhân hoá**
- Chỉ dùng AI giả ở máy (`AI_PROVIDER=fake`). Mở cho người học thật là việc của BAND-84.
- Tuân theo cách chống prompt injection của BAND-81, đã có trong nhánh này.
- Từ được lưu đi vào bộ thẻ bằng đường có sẵn, nên tự có lịch ôn của BAND-65.
- Khoá ngoại `missing_term → vocab_item` hiện chặn xoá thẻ. Phải sửa ở V5, kể cả khi xoá cả bộ.
- `idea_exercise.topic_prompt_id` không được trống, mà kho chủ đề chưa có dữ liệu. Chốt nguồn câu hỏi trong spec.
