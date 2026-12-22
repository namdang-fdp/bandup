# BAND-15 — Lưu trữ MinIO và URL ký

Trạng thái: **owner đã duyệt Q1–Q8 theo đề xuất** (2026-12-22) · Task: BAND-15 · Phụ thuộc: BAND-4, BAND-11 (xong) · Mở khoá: BAND-20

## Mục đích

Trình duyệt tải file (audio, ảnh) thẳng lên MinIO bằng form ký ngắn hạn, không đi qua Spring. Spring chỉ quyết ai được tải gì, kiểm file đã tới, rồi trả một key ổn định để module lưu vào DB. Task này làm phần dùng chung theo [ADR-006](../../adr/006-storage.md). Module đầu tiên dùng nó là `content.catalog` (BAND-20).

## Phạm vi

1. **Adapter** `infrastructure/storage/ObjectStorage`: cấp form tải lên, chuyển file tạm thành file chính thức, cấp URL đọc, xoá.
2. **Quy ước key** và policy theo mục đích (loại file, cỡ tối đa).
3. **Dọn file tạm** bằng lifecycle của MinIO.
4. **MinIO local** trong `compose.yml`, script cấp bucket, user, quyền và lifecycle.
5. **Host media** trong `auth/Caddyfile`: `media.localhost:<PROXY_PORT>` → MinIO.
6. **Test qua proxy thật**, tài liệu, ADR-006 sang Accepted (Q7).

## Ngoài phạm vi

- Endpoint HTTP và ghi DB. Chưa module nào cần, nên task này không có controller, bảng hay migration. BAND-20 thêm endpoint cho đề, BAND-19 cho avatar nếu cần.
- Kiểm quyền đọc. Adapter không biết ai được xem đề nào. **Module phải kiểm quyền trước mỗi lần gọi `presignRead`.**
- URL cho ai-service. URL ký theo host công khai nên container ai-service ở local không mở được. BAND-24 thêm cách ký theo host nội bộ khi có nơi dùng thật.
- Sửa frontend (upload cũ dùng PUT, khi port sẽ đổi sang form POST).
- Cấu hình `core_minio` và nginx trên VPS (BAND-32, xem "Bàn giao").
- Kho JSON crawl và mp3 mẫu (D5 của ADR-006), quét virus, chuyển mã, thumbnail, CDN.

## Không được làm

Mở bucket công khai. Dùng tài khoản root MinIO trong app. Lưu URL ký hoặc key tạm vào DB. Log URL ký hay các trường form. Để app tự tạo bucket.

## Cơ chế

```mermaid
sequenceDiagram
    participant B as Trình duyệt
    participant S as Service (module)
    participant O as ObjectStorage
    participant M as MinIO
    B->>S: xin tải lên
    S->>O: presignUpload
    O-->>B: url + fields (10 phút)
    B->>M: POST file (host media)
    M-->>B: 204, hoặc từ chối
    B->>S: gửi key tạm
    S->>O: promote
    O->>M: stat, rồi copy theo ETag
    O-->>S: key chính thức
    S->>S: lưu key vào DB
```

**Key trong bucket `bandup-media`:**

| Loại | Dạng | Vòng đời |
|---|---|---|
| Tạm | `tmp/<purpose>/<ownerId>/<uuid>` | Lifecycle xoá sau 1 ngày |
| Chính thức | `media/<purpose>/<uuid>` | Tới khi module xoá |

- **Đúng chủ:** `ownerId` nằm trong key do server sinh và chữ ký khoá cứng key đó. `promote` nhận `ownerId` của phiên hiện tại. Key không nằm dưới đúng `purpose` và `ownerId` đó thì bị từ chối, không cần bảng theo dõi upload.
- **Đúng loại, đúng cỡ:** MinIO chặn ngay lúc tải bằng policy của form. `promote` kiểm lại cỡ và loại trên object thật.
- **Không bị tráo file:** form còn hạn vẫn ghi đè được key tạm. Vì vậy `promote` copy sang key mới, kèm điều kiện ETag đúng bằng ETag vừa kiểm. File chính thức không ai ghi đè được bằng form.
- **DB chỉ có tham chiếu ổn định:** các cột `*_key` trong V1 chỉ chứa key, không có cột bucket. Do đó cả app dùng một bucket, tên nằm trong cấu hình. `presignRead` và `delete` chỉ nhận key `media/`, nên key tạm lỡ lưu vào DB sẽ lỗi ngay.
- **Hai client:** một client dùng địa chỉ nội bộ để stat, copy, xoá. Một client dùng địa chỉ công khai, chỉ để ký. Client ký phải đặt sẵn region, nếu không SDK sẽ gọi mạng tới host mà container không tới được.

## Hợp đồng

```java
public record UploadPolicy(String purpose, Set<String> contentTypes, long maxBytes) {}

public class ObjectStorage {
    public record Upload(String key, String url, Map<String, String> fields, Instant expiresAt) {}
    public record StoredObject(String key, String contentType, long size) {}

    public Upload presignUpload(UploadPolicy policy, UUID ownerId, String contentType);
    public StoredObject promote(UploadPolicy policy, UUID ownerId, String uploadKey);
    public String presignRead(String key, Duration ttl);
    public void delete(String key);
}
```

