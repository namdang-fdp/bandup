# ADR-001 — Một ứng dụng Spring, nhiều module

Accepted (BAND-5, BAND-6) · 2026-12-21 · BAND-4

## Bối cảnh

[BAND-1](../audit/backend.md) ghi nhận code chia theo loại kỹ thuật và quyền truy cập thiếu ranh giới. Tách chín service sẽ buộc nhóm vận hành chín bản triển khai trên VPS chung.

## Quyết định

Dùng Spring Boot 4, Java 25, Spring Modulith 2 và ArchUnit. [BAND-5](../architecture/modules.md) định nghĩa tầng, package và tám luật bắt buộc. Analytics/engagement → practice/vocabulary → content → intake → identity/billing. Chỉ gọi xuống qua API công khai, gọi trước transaction ghi cục bộ. Cùng tầng và chiều ngược phát sự kiện sau khi thay đổi được commit. Phần bạn bè của community được mở tại [ADR-013](013-community-friends.md), room được mở thành tầng trên cùng tại [ADR-014](014-study-rooms.md). Module `intake` được thêm tại [ADR-016](016-intake.md), `control` và `monitor` tại [ADR-017](017-control-and-monitor.md). Module thứ mười ba, `town`, giữ phần trò chuyện với Tom (BAND-72) và chỉ gọi `control`.

Theo [BAND-6](../architecture/database.md), mỗi module quản lý một schema Postgres. Chỉ truyền ID qua biên. Màn tổng hợp dùng nhiều API hoặc projection từ event.

## Hệ quả và kiểm chứng

Một lần deploy cho cả backend. Chấp nhận projection trễ và phải xử lý ID mồ côi. Test phải nhận diện đủ các module dưới modules/, kiểm tra vòng phụ thuộc và bắt được import repository trái phép.
