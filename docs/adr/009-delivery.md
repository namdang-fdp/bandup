# ADR-009 — CI trên fork và GitOps qua doco-cd

Proposed · 2026-12-21 · BAND-4

## Bối cảnh

Workflow cũ có thể đẩy latest và SSH deploy từ PR. Đặt compose prod cùng code đơn giản hơn nhưng trao chung quyền thay đổi ứng dụng và cấu hình vận hành.

## Quyết định

**D8** — BAND-8 gỡ check.yaml và deploy.yaml trước BAND-9. Không dùng lại Jenkins, SSH deploy hoặc AWS buildspec.

**D6** — PR chạy gitleaks lịch sử/diff, build, lint và test theo thành phần. Trivy chặn secret và misconfiguration, báo cáo HIGH/CRITICAL ban đầu. Sau khi phân loại tồn đọng, chặn phát hiện HIGH/CRITICAL mới với ngoại lệ có hạn. Job có tên ổn định, quyền tối thiểu. Owner duyệt required checks.

**D2** — Sau merge main xanh, Actions build image và push GHCR. Đề xuất repo deploy private riêng chứa compose prod, .doco-cd.yaml, secret SOPS và digest đã review. Người vận hành mở PR cập nhật digest, CI app không có quyền ghi repo deploy. doco-cd trên VPS lấy cấu hình và giải mã tại đích. Khoá giải mã ở VPS, không vào Git.

## Hệ quả và kiểm chứng

Thêm bước duyệt digest. Xác minh cấu hình doco-cd thực tế bằng staging, kiểm health và log đã che secret. Revert digest nếu schema tương thích, nếu không phải phục hồi dữ liệu theo kế hoạch migration.
