# BAND-76 — Tiêu chí chấm Nói

**Owner duyệt bộ tiêu chí · 26/12/2026** · Mã: `VSTEP_SPEAKING_V1`, `IELTS_SPEAKING_V1` · [Thiết kế phòng nói](2026-12-26-band-76-speaking-room-design.md)

Mọi điểm là **ước tính**. Chưa so với giám khảo thật. Mô tả từng mức do BandUp tự viết để AI bám theo, không phải bản chính thức.

## Ai chấm phần nào

| Tiêu chí | Người chấm | Dựa vào |
|---|---|---|
| Phát âm | Công thức cố định trong Spring | Điểm chính xác của Azure theo từng từ |
| Độ trôi chảy | AI | Bản chép lời, từ mỗi phút, số lần ngừng quá 1 giây, số tiếng ậm ừ |
| Các tiêu chí còn lại | AI | Bản chép lời và câu hỏi |

AI không nghe được giọng nên không cho điểm phát âm. Nó chỉ viết nhận xét từ danh sách từ bị sai.

## VSTEP: thang 10, bước 0,5

| Tiêu chí | Dưới 4 | 4–5,5 (B1) | 6–8 (B2) | 8,5–10 (C1) |
|---|---|---|---|---|
| **Ngữ pháp** | Cụm từ rời, lỗi làm khó hiểu | Câu đơn đúng là chính, câu phức hay sai | Có nhiều kiểu câu, còn lỗi nhưng không gây hiểu nhầm | Câu phức linh hoạt, lỗi hiếm |
| **Từ vựng** | Không đủ để trả lời | Đủ cho chuyện quen thuộc, lặp từ, diễn đạt vòng | Đủ rộng cho đa số chủ đề, đôi khi dùng sai kết hợp từ | Rộng, chính xác, có thành ngữ và sắc thái |
| **Độ trôi chảy** | Ngừng gần như mỗi câu | Nói được liền nhưng hay ngừng để tìm từ | Nhịp khá đều, ít khi ngừng lâu | Tự nhiên, chỉ ngừng để nghĩ ý |
| **Nội dung và tổ chức ý** | Không đúng câu hỏi, hoặc một ý không giải thích | Đúng câu hỏi, có ý và lý do đơn giản, nối bằng and, but, because | Lập luận rõ, có ví dụ, so sánh được các lựa chọn | Phát triển ý đầy đủ, mạch lạc, nối ý khéo |

Ba khoảng điểm và bậc theo [trang điểm của ULIS](https://vstep.vnu.edu.vn/scores-levels/). Năm tiêu chí theo tài liệu của ULIS. ULIS không công bố trọng số, nên BandUp chia đều.

## IELTS: band 0–9, bước 1

| Tiêu chí | Band 4 | Band 5 | Band 6 | Band 7 | Band 8–9 |
|---|---|---|---|---|---|
| **Fluency and coherence** | Ngừng lâu, nối ý đơn giản | Nói được nhưng lặp, tự sửa, dùng từ nối quá tay | Nói dài được, đôi khi mất mạch | Nói dài không gắng sức, từ nối đa dạng | Trôi chảy, chỉ ngừng vì ý |
| **Lexical resource** | Chỉ chủ đề quen, sai từ nhiều | Đủ nói nhưng ít linh hoạt | Bàn được dài, diễn đạt lại được | Có từ ít gặp và thành ngữ, đôi chỗ chưa đúng | Rộng, chính xác, tự nhiên |
| **Grammatical range and accuracy** | Câu đơn đúng, ít câu phụ | Câu đơn khá đúng, câu phức hay sai | Pha câu đơn và phức, lỗi không cản hiểu | Nhiều câu không lỗi | Đa dạng, hầu hết không lỗi |

Diễn đạt lại ý của band descriptors công khai, tìm được từ [trang của IELTS](https://ielts.org/news-and-insights/demystifying-the-ielts-speaking-test), không chép nguyên văn. Bốn tiêu chí [chia đều 25%](https://takeielts.britishcouncil.org/what-is-ielts/how-it-works/test-format/speaking).

## Đổi điểm phát âm

Lấy trung bình điểm chính xác của mọi từ đã nói, rồi nội suy thẳng giữa các mốc và làm tròn về bước điểm của kỳ thi.

| Azure (0–100) | VSTEP | IELTS |
|---|---|---|
| 0 | 0 | 0 |
| 50 | 2 | 3 |
| 65 | 4 | 5 |
| 80 | 6 | 6 |
| 90 | 8,5 | 7 |
| 95 | 9,5 | 8 |
| 99 | 10 | 9 |

> [!NOTE]
> Bảng này là phỏng đoán của BandUp. Khi có bài mẫu do giám khảo chấm thì sửa bảng và tăng mã thành `V2`. Điểm cũ giữ nguyên ý nghĩa.

## Điểm chung

- Trung bình các tiêu chí, làm tròn một lần tới 0,5. Điểm giữa làm tròn lên.
- Không nói gì trong cả buổi thì không chấm và lượt được trả.
- Nói dưới 30 từ cả buổi thì vẫn chấm, kèm lời nhắc là bài quá ngắn để điểm đáng tin.
- Chỉ nói một hoặc hai phần thì ghi rõ là điểm của phần đã nói.