Mỗi module tự khai báo `UploadPolicy` của mình, vì giới hạn là luật nghiệp vụ. Client gửi nguyên các `fields` rồi đến `file` ở cuối. Phần tham số của loại file bị bỏ: `MediaRecorder` báo `audio/webm;codecs=opus`, server ký `audio/webm`.

| Tình huống | Lỗi |
|---|---|
| Loại file ngoài danh sách, object sai cỡ hoặc loại, file đổi giữa lúc promote | `INVALID_REQUEST` 400 |
| Key của người khác hoặc sai mục đích | `FORBIDDEN` 403 |
| File tạm không có hoặc đã bị dọn | `NOT_FOUND` 404 |
| MinIO lỗi, sai quyền hoặc chưa cấu hình khoá | `STORAGE_UNAVAILABLE` 503 (mã mới) |
| Quá cỡ, sai loại, hết hạn lúc tải hoặc đọc | MinIO trả thẳng 400 hoặc 403 dạng XML |

**Quy ước cho module:** gọi `promote` ngoài transaction DB, rồi ghi key trong transaction ngắn. Nếu ghi thất bại thì gọi `delete` với key chính thức. Khi thay hoặc xoá file, chỉ gọi `delete` sau commit.

## Cấu trúc

```
backend/src/main/java/com/bandup/infrastructure/storage/
    ObjectStorage.java          adapter
    UploadPolicy.java           giới hạn theo mục đích
    StorageConfiguration.java   hai MinioClient
    StorageProperties.java      bandup.storage.*
backend/src/main/java/com/bandup/common/exception/CommonError.java   thêm STORAGE_UNAVAILABLE
backend/storage/provision.sh   bucket, user, quyền, lifecycle (compose và test dùng chung)
backend/src/test/java/com/bandup/infrastructure/storage/   ObjectStorageTest, StorageStack
auth/Caddyfile                  host media.localhost
compose.yml, .env.example       service minio, minio-provision
.github/workflows/ci.yml        đổi Caddyfile thì chạy cả job backend
```

App vẫn khởi động khi chưa cấu hình khoá MinIO và chỉ lỗi khi gọi, giống `BetterAuthAdapter`. Health không phụ thuộc MinIO.

## Đã chạy thử (2026-12-22, bản nháp đã bỏ)

MinIO `RELEASE.2026-08-04`, SDK Java 9.0.4, Caddy 2.10.2:

- Qua Caddy: tải đúng 204. Quá cỡ 400 `EntityTooLarge`, file rỗng 400, sai loại 403, sai key 403, form hết hạn 403. Đọc URL hết hạn 403, đọc `Range` 206.
- Lệnh copy mang điều kiện ETag và chính MinIO trả 412 khi ETag sai. ETag đúng thì chạy và giữ loại file.
- Client không có khoá vẫn trả URL đọc không chữ ký chứ không báo lỗi. Adapter phải tự chặn khi thiếu khoá.
- User của app không tạo được bucket khác. Script cấp quyền chạy hai lần không lỗi.
- Trên Maven, `okhttp` 5.5.1 do SDK kéo về là jar rỗng. Phải khai báo thêm `okhttp-jvm`.
- Image thử mặc định cho mọi origin (CORS), nên không cần cấu hình riêng. Quyền nằm ở chữ ký, không ở cookie. Cách này cũng không đòi đổi `core_minio` dùng chung.

Khi làm (2026-12-22) đã thử thêm bằng Chrome, khác origin, có theo dõi tiến độ: tải 204, quá cỡ 400, đọc lại 200.

Chưa thử: bản MinIO cũ trên VPS, chữ ký qua Cloudflare và nginx.

## Kiểm thử

Test chạy trong `mvnw verify` bằng Testcontainers: MinIO thật, script cấp quyền thật và chính file `auth/Caddyfile` của repo.

| Nghiệm thu | Test |
|---|---|
| Kaneo: smoke qua proxy với bucket riêng | Tải, promote rồi đọc lại đúng byte qua `media.localhost`. Đọc không ký bị 403. API admin qua proxy là 404. User của app không tạo được bucket khác. |
| Kaneo: từ chối sai chủ | `promote` bằng `ownerId` khác, hoặc policy có purpose khác: `FORBIDDEN`, không có object mới. |
| Kaneo: từ chối quá cỡ | Đúng giới hạn thì 204, vượt 1 byte thì 400. |
| Kaneo: từ chối hết hạn | Form và URL đọc hết hạn đều 403. |
| Kaneo: DB chỉ lưu tham chiếu ổn định | `promote` trả key `media/<purpose>/<uuid>`, không có host, chữ ký. `presignRead` và `delete` từ chối key `tmp/`. Chưa có DB trong task này, xem Q8. |
| ADR-006: sai loại | Loại ngoài policy bị chặn cả khi xin form lẫn khi tải. |
| ADR-006: dọn file mồ côi | Rule `tmp/` 1 ngày đang bật sau hai lần chạy script. Không chờ được 1 ngày để thấy việc xoá thật. |
| Không tráo file | Tải lại lên key tạm sau `promote`: file chính thức không đổi. Trường hợp file đổi đúng giữa stat và copy chỉ kiểm bằng chạy thử ở trên, không có test tự động. |
| Cấu hình Spring thật | Một test Spring nhận `STORAGE_*`, rồi tải, promote và đọc bằng bean `ObjectStorage`. |
| Không cần MinIO để boot | Các test Spring hiện có vẫn xanh khi không cấu hình khoá. |

