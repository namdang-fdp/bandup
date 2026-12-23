# ADR-004 — Adapter IELTS và VSTEP

Đề thi **Accepted** (BAND-20) · Tính điểm **Proposed** (BAND-22) · 2026-12-21 · BAND-4

## Bối cảnh

Áp công thức band IELTS cho mọi đề làm sai kết quả VSTEP. Tách đôi toàn bộ luồng làm bài sẽ nhân đôi xử lý lưu và nộp.

## Quyết định

Chọn adapter theo loại thi trong content.catalog, kiểm part_code, question_type và cấu trúc test → section → question_group → question khi xuất bản. Đề sửa tạo phiên bản mới. API làm bài giấu đáp án. API nội bộ chỉ cung cấp khoá chấm cho practice.scoring. Practice chọn ScoringPolicy và rubric có phiên bản theo kỳ thi, kỹ năng. Từ chối loại chưa hỗ trợ.

**Đã duyệt ở BAND-20** — adapter, kiểm khi xuất bản, phiên bản và giấu đáp án. Bản nháp được phép dở dang, luật chỉ chặn lúc xuất bản. Bản cũ chuyển ARCHIVED khi bản mới ra, vẫn đọc được theo ID. Người học chỉ nhận nội dung đề sau khi bắt đầu làm bài. Chi tiết ở [spec BAND-20](../superpowers/specs/2026-12-23-band-20-content-catalog-design.md).

**Đã duyệt ở BAND-21** — Đề phải qua chờ duyệt mới xuất bản được, và người đăng không xuất bản được đề của mình. Luật kỳ thi kiểm lúc gửi duyệt và kiểm lại lúc xuất bản. Đề đã xuất bản chỉ gỡ (ARCHIVED), không xoá. Chi tiết ở [spec BAND-21](../superpowers/specs/2026-12-23-band-21-content-admin-design.md).

**Còn chờ duyệt** — phần tính điểm dưới đây và ScoringPolicy.

Lưu raw_score, max_score, scaled_score, scale, level, is_estimate và scoring_policy. IELTS giữ band 9. VSTEP theo [thiết kế §2](../superpowers/specs/2026-12-19-bandup-v2-vstep-design.md), thang 10, làm tròn từng kỹ năng và trung bình tới 0,5. Đánh dấu ước lượng khi thiếu bảng quy đổi chính thức. Không tự đặt trọng số rubric chưa duyệt.

## Hệ quả và kiểm chứng

Cần fixture hồi quy IELTS và kiểm biên dưới 4, B1 từ 4, B2 từ 6, C1 từ 8,5. Nộp lại sau khi đề đổi vẫn dùng đúng phiên bản.
