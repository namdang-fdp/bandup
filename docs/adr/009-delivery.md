# ADR-009 — CI trên fork và GitOps qua doco-cd

D2 Accepted · 2026-12-22 · BAND-31. D9 Accepted · 2026-12-30 · BAND-133. D6 Proposed · 2026-12-21 · BAND-4

## Bối cảnh

Workflow cũ có thể đẩy latest và SSH deploy từ PR. Đặt compose prod cùng code đơn giản hơn nhưng trao chung quyền thay đổi ứng dụng và cấu hình vận hành.

## Quyết định

**D8** — BAND-8 gỡ check.yaml và deploy.yaml trước BAND-9. Không dùng lại Jenkins, SSH deploy hoặc AWS buildspec.

**D6** — PR chạy gitleaks lịch sử/diff, build, lint và test theo thành phần. Trivy chặn secret và misconfiguration, báo cáo HIGH/CRITICAL ban đầu. Sau khi phân loại tồn đọng, chặn phát hiện HIGH/CRITICAL mới với ngoại lệ có hạn. Job có tên ổn định, quyền tối thiểu. Owner duyệt required checks.

**D2** — Sau merge main xanh, Actions build image có đổi code, gắn lại tag cho image còn lại và push GHCR (public). Từ BAND-132, main không chạy lại test nếu PR đã xanh trên đúng cây file đó, xem [deploy/README](../../deploy/README.md#what-ci-does-not-repeat). ai-service vào cùng bản phát hành từ BAND-75, lỗi của nó không chặn ba app kia. Compose prod, secret SOPS và digest nằm trong [deploy/](../../deploy/README.md) của repo này, không tạo repo deploy riêng. Chỉ `.doco-cd.yaml` nằm ở gốc. Bot phát hành mở PR cập nhật digest, owner merge. `GITHUB_TOKEN` của CI không có quyền ghi code, khoá của bot chỉ job chạy từ main đọc được. doco-cd trên VPS lấy cấu hình và giải mã tại đích. Khoá giải mã không vào Git hay CI. Chi tiết trong [thiết kế BAND-31](../superpowers/specs/2026-12-22-band-31-ghcr-gitops-design.md).

**D9** — Deploy không gián đoạn bằng hai bên `a` và `b` ([thiết kế](../superpowers/specs/2026-12-30-band-133-zero-downtime-design.md)). `compose.prod.yaml` còn một dịch vụ chạy một lần, `bandup-deployer`: bật bên không phục vụ, đợi khoẻ, chuyển nginx, rồi để bên cũ làm nốt buổi nói. Chuyển xong thì ở lại bên mới. Bên nào phục vụ được ghi ở `platform.deployment`. Đồng hồ và việc nền chỉ chạy ở một bên. Công cụ có `docker.sock`, ngang quyền root như doco-cd, và `check.sh` chỉ cho riêng nó. Có hiệu lực khi owner chạy `deploy/cutover.sh`.

## Hệ quả và kiểm chứng

Hai phiên bản dùng chung database trong lúc chuyển và sau khi revert, nên migration chỉ được thêm, API nội bộ tương thích lùi một bản. CI tìm `DROP` và `RENAME`.


Thêm bước duyệt digest. Repo public nên bản mã của secret nằm công khai trong lịch sử Git, lộ khoá thì phải đổi mọi secret. Kiểm digest, health, rollback và log đã che secret trên VPS ở BAND-32. Revert digest là quay lại được, trừ migration có ghi `breaking-ok`.
