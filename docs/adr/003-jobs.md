# ADR-003 — Sự kiện đã xảy ra và việc cần chạy

Accepted (BAND-14) · 2026-12-21 · BAND-4

## Bối cảnh

Chấm AI từng giữ transaction tới 30 giây. Gọi thẳng sau commit lại có thể mất việc nếu process dừng.

## Quyết định

Ghi trạng thái chờ và phát event trong transaction của module. Registry Spring Modulith trên Postgres lưu publication. Listener sau commit dùng @ApplicationModuleListener, tạo job JobRunr có ID ổn định theo lần chấm. Chỉ xác nhận xử lý sau khi enqueue bền vững. Phát lại publication chưa xử lý khi phục hồi. Chưa cần Kafka.

Job đọc snapshot bằng ID, kết thúc transaction, gọi REST với khoá idempotency, sau đó mở transaction ngắn cập nhật kết quả nếu còn chờ. Retry có giới hạn và backoff cho lỗi tạm thời. Lỗi dữ liệu chuyển sang thất bại có lý do, cho phép vận hành chạy lại có kiểm soát.

## Hệ quả và kiểm chứng

Có thể nhận trùng. Test dừng sau enqueue và trước ghi kết quả, chạy lại chỉ sinh một kết quả và một lượt trừ gói. Theo dõi tuổi publication và job thất bại.

## Cách phục hồi (duyệt ở BAND-14)

- Bảng `event_publication` và `jobrunr_*` nằm trong schema kỹ thuật `platform`, không thuộc chín module.
- Khởi động lại thì phát lại mọi publication chưa xong, kể cả dòng kẹt ở PUBLISHED hoặc PROCESSING sau khi process bị kill. Cách này chỉ an toàn khi chạy một instance (ADR-010).
- Khi app vẫn chạy, publication kẹt quá 10 phút ở PUBLISHED, PROCESSING hoặc RESUBMITTED sẽ bị staleness của Modulith chuyển sang FAILED, để job định kỳ nhặt lại.
- Job định kỳ `platform.resubmit-event-publications` chạy mỗi 5 phút, gửi lại publication lỗi đã quá 10 phút, tối đa 5 lần. Quá ngưỡng thì publication nằm lại ở trạng thái FAILED để người vận hành xử lý. Mỗi lần khởi động lại vẫn phát lại nó thêm một lần.
- Publication xong thì xoá (`completion-mode: delete`), nên bảng chỉ còn việc dở hoặc lỗi.
- Chống trùng hai lớp. Lớp 1: ID job cố định, tính từ ID nghiệp vụ (`JobIds.stable`). Lớp 2: chỉ ghi kết quả khi bản ghi còn `PENDING`. Lớp 2 là bảo đảm thật, vì JobRunr xoá job đã xong sau 36 giờ.
- Lỗi vĩnh viễn: job FAILED trong `platform.jobrunr_jobs` và JobRunr log ERROR kèm job id; publication FAILED đọc được bằng SQL. Health không chuyển DOWN. Dashboard chỉ bật ở profile `dev` và có đăng nhập.
