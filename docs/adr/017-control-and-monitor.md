# ADR-017: Module `control` và `monitor`

Accepted · 2026-12-27 · BAND-104, BAND-98

## Bối cảnh

Owner quản lý BandUp qua web: bật tắt tính năng theo từng người, đặt trần tiền, xem ai đang dùng, nhận cảnh báo. Mọi module đều phải hỏi công tắc, kể cả `identity` và `billing`. Ngược lại, số liệu vận hành cần nhìn được mọi thứ. Một module không thể vừa nằm dưới cùng vừa nằm trên cùng.

## Quyết định

**`control` nằm dưới cùng**, giữ những gì admin quyết định: mức của tính năng, người được chọn, hạn mức, thông báo toàn web, lịch sử thao tác. Nó chỉ biết mã người dùng và không gọi module nào. Module khác hỏi qua `ControlApi`, đọc thẳng database, không cache; đọc lỗi thì request lỗi, nên tính năng đóng.

**`monitor` nằm trên cùng**, giữ những gì hệ thống quan sát được: lượt xem trang, số liệu route, lỗi, cảnh báo. Không module nào phụ thuộc vào nó.

**`monitor` không gom số của module khác.** Doanh thu nằm ở `billing`, GB cuộc gọi ở `room`, và web ghép các API đó thành một trang. `monitor` chỉ hỏi vài con số qua `api` để so với ngưỡng cảnh báo.

`common` ghi log mỗi lượt gọi và báo cho `monitor` qua interface `RequestObserver`, giống cách `SessionAuthenticator` làm với `identity`. `infrastructure/ai` hỏi trần tiền qua `AiGate` theo cùng cách.

## Hệ quả và kiểm chứng

- Mọi tầng cũ tăng một bậc. `ArchitectureRulesTest` giữ thứ tự.
- Công tắc chặn lúc nhận việc. Job đã nhận chạy tới cùng, nên tắt tính năng không làm mất bài hay lượt.
- Biến môi trường chỉ là giá trị của lần chạy đầu. Đổi biến sau đó không có tác dụng, phải đổi trên web.
- Hai schema mới phải có trước khi migration chạy trên server đã có dữ liệu: xem `deploy/README.md`.
