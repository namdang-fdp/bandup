# Quyết định kiến trúc BAND-4

Đọc cùng [kiến trúc đích](../architecture/target.md). Accepted ghi lại lựa chọn đã duyệt. Proposed chờ owner quyết trong PR trước khi code. Khi thay một quyết định đã duyệt, tạo ADR mới và liên kết hai chiều.

| ADR | Phạm vi | Câu cần duyệt |
|---|---|---|
| [001](001-modules.md) | Module và schema | BAND-5/6 đã chốt |
| [002](002-session.md) | Phiên và quyền live | Phiên đã duyệt tại BAND-13, quyền admin tại BAND-19, khóa tài khoản tại BAND-34, token tại BAND-100, D7 tại BAND-76 |
| [003](003-jobs.md) | Event và JobRunr | Đã duyệt (BAND-14) |
| [004](004-exams.md) | Adapter thi | Đề thi đã duyệt (BAND-20), điểm Nghe/Đọc đã duyệt (BAND-22), rubric Viết đã duyệt (BAND-24), rubric Nói đã duyệt (BAND-76) |
| [005](005-ai.md) | AI và chi phí | D1, D3, D4 đã duyệt (BAND-16) |
| [006](006-storage.md) | MinIO và nguồn dữ liệu | Đã duyệt (BAND-15), D5 chờ duyệt |
| [007](007-locale.md) | i18n | Đã duyệt (BAND-19, BAND-18) |
| [008](008-events.md) | Dữ liệu học | Đã duyệt (BAND-78) |
| [009](009-delivery.md) | CI và GitOps | D2 đã duyệt (BAND-31), D9 đã duyệt (BAND-133), D6, D8 |
| [010](010-vps.md) | VPS chung | Cách ly và đo tải |
| [011](011-web.md) | Next.js và API | F2, F8 đã duyệt (BAND-17), F3, F4 đã duyệt (BAND-18), F6 đã duyệt (BAND-22), F5, F7 chờ duyệt |
| [012](012-port.md) | Hướng B đã chốt | Điều kiện chuyển |
| [013](013-community-friends.md) | Bạn bè trong community | Đã duyệt (BAND-78) |
| [014](014-study-rooms.md) | Phòng học, WebSocket, video | Đã duyệt (BAND-28) |
| [015](015-blog.md) | Blog và bình luận | Đã duyệt (BAND-29) |
| [016](016-intake.md) | Cổng nhận nội dung và duyệt theo lô | Đã duyệt (BAND-100) |
| [017](017-control-and-monitor.md) | Công tắc của admin và số liệu vận hành | Đã duyệt (BAND-104) |
| [018](018-android.md) | App Android | Chờ duyệt (BAND-140) |

F1–F8 theo thứ tự [audit frontend §7](../audit/frontend.md#7-cần-owner-quyết). D1–D8 theo [audit AI và hạ tầng §8](../audit/ai-and-infra.md). Các đề xuất chi tiết nằm tại ADR tương ứng.
