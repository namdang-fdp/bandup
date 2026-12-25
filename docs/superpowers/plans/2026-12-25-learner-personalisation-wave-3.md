# Cá nhân hoá người học: giao việc đợt 3

**Owner cho mở đợt 3 · 25/12/2026.** Kế hoạch tổng: [roadmap](../specs/2026-12-25-learner-personalisation-roadmap.md). Đợt 2 (BAND-93, 94, 95, 82) đã gộp vào `feature/band-78-ui-feedback`.

| Task | Nhánh | Được sửa | Migration | Bruno |
|---|---|---|---|---|
| [BAND-96](#band-96) · Giải đấu tuần | `feature/band-96-weekly-league` | `modules/engagement/**`, `frontend/src/features/engagement/**`, route `/league` | `engagement` V4 | 360–379 |
| Trang chủ đầy đủ · BAND-78 | lane, không mở worktree | `/home`, thanh bên, trang cá nhân, `/privacy` | không có | không có |

Test, Bruno, tài liệu kiến trúc và chữ của phần mình thì được sửa kèm. Theo nguyên [Luật chung của đợt 2](2026-12-25-learner-personalisation-wave-2.md#luật-chung) và của đợt 1.

## BAND-96

**Giải đấu tuần và bảng bạn bè.** Chưa có bản vẽ.

**Đã chốt:** nhóm tối đa 30 người, lên hoặc xuống hạng mỗi tuần theo XP. Chỉ người đang bật "Cho người học khác thấy mình" mới có mặt; tắt thì rời bảng ngay. Dưới 5 người đang bật thì không mở giải, chỉ hiện bảng bạn bè. Không dùng người giả.

**Viết spec xong thì dừng, chờ owner duyệt** các câu này rồi mới code:
- Tuần bắt đầu theo múi giờ nào. XP từng ngày lưu theo ngày của người học, nên người ở múi giờ khác có biên tuần khác.
- Cách chia nhóm, số hạng, số người lên và xuống, bằng điểm thì ai đứng trên.
- **XP dễ cày:** hiện trả lời bừa hai đề là chạm trần 200 XP mỗi ngày. Đề xuất một mức siết theo thời gian làm bài (`xp_item`, `XpPolicy`) trước khi xếp hạng.
- **Bảng bạn bè tuần này** hiện XP, số phút học hay cả hai. Người học phải biết bạn bè thấy gì. Phần này chuyển từ BAND-94 sang.
- Tự vào giải khi bật công tắc hay phải bấm tham gia. Lời ở cạnh công tắc hiện chưa nói tới giải đấu.

**Có sẵn để dùng**
- XP từng ngày: `engagement.daily_activity.xp`. Gói gửi muộn vẫn cộng vào ngày cũ, nên tuần đã chốt phải giữ kết quả riêng và không đổi nữa.
- `FriendshipChangedEvent` (`community/event`): giữ `revision` cao nhất của mỗi cặp, bỏ qua event cũ. `engagement` giữ bản sao danh sách bạn và không gọi `community`.
- Tắt công tắc **không** phát event. Hỏi `IdentityApi.learnerCards` mỗi lần hiện, và bỏ ai không `visible`.
- Người chặn nhau: event có `blocked`. Hai người đó không được thấy nhau trên bảng, kể cả khi chung nhóm.

**Nghiệm thu riêng:** chốt tuần chạy lại hoặc chạy hai lần cùng lúc không đổi kết quả; event kết bạn trùng, muộn, sai thứ tự; tắt công tắc giữa tuần; bằng điểm; 4 rồi 5 người; người bị chặn; XP tới muộn sau khi đã chốt.

## Đợt 3 trên lane

Trang chủ `/home` đầy đủ: việc hôm nay, chuỗi ngày, từ đến hạn, tiến độ. Làm được ngay, không cần chờ BAND-96. Bảng xếp hạng gắn vào sau.
