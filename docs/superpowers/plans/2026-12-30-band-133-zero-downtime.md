# BAND-133: kế hoạch

Theo [thiết kế](../specs/2026-12-30-band-133-zero-downtime-design.md). Số đo cuối cùng nằm trong PR.

## Đã thử trước khi viết code

| Câu hỏi | Kết quả |
|---|---|
| nginx có giữ WebSocket khi reload? | Có. Socket mở ở A vẫn trả lời sau 5 lần reload, socket mới vào B |
| Reload có làm rơi request? | 2 trên 3.780 `POST` qua 8 lần, vì nginx đóng kết nối đang rảnh. Thêm `keepalive_min_timeout 5s`: 0 trên 21.381 qua 20 lần |
| doco-cd có chờ dịch vụ một lần? | Có, với nhãn `cd.doco.deployment.one_shot`. Mã thoát 1 là deploy hỏng |
| Quá `timeout`? | doco-cd **giết** công cụ và chạy lại. `timeout` phải dài hơn lần chờ buổi nói, và công cụ phải chạy lại được từ mọi bước |
| Dịch vụ cũ biến mất khỏi Compose? | `remove_orphans: false` thì doco-cd để yên, công cụ tự tắt chúng |

## Thứ tự

1. Backend: bảng `platform.deployment`, chế độ chờ, việc nền chỉ chạy ở bên phục vụ, socket đóng bằng mã 1012.
2. Buổi nói: cột `side`, đường dẫn trong vé, khoá Azure miễn phí, ai hỏi database bên nào đang phục vụ.
3. auth và ai: migration có `lock_timeout`, bản cũ chạy được trên schema mới hơn.
4. Giao diện: đi theo đường dẫn trong vé, giữ file JS của bản trước.
5. `deploy/`: Compose của một bên, công cụ deploy, `check.sh`, bot release, kiểm tra migration.
6. Diễn tập ở máy local, rồi tài liệu và PR.

## Chỗ code khác thiết kế

- `compose.prod.yaml` **không** đổi trong PR này. Image của công cụ chưa có digest trước khi `main` build nó, và merge là doco-cd deploy ngay. `deploy/cutover.sh` tạo commit chuyển đổi sau đó.
- Bên đầu tiên thay stack hiện nay. Stack đó không phải A hay B, nên cột `serving` trống cho tới lần chuyển đầu.
