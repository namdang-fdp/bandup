# ADR-006 — Media riêng trên MinIO

Proposed · 2026-12-21 · BAND-4

## Bối cảnh

URL cố định kiểu CloudFront và upload tuỳ ý khó kiểm soát quyền khi chuyển hạ tầng. Proxy toàn bộ audio qua Spring làm tăng tải.

## Quyết định

Dùng bucket private bandup-* trên core_minio. Module lưu bucket/key và metadata, không lưu URL ký. Spring kiểm quyền, cấp key ngẫu nhiên theo mục đích và URL ký ngắn hạn qua hostname proxy giữ nguyên host/path ký. Ràng buộc loại và kích thước bằng policy upload, kiểm object thực trước khi gắn vào đề/bài. Kiểm quyền lại khi cấp URL đọc. AI chỉ đọc object được giao bằng URL giới hạn. Dọn upload chưa hoàn tất theo TTL.

**D5** — Loại JSON crawl và mp3 mẫu khỏi cây public trong BAND-8. Owner xác nhận kho riêng cho JSON trước khi xoá. Không crawl lại, không seed dữ liệu chưa rõ quyền. Xử lý lịch sử là quyết định riêng.

## Hệ quả và kiểm chứng

URL còn hiệu lực tới khi hết hạn. Test upload qua proxy, sai owner, sai loại, quá cỡ, URL hết hạn và dọn file mồ côi.
