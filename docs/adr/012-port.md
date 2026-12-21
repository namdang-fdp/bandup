# ADR-012 — Hướng B — dựng backend sạch rồi port từng module

Accepted (Hướng B) · Proposed (điều kiện chuyển) · 2026-12-21 · BAND-4

## Bối cảnh

Đổi package tại chỗ khó cô lập auth cũ, Hibernate tự tạo bảng và endpoint thiếu kiểm quyền. Viết lại mọi thứ cùng lúc dễ mất hành vi IELTS.

## Quyết định

Owner đã chọn Hướng B ngày 2026-12-21. Sau duyệt BAND-4, chuyển backend cũ sang backend-legacy/ chỉ để đối chiếu. Tạo backend/ mới độc lập, cập nhật đường dẫn CI, compose và build. Không chạy hai hệ ghi chung DB. Giữ backend/AGENTS.md ở cây mới.

Port identity → content → practice → các module còn lại. Trước mỗi lần chuyển lập bảng endpoint cũ, hành vi cần giữ, fixture, API mới và chức năng loại bỏ. Khi chưa đủ dependency, tắt tính năng có phí. Chỉ mở route mới sau test quyền, hợp đồng và parity IELTS.

## Hệ quả và kiểm chứng

Tạm thời có hai cây nguồn. Khi lỗi tắt route và quay về bản v2 tương thích gần nhất. Không mở lại API cũ thiếu phân quyền. Chỉ xoá legacy sau khi owner duyệt bảng đối chiếu và smoke test toàn luồng.
