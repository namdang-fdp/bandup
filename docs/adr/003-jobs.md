# ADR-003 — Sự kiện đã xảy ra và việc cần chạy

Proposed · 2026-12-21 · BAND-4

## Bối cảnh

Chấm AI từng giữ transaction tới 30 giây. Gọi thẳng sau commit lại có thể mất việc nếu process dừng.

## Quyết định

Ghi trạng thái chờ và phát event trong transaction của module. Registry Spring Modulith trên Postgres lưu publication. Listener sau commit dùng @ApplicationModuleListener, tạo job JobRunr có ID ổn định theo lần chấm. Chỉ xác nhận xử lý sau khi enqueue bền vững. Phát lại publication chưa xử lý khi phục hồi. Chưa cần Kafka.

Job đọc snapshot bằng ID, kết thúc transaction, gọi REST với khoá idempotency, sau đó mở transaction ngắn cập nhật kết quả nếu còn chờ. Retry có giới hạn và backoff cho lỗi tạm thời. Lỗi dữ liệu chuyển sang thất bại có lý do, cho phép vận hành chạy lại có kiểm soát.

## Hệ quả và kiểm chứng

Có thể nhận trùng. Test dừng sau enqueue và trước ghi kết quả, chạy lại chỉ sinh một kết quả và một lượt trừ gói. Theo dõi tuổi publication và job thất bại.
