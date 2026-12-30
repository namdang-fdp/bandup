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

## Kết quả diễn tập

Chạy ở máy local với dữ liệu mẫu, AI giả, nginx 1.30.6 và doco-cd 0.140.1 như trên VPS. Trong lúc chuyển luôn có người dùng giả gửi khoảng 400 yêu cầu mỗi giây.

| Thử | Kết quả |
|---|---|
| Từ một stack sang A, qua doco-cd | 0 lỗi trên 33.919 yêu cầu. A phục vụ sau 33 giây, xong sau 45 giây |
| A sang B rồi về A, có người đang nói | 0 lỗi trên khoảng 69.700 yêu cầu. Người đó rớt mạng sau khi chuyển, vào lại đúng bên cũ, nói hết bài và có điểm |
| RAM của các container BandUp | 1.082 MiB lúc thường, cao nhất 2.305 MiB trong lúc chuyển |
| Quay về một stack: revert commit chuyển đổi, rồi theo README | 0 lỗi trên 30.103 yêu cầu |
| Bản mới hỏng: backend, migration của AI, thiếu image, nginx từ chối file | Bên cũ phục vụ tiếp, Discord nhận lý do |
| Giết công cụ ở 7 bước khác nhau, và giết container chờ phòng nói | Lần deploy sau luôn tự sửa và chạy xong |
| Bài Viết mở từ trước, vẫn gõ trong lúc chuyển sang bản có file JS khác | Nộp được, đủ 108 trên 108 từ. 196 file chỉ có ở bản cũ vẫn tải được |
| Phòng học và con hẻm | Socket đóng bằng mã 1012, nối lại sau 0,7 đến 1,1 giây |
| Việc nền | 374 việc, không việc nào chạy hai lần, không việc nào hỏng. Sau khi chuyển, việc chạy mỗi phút có thể chạy lại sớm, cách lần trước 5 đến 31 giây, vì đồng hồ tính từ lúc bên mới nhận việc. Khởi động lại một stack cũng vậy |
| Tab cũ chỉ biết `/ws/speaking` | Bên mới từ chối bằng mã 4003, buổi nói vẫn còn |

Chưa thử: hai bản có code khác nhau thật (các image chỉ khác nhãn, trừ giao diện), tải image từ GHCR, và chạy `cutover.sh` với registry thật.