## Bàn giao cho BAND-32

Tạo bucket, user, policy và lifecycle trên `core_minio` bằng cùng script. Mở host media qua nginx, giữ nguyên `Host`, chỉ cho đường dẫn của bucket, đặt `client_max_body_size` đủ lớn. Không ghi query string vào log, vì trong đó có chữ ký. Thử lại trên bản MinIO đang chạy (tháng 9/2025): CORS, region (app ký bằng `us-east-1`), chạy script hai lần. Kiểm giới hạn cỡ body của Cloudflare.

## Rủi ro

- **File chính thức mồ côi:** process chết giữa `promote` và ghi DB thì còn một file không ai trỏ tới. Chấp nhận, vì chỉ tốn dung lượng. Khi cần sẽ thêm job đối soát trong module sở hữu.
- **Loại file là do client khai.** Policy và stat không đọc nội dung. File vẫn được trả đúng loại đã khai với `nosniff`, trên host riêng (xem Q3).
- **URL đã cấp dùng được tới khi hết hạn**, kể cả sau khi người dùng bị khoá.
- **Xoá file tạm không đúng giờ:** MinIO quét nền nên file có thể sống hơn 1 ngày.
- **BAND-17 và BAND-19 đang làm song song**, có thể cùng sửa `compose.yml`, `pom.xml` và `application.yml`.

## Giả định do tôi chọn (owner sửa được)

- Tên: `ObjectStorage`, bucket `bandup-media`, host local `media.localhost`, tiền tố `tmp/` và `media/`.
- Adapter ném thẳng `ApiException`, khác `BetterAuthAdapter` (ném exception thường). Nhờ vậy mỗi module không phải dịch lại lỗi. Thêm mã `STORAGE_UNAVAILABLE` vào `CommonError`.
- Region ghim `us-east-1`, là mặc định của MinIO.
- Script cấp quyền nằm ở `backend/storage/`, không đặt trong `auth/`.
- `backend` và `proxy` trong compose không chờ MinIO, nên `test:cross` không phải dựng thêm service.

## Cần owner quyết

- **Q1. Cách kiểm chủ file.** Đề xuất: gắn `ownerId` vào key tạm và kiểm khi `promote`; quyền đọc do module kiểm. Phương án khác là bảng `upload` theo dõi từng lượt: kiểm toán tốt hơn, nhưng thêm bảng và migration khi chưa có nơi dùng.
- **Q2. Cách tải lên.** Đề xuất form POST ký, vì MinIO tự chặn cả khoảng cỡ lẫn loại đúng như ADR ghi. PUT ký đơn giản hơn ở client nhưng phải biết trước cỡ chính xác. Cho file đi qua Spring thì trái ADR.
- **Q3. Kiểm nội dung thật (magic bytes)?** Đề xuất chưa làm. Người tải trước mắt là hai người dùng và admin. Làm khi mở cho người lạ hoặc nhập đề từ file.
- **Q4. Thời hạn.** Đề xuất form tải 10 phút cố định, URL đọc do module chọn và tối đa 1 giờ, đủ cho bài nghe VSTEP khoảng 40 phút khi trình duyệt vẫn xin thêm từng đoạn.
- **Q5. Dọn file tạm.** Đề xuất lifecycle 1 ngày: không cần code, app không cần quyền liệt kê bucket. Job JobRunr thì test được việc xoá và dọn sớm hơn, nhưng thêm code và quyền.
- **Q6. Dependency và image mới.** `io.minio:minio:9.0.4`, `com.squareup.okhttp3:okhttp-jvm:5.5.1`, image `pgsty/minio:RELEASE.2026-08-04T00-00-00Z` ghim digest cho local và test. Đây là bản build cộng đồng, có sẵn `mc`, mới hơn bản `minio/minio` tháng 9/2025 mà VPS dùng. Nếu muốn local giống VPS thì dùng bản tháng 9/2025.
- **Q7. ADR-006 sang Accepted** với các quyết định trên: một bucket, DB chỉ lưu key. D5 giữ là quyết định riêng, chưa duyệt.
- **Q8. Mức chứng minh của task này.** Chưa có endpoint và bảng nào dùng, nên "sai chủ" và "DB chỉ lưu tham chiếu ổn định" chỉ được chứng minh ở mức adapter. Đề xuất chấp nhận và để BAND-20 kiểm nốt bằng bảng `media_asset` thật. Phương án khác là thêm fixture test (promote, ghi key vào DB, đọc lại) như BAND-14: chứng minh trọn tiêu chí ngay ở đây, đổi lại thêm một module giả trong test.
