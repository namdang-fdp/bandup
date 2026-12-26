# SFU giả

Máy chủ video để chạy thử phòng học trên máy, không cần khoá Cloudflare (ADR-014). Nó trả lời
đúng những đường dẫn mà `CloudflareVideoAdapter` gọi, và chuyển tiếng, hình thật giữa các trình duyệt.
Chỉ dùng để thử: không kiểm tra giới hạn, chỉ có Opus và VP8.

```bash
cd tools/fake-sfu && go run . -listen 127.0.0.1:8787 -token fake
```

Rồi chạy Spring với `ROOM_ENABLED=true`, `ROOM_VIDEO_ENABLED=true`, `CLOUDFLARE_SFU_APP_ID=local`,
`CLOUDFLARE_SFU_APP_TOKEN=fake` và `--bandup.video.cloudflare.base-url=http://127.0.0.1:8787/v1`.

`GET /debug` cho biết mỗi kết nối đang gửi và nhận gì, bao nhiêu byte.
