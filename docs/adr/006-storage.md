# ADR-006 — Media riêng trên MinIO

Accepted (BAND-15), trừ D5 còn chờ duyệt · 2026-12-21 · BAND-4

## Bối cảnh

URL cố định kiểu CloudFront và upload tuỳ ý khó kiểm soát quyền khi chuyển hạ tầng. Proxy toàn bộ audio qua Spring làm tăng tải.

## Quyết định

Dùng bucket private bandup-* trên core_minio. Module lưu key và metadata, không lưu URL ký. Spring kiểm quyền, cấp key ngẫu nhiên theo mục đích và URL ký ngắn hạn qua hostname proxy giữ nguyên host/path ký. Ràng buộc loại và kích thước bằng policy upload, kiểm object thực trước khi gắn vào đề/bài. Kiểm quyền lại khi cấp URL đọc. AI chỉ đọc object được giao bằng URL giới hạn. Dọn upload chưa hoàn tất theo TTL.

**D5** — Loại JSON crawl và mp3 mẫu khỏi cây public trong BAND-8. Owner xác nhận kho riêng cho JSON trước khi xoá. Không crawl lại, không seed dữ liệu chưa rõ quyền. Xử lý lịch sử là quyết định riêng.

## Hệ quả và kiểm chứng

URL còn hiệu lực tới khi hết hạn. Test upload qua proxy, sai owner, sai loại, quá cỡ, URL hết hạn và dọn file mồ côi.

## Cách làm (duyệt ở BAND-15)

- Một bucket `bandup-media`, tên nằm trong cấu hình. DB chỉ lưu key.
- Trình duyệt tải lên bằng form POST ký, hạn 10 phút, vào `tmp/<purpose>/<ownerId>/<uuid>`. MinIO chặn sai key, sai loại và sai cỡ.
- `promote` kiểm chủ, cỡ và loại của object thật, rồi copy theo ETag sang `media/<purpose>/<uuid>`. Chỉ key `media/` được lưu vào DB. Form còn hạn không ghi đè được bản này.
- URL đọc do module chọn thời hạn, tối đa 1 giờ. Module kiểm quyền trước mỗi lần cấp.
- Lifecycle của MinIO xoá `tmp/` sau 1 ngày. MinIO quét nền nên có thể muộn hơn. Bản `media/` mồ côi do process chết trước khi ghi DB thì chấp nhận.
- Loại file là do client khai, chưa kiểm nội dung thật. Từ BAND-21 mọi tài khoản tải được file cho đề. Tạm chấp nhận vì file chỉ phục vụ đúng loại ảnh hoặc âm thanh đã khai, và người học chỉ thấy sau khi có người duyệt. File nhập đề (BAND-56) thì khác: ai-service đọc byte để biết loại thật và từ chối file lạ.
- Giới hạn cho đề (BAND-21): 20 lượt xin form mỗi phút, 30 mỗi ngày, 200 MB cho mỗi đề. Từ BAND-56, mỗi người có tối đa 100 đề chưa xuất bản và 2 GB file trong các đề đó, file dùng chung đếm một lần; admin không bị hai trần này.
- ai-service đọc media bằng `presignInternalRead`: URL ký theo host nội bộ, chỉ cho đúng một object, và ai-service chỉ tải từ origin trong `AI_MEDIA_ORIGIN` (BAND-85). Không đưa URL này xuống trình duyệt.
- ai-service ghi audio của đề AI viết (BAND-57) bằng `presignInternalWrite`: URL ghi cho đúng một key trong `media/`, hạn 5 phút. URL này không chặn cỡ và loại, backend tin cỡ mà ai-service báo lại, nên chỉ đưa cho dịch vụ của mình. Key có dòng trong `content.generation_audio` từ trước khi cấp URL, để job dọn luôn tìm thấy object.
- File gốc của lượt nhập đề (BAND-56, purpose `test-source`): 20 MB mỗi lượt nhập, chỉ người nhập xem lại được. Mỗi 5 phút một job xoá object rồi mới xoá dòng trong DB: file quá 30 ngày, file của nháp đã xoá, file của lượt nhập bị bỏ. Chữ lấy ra giữ tới khi đề xuất bản hoặc bị xoá.
- Nói lại một câu (BAND-115, purpose `speaking-try`): WAV tối đa 8 MB, người học tải thẳng lên, xoá sau 30 ngày hoặc cùng lúc họ xoá bản ghi của buổi. Bản đọc câu nói hay hơn (`speaking-better`) do ai-service ghi bằng `presignInternalWrite`, giữ tới khi buổi nói bị xoá.

Chi tiết và phần bàn giao cho VPS: [spec BAND-15](../superpowers/specs/2026-12-22-band-15-minio-presign-design.md).
