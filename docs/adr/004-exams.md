# ADR-004 — Adapter IELTS và VSTEP

Đề thi **Accepted** (BAND-20) · Tính điểm Nghe/Đọc **Accepted** (BAND-22) · Rubric Viết **Accepted** (BAND-24) · Rubric Nói **Accepted** (BAND-76) · 2026-12-21 · BAND-4

## Bối cảnh

Áp công thức band IELTS cho mọi đề làm sai kết quả VSTEP. Tách đôi toàn bộ luồng làm bài sẽ nhân đôi xử lý lưu và nộp.

## Quyết định

Chọn adapter theo loại thi trong content.catalog, kiểm part_code, question_type và cấu trúc test → section → question_group → question khi xuất bản. Đề sửa tạo phiên bản mới. API làm bài giấu đáp án. API nội bộ chỉ cung cấp khoá chấm cho practice.scoring. Practice chọn ScoringPolicy và rubric có phiên bản theo kỳ thi, kỹ năng. Từ chối loại chưa hỗ trợ.

**Đã duyệt ở BAND-20** — adapter, kiểm khi xuất bản, phiên bản và giấu đáp án. Bản nháp được phép dở dang, luật chỉ chặn lúc xuất bản. Bản cũ chuyển ARCHIVED khi bản mới ra, vẫn đọc được theo ID. Người học chỉ nhận nội dung đề sau khi bắt đầu làm bài. Chi tiết ở [spec BAND-20](../superpowers/specs/2026-12-23-band-20-content-catalog-design.md).

**Đã duyệt ở BAND-21** — Đề phải qua chờ duyệt mới xuất bản được, và người đăng không xuất bản được đề của mình. Owner đổi ngày 25/12/2026: riêng admin được tự xuất bản đề của mình ([spec Nguồn đề](../superpowers/specs/2026-12-25-epic-exam-sources-design.md), Q9). Luật kỳ thi kiểm lúc gửi duyệt và kiểm lại lúc xuất bản. Đề đã xuất bản chỉ gỡ (ARCHIVED), không xoá. Chi tiết ở [spec BAND-21](../superpowers/specs/2026-12-23-band-21-content-admin-design.md).

**Đã duyệt ở BAND-22** — Tính điểm Nghe/Đọc:

- Lưu raw_score, max_score, scaled_score, scale, is_estimate và scoring_policy (`IELTS_V1`, `VSTEP_V1`). Đổi công thức là thêm mã mới, điểm cũ giữ nguyên.
- IELTS: Nghe và Đọc Academic có bảng riêng. ielts.org chỉ công bố mốc trung bình cho band 5 đến 8, các mốc khác là ước tính.
- VSTEP: số câu đúng / tổng × 10, làm tròn tới 0,5, điểm giữa làm tròn lên. Không tìm thấy công thức chính thức nên luôn ghi là ước tính.
- Điểm quy đổi chỉ có khi làm đủ các phần của kỹ năng. Luyện từng phần chỉ có điểm thô.
- Bậc VSTEP chỉ xét từ trung bình bốn kỹ năng, không ghi cho từng kỹ năng.
- Đề đã gỡ (ARCHIVED) không nhận bài mới. Bài đang làm vẫn lưu, nộp và xem lại được theo đúng phiên bản đã làm.

Bảng điểm và nguồn ở [spec BAND-22](../superpowers/specs/2026-12-23-band-22-practice-attempt-design.md).

**Đã duyệt ở BAND-24** — Rubric Viết:

- Bốn tiêu chí bằng nhau: hoàn thành yêu cầu, tổ chức bài, từ vựng, ngữ pháp. AI chỉ cho điểm từng tiêu chí, `ScoringPolicy` tính phần còn lại.
- VSTEP (`VSTEP_WRITING_V1`): thang 0 đến 10, bước 0,5. IELTS (`IELTS_WRITING_V1`): band 0 đến 9, bước 1.
- Điểm kỹ năng là (Task 1 + 2 × Task 2) / 3, làm tròn một lần tới 0,5 từ điểm tiêu chí gốc. Chỉ có khi làm đủ hai bài.
- Bài bỏ trống tính 0 và không mất lượt. IELTS Task 1 Academic chấm kèm hình của đề từ BAND-53, đề thiếu hình thì không chấm.
- Luôn ghi là ước tính. Mỗi lần chấm lưu rubric, phiên bản prompt và model để sau này so với người chấm.

Mô tả các mức điểm và nguồn ở [spec BAND-24](../superpowers/specs/2026-12-24-band-24-ai-writing-grading-design.md).

**Đề xuất ở BAND-95, chờ owner duyệt** — Bài kiểm tra đầu vào tính như VSTEP (tỉ lệ đúng × 10, làm tròn 0,5) nhưng mang mã riêng `VSTEP_PLACEMENT_V1`, vì đề ngắn và trộn mức khó. Đây là ngoại lệ duy nhất của luật "luyện từng phần chỉ có điểm thô", chỉ dùng làm điểm xuất phát. Điểm IELTS và VSTEP không quy đổi qua lại. Chi tiết ở [spec BAND-95](../superpowers/specs/2026-12-25-band-95-placement-design.md).

**Đã duyệt ở BAND-76** (owner, 26/12/2026) — Rubric Nói:

- VSTEP (`VSTEP_SPEAKING_V1`): ngữ pháp, từ vựng, phát âm, độ trôi chảy, nội dung và tổ chức ý. Thang 0 đến 10, bước 0,5. IELTS (`IELTS_SPEAKING_V1`): bốn tiêu chí công bố, band 0 đến 9, bước 1.
- Các tiêu chí bằng nhau, làm tròn một lần tới 0,5. Phát âm tính từ số đo của Azure bằng bảng cố định trong Spring, AI không cho điểm phần này.
- Chấm tự chạy khi buổi nói kết thúc. Luôn ghi là ước tính. Không xét bậc VSTEP từ riêng kỹ năng Nói.

Mô tả các mức ở [bản tiêu chí](../superpowers/specs/2026-12-26-band-76-speaking-rubric.md).

## Hệ quả và kiểm chứng

Cần fixture hồi quy IELTS và kiểm biên dưới 4, B1 từ 4, B2 từ 6, C1 từ 8,5. Nộp lại sau khi đề đổi vẫn dùng đúng phiên bản.
