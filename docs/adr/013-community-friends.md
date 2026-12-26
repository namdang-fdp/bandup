# ADR-013 — Mở module community cho phần bạn bè

Accepted · 2026-12-25 · BAND-78

## Bối cảnh

BAND-11 chặn mọi phụ thuộc tới và từ `community` cho đến khi có thiết kế. [ADR-001](001-modules.md) giữ module này ở phạm vi cũ. Ngày 25/12/2026 owner mở tính năng bạn bè và giải đấu trong [kế hoạch cá nhân hoá](../superpowers/specs/2026-12-25-learner-personalisation-roadmap.md).

## Quyết định

`community` vào tầng quan sát, cùng `analytics` và `engagement`. Module được gọi xuống qua API công khai, và trao đổi với module cùng tầng bằng event. Chỉ mở phần quan hệ bạn bè (`friendship`). Bài viết và bình luận mở sau ở [ADR-015](015-blog.md). `room` vẫn bị chặn như cũ, cho tới [ADR-014](014-study-rooms.md).

Giải đấu nằm ở `engagement`. Module đó nghe event kết bạn và giữ bản sao danh sách bạn, không gọi `community`.

## Hệ quả và kiểm chứng

Danh sách bạn ở giải đấu có thể trễ vài giây. Test ArchUnit cho `community` gọi xuống và chặn gọi module cùng tầng.
