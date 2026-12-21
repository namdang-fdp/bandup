# ADR-008 — Dữ liệu hành vi làm bài

Proposed · 2026-12-21 · BAND-4

## Bối cảnh

Domain event nộp bài không thể tái dựng thời gian do dự. Ghi từng phím hoặc phụ thuộc mạng khi nộp làm tăng rủi ro lộ nội dung và mất bài.

## Quyết định

Frontend đệm lô nhỏ, giữ UUID v7 mỗi event qua retry. Analytics kiểm chủ bài và câu qua PracticeApi, giới hạn kích thước và allowlist event_type/payload theo [DDL](../architecture/db/analytics.sql). Gắn user_id từ phiên, received_at từ server, giữ client_ts để sắp thứ tự. Khoá chính id chống trùng. Không thu văn bản gõ, token hay audio. Lỗi telemetry không chặn lưu đáp án.

Sau nộp, kết hợp kết quả với QUESTION_VIEW, OPTION_CHANGE, QUESTION_REVISIT… để tính question_signal theo phiên bản luật. Upsert theo bài, câu và phiên bản. Tính lại khi lô đến muộn, giữ xác nhận của người học. Không dùng client_ts để quyết định hạn thi.

## Hệ quả và kiểm chứng

Tín hiệu có thể thiếu. Không suy đoán khi thiếu mẫu. Test lô trùng, đảo thứ tự, khác chủ và nộp khi offline telemetry. Chốt thời gian lưu và job xoá trước khi thu thật.
