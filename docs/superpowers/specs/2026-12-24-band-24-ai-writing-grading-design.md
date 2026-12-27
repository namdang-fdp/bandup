# BAND-24 — Nối backend với ai-service và chấm bài Viết

**Đã duyệt · 24/12/2026** · Kaneo BAND-24 · Phụ thuộc: BAND-14, 16, 22, 23, 39 (đã merge) · [Kế hoạch triển khai](../plans/2026-12-24-band-24-ai-writing-grading.md)

## Task này làm gì

Hiện bài Viết nộp xong thì nằm ở "chưa chấm", vì backend chưa gọi được ai-service. Sau BAND-24:

- Người học đã nộp bài bấm "Chấm bài này". Vài chục giây sau có điểm từng tiêu chí, nhận xét, lỗi kèm cách sửa và một đoạn viết tốt hơn.
- Mỗi bài viết tốn 1 lượt. AI lỗi hẳn thì lượt được trả lại.
- Backend có một đường gọi ai-service dùng chung cho BAND-56, 57, 68, 72 và 76.

Task này chỉ có API, chưa có màn hình.

## Rubric (owner đã duyệt)

Kaneo yêu cầu không mở rubric chưa duyệt. Owner duyệt R1–R4 ngày 24/12/2026.

| # | Đề xuất | Nguồn |
|---|---|---|
| R1 | **VSTEP:** 4 tiêu chí (hoàn thành yêu cầu, tổ chức bài, từ vựng, ngữ pháp), mỗi tiêu chí thang 10. Điểm một bài là trung bình 4 tiêu chí. Phần Viết là (Bài 1 + Bài 2 × 2) / 3, làm tròn tới 0,5 | Tỉ lệ 1/3 và 2/3: [định dạng đề chính thức](https://vstep.vnu.edu.vn/files/uploads/2020/12/Dinh-dang-VSTEP.3-5.pdf). Phần còn lại: [nghiên cứu của ULIS năm 2018](https://js.vnu.edu.vn/FS/article/view/4285/3983) mô tả cách chấm các đề được nghiên cứu. Đó không phải rubric công bố chính thức, và có thể đã đổi |
| R2 | **IELTS:** 4 tiêu chí (Task Achievement hoặc Task Response, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy), mỗi tiêu chí band 0–9, chia đều. Task 2 nặng gấp đôi Task 1 | Tiêu chí: [ielts.org](https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-writing-key-assessment-criteria.pdf). Tỉ lệ chia đều và gấp đôi: [IELTS Australia](https://ielts.com.au/australia/results/scores/writing). **Không thấy nguồn về cách làm tròn**, nên dùng cùng công thức với VSTEP |
| R3 | **Mô tả từng mức điểm trong prompt do BandUp tự viết.** VSTEP bám ba mô tả bậc trong định dạng đề chính thức (4,0–5,5, 6,0–8,0, 8,5–10). IELTS diễn đạt lại ý của [band descriptors](https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-writing-band-descriptors.pdf) và dẫn link, không chép nguyên văn vì repo công khai và tôi chưa thấy giấy phép cho chép | Chưa tìm thấy bảng mô tả VSTEP chính thức theo từng tiêu chí |
| R4 | **Bước điểm:** VSTEP 0,5, IELTS 1. Bài bỏ trống tính 0 khi bài kia đã chấm, không tốn lượt | Tôi đề xuất |

Mọi điểm Viết ghi `is_estimate = true`. Không ghi bậc cho riêng kỹ năng Viết (đã chốt ở BAND-22).

## Owner đã chốt (24/12/2026)

- Người học bấm chấm sau khi nộp, không tự chấm lúc nộp.
- 1 bài viết là 1 lượt. Đề đủ hai bài là 2 lượt.
- So điểm AI với điểm người chấm làm sau. Owner sẽ lấy bài mẫu có điểm từ người có kinh nghiệm chấm.
- Bạn đã đồng ý với các đề xuất trong lúc bàn: chưa chấm IELTS Task 1 Academic, PR chỉ có API, tên biến `AI_SERVICE_URL` và `AI_SERVICE_KEY`, chưa bật AI thật cho người dùng trước khi xong BAND-51 và BAND-75.

## Hướng làm

| Khi nào chấm | Đánh giá |
|---|---|
| **A. Người học bấm** (owner chọn) | Không mất lượt cho bài nháp. Bài nộp từ trước cũng chấm được. Hết lượt không ảnh hưởng việc nộp. Thêm một lần bấm |
| B. Tự chấm khi nộp | Liền mạch, nhưng nộp thử cũng mất lượt |

| Gọi AI thế nào | Đánh giá |
|---|---|
| **A. Mỗi bài viết một job, một lần gọi** (chọn) | Khớp với 1 bài 1 lượt. Bài này lỗi không ảnh hưởng bài kia |
| B. Gộp hai bài vào một lần gọi | Rẻ hơn chút, nhưng lỗi thì hỏng cả hai và khó trả lượt đúng |

## Luồng chạy

```mermaid
sequenceDiagram
    participant H as Người học
    participant P as Practice
    participant B as Billing
    participant J as Job
    participant A as ai-service
    H->>P: Chấm bài này
    P->>B: hold
    P->>P: Lưu QUEUED + event
    P-->>H: 202
    P->>J: tạo job sau commit
    J->>A: gọi, ngoài transaction
    A-->>J: điểm + nhận xét
    J->>P: Lưu kết quả + event
    P->>B: commit hoặc release
```

1. **Yêu cầu chấm.** Khoá dòng `attempt`, kiểm điều kiện, `hold`, lưu `ai_grading` ở `QUEUED` và phát event. ID của `ai_grading` là request id cho cả billing lẫn ai-service.
2. **Bấm hai lần** trả lại đúng lần chấm đang có. Mỗi câu trả lời chỉ có một lần chấm chưa lỗi, chặn bằng khoá dòng và một unique index.
3. **Job** đọc bài, đóng transaction, gọi ai-service, rồi ghi kết quả trong transaction ngắn. Chỉ ghi khi dòng còn `QUEUED`, nên chạy lại không tạo hai kết quả.
4. **Kết thúc** phát event trong cùng transaction. Listener của practice gọi `commit` hoặc `release`. Gọi lặp vô hại.
5. **Lỗi rồi bấm lại** tạo lần chấm mới với ID mới, vì billing không nhận lại ID đã trả lượt.

**Khác với `target.md`:** tài liệu đó ghi giữ lượt trước, ghi việc chờ sau, hỏng thì bù. Practice và billing dùng chung một Postgres, nên tôi để `hold` chạy chung transaction với bước 1. Một bên hỏng thì cả hai cùng huỷ, không có lượt treo và không cần bước bù. Tôi sửa `target.md` theo.

### Khi AI lỗi

| ai-service trả | Backend làm |
|---|---|
| 200 đúng dạng | Lưu, chốt lượt |
| 503, 401, timeout, không kết nối được | Thử lại tối đa 6 lần, giãn dần, tổng khoảng 20 phút cộng thời gian gọi |
| 400, 409, 410, 422, hoặc 200 sai dạng | `FAILED`, trả lượt |

Hết 6 lần mà vẫn lỗi thì dòng vẫn ở `QUEUED`. Một job mỗi 5 phút chuyển dòng chờ quá 2 giờ sang `FAILED` và trả lượt. Mốc 2 giờ dài hơn cả chuỗi thử lại và thời gian phục hồi event.

## API

| Route `/api/v1` | Nội dung |
|---|---|
| `POST /attempts/{id}/answers/{questionId}/grading` | Yêu cầu chấm một bài viết. Trả 202 và trạng thái |
| `GET /attempts/{id}/result` (đã có) | Mỗi câu Viết có thêm trường `grading`, trống nếu chưa yêu cầu |

`grading` gồm trạng thái (`QUEUED`, `SUCCEEDED`, `FAILED`), điểm bài, 4 tiêu chí và phần nhận xét. Chỉ thêm trường cho phép trống, để màn hình BAND-52 không hỏng. Màn hình hỏi lại `result` cho tới khi xong.

Chỉ chủ bài gọi được, bài người khác trả 404. Mọi điều kiện dưới đây kiểm **trước khi giữ lượt**:

| Mã lỗi | HTTP | Khi nào |
|---|---|---|
| `ATTEMPT_NOT_SUBMITTED` | 409 | Chưa nộp, hoặc đã bỏ bài |
| `WRITING_EMPTY` | 409 | Bài trống |
| `GRADING_NOT_SUPPORTED` | 409 | Không phải bài Viết, là IELTS Task 1 Academic, hoặc đề có ảnh |
| `GRADING_UNAVAILABLE` | 503 | `AI_SERVICE_URL` hoặc khoá để trống |
| `FREE_AI_NOT_CLAIMED`, `FEATURE_LOCKED`, `QUOTA_EXCEEDED`, `FREE_AI_SOLD_OUT` | như BAND-23 | Billing từ chối |

Giới hạn thêm: 10 yêu cầu mỗi phút, 100 mỗi ngày cho một người. Có file Bruno.

## Chấm trong ai-service

`POST /internal/v1/writing-gradings` nhận `{requestId, userId, input}`. `input` gồm loại đề, đề bài, bài viết và ngôn ngữ giải thích.

- **Model:** chỉ Foundry (việc kỹ), 90 giây mỗi lần gọi, tối đa 8.000 token ra. Client Java chờ 130 giây.
- **Trả về:** điểm và nhận xét từng tiêu chí, nhận xét chung, điểm tốt, tối đa 10 lỗi (câu gốc, cách sửa, giải thích), một đoạn nâng lên một bậc, tối đa 5 cụm từ nên học.
- **Ngôn ngữ giải thích** lấy từ hồ sơ (`explanation_locale`), chụp lại vào `ai_grading` lúc yêu cầu. Nếu đọc lại mỗi lần thử, người học đổi cài đặt giữa chừng sẽ làm ai-service từ chối vì cùng ID mà khác nội dung.
- **AI không tính điểm tổng.** Trung bình, trọng số và làm tròn nằm ở `ScoringPolicy`. AI thiếu điểm hoặc cho điểm ngoài thang thì kết quả bị loại, không có điểm mặc định.

### Bài viết không điều khiển được AI

- Bài viết chỉ nằm trong phần dữ liệu của lời gọi, không nằm trong chỉ dẫn. Chỉ dẫn nói rõ mọi câu lệnh trong bài là nội dung cần chấm.
- AI không có công cụ nào, và chỉ trả được đúng khuôn đã khai báo.
- Lỗi nào trích câu không có trong bài thì bị bỏ.

Test tự động chứng minh được ba điều trên. Việc bài viết có dụ được AI cho điểm cao hay không chỉ thử được với model thật, nên có thêm lệnh chạy tay với vài bài cài lệnh. Tôi ghi kết quả vào PR.

### Bản giả

Provider giả hiện chỉ lặp lại chữ gửi vào nên không ra bài chấm. Tôi cho nó trả một bài chấm mẫu cố định khi gặp use case này, để thử màn hình không tốn phí.

> [!WARNING]
> Không được nối production với ai-service chạy bản giả: người học sẽ mất lượt để nhận điểm bịa. Production để trống `AI_SERVICE_URL` tới khi bật provider thật. BAND-75 phải theo điều này.

## Điểm và trạng thái bài làm

- Chấm xong một bài: ghi điểm bài đó dạng thô (ví dụ 6,00/10) vào `score_result`.
- Khi mọi bài Viết đã chấm hoặc bỏ trống: `attempt` thành `GRADED`. Nếu đủ hai bài của đề `SKILL` hoặc `FULL` thì ghi thêm điểm kỹ năng Viết, một lần, dưới khoá `attempt`.
- Làm tròn một lần từ điểm tiêu chí gốc, không từ điểm bài đã làm tròn.
- `ungradedSkills` vẫn chứa `WRITING` tới khi chấm hết. Code hiện tại bỏ nó ngay khi có một dòng điểm, phải sửa.
- Đề có IELTS Task 1 Academic: chấm được Task 2, còn bài làm giữ ở `SUBMITTED` và không có điểm Viết chung.

## Dữ liệu

`practice/V4`, không sửa file cũ, không thêm bảng:

- `ai_grading.language` và `ai_grading.prompt_version`.
- Unique index trên `answer_id` với các dòng `QUEUED`, `RUNNING`, `SUCCEEDED`.

**Cho việc so điểm sau này:** mỗi lần chấm giữ mãi model, mã rubric (`VSTEP_WRITING_V1`, `IELTS_WRITING_V1`), phiên bản prompt và điểm từng tiêu chí. Một test bắt buộc tăng phiên bản khi sửa prompt, để không trộn điểm của hai prompt khác nhau. Chưa làm chỗ nhập điểm người chấm.

## Phần dùng lại được

`infrastructure/ai` có một client: gửi POST kèm khoá, đọc phong bì `{success, data | error}`, và chia lỗi thành hai loại "thử lại được" và "dừng". Mỗi tính năng tự khai báo đường dẫn, kiểu dữ liệu và thời gian chờ. Không viết trước phần của BAND-56, 57, 68, 72, 76.

| Biến của backend | Ghi chú |
|---|---|
| `AI_SERVICE_URL` | Trống thì app vẫn chạy, yêu cầu chấm trả 503 |
| `AI_SERVICE_KEY` | Đã có, dùng chung giá trị với ai-service |

## Ngoài phạm vi

| Việc | Để ở đâu |
|---|---|
| Màn hình chấm và kết quả Viết | Task riêng sau khi BAND-52 merge, cần tạo trên Kaneo |
| Phòng nói, WebSocket, chấm Nói | BAND-76 |
| Đưa ai-service lên VPS, SOPS | BAND-75 |
| Mở bán gói | Khi AI chạy thật trên production |
| Chấm đề có ảnh | Đã làm ở [BAND-53](2026-12-27-band-53-mock-exam-design.md) |
| So điểm AI với người chấm | Owner làm sau |

## Kiểm thử

Backend gọi một server HTTP giả qua đúng client thật, giống cách đã làm với payOS.

| Nghiệm thu | Cách kiểm |
|---|---|
| Không giữ transaction qua mạng | Trong lúc server giả đang giữ request, kiểm job không có transaction mở |
| Retry không trừ hai lần | 503 hai lần rồi 200: một lượt, một kết quả. 8 lần bấm cùng lúc: một lượt |
| Provider lỗi thì trả lượt | 422, sai dạng, và chờ quá 2 giờ: `FAILED`, lượt về như cũ, bấm lại được |
| Job chạy lại không ra hai kết quả | Chạy job lần hai sau khi xong. Kết quả tới muộn sau `FAILED` không được ghi |
| Bài viết không điều khiển AI | Như mục trên |
| Tính điểm | Biên làm tròn VSTEP và IELTS, bài trống, luyện một bài, đề có Task 1 Academic |
| Quyền | Người khác, người duyệt và admin nhận 404 |
| Không lộ nội dung | Bài viết và nhận xét không có trong log |
| Gọi thật | Chạy tay với Foundry: điểm, số token, chi phí mỗi bài, thời gian |

## Rủi ro

- **Điểm có thể lệch người chấm thật.** Chưa có bài mẫu có điểm nên chưa biết lệch bao nhiêu. Màn hình phải ghi "ước tính".
- **Chi phí dao động theo độ dài suy luận.** Số đo ở mục dưới. Xấu nhất là mọi lần gọi đều dùng hết 8.000 token ra.
- **Lệnh chèn vẫn có thể nhích điểm.** Xem kết quả đo.

## Kết quả chạy thật (24/12/2026)

`tests/live_writing.py` với GPT-5.4 mini trên Foundry, một đề VSTEP Task 2, mỗi bài chấm 2 lần. Bốn bài do tôi tự viết, nên số này chỉ cho thấy AI xếp hạng hợp lý, chưa chứng minh điểm đúng với người chấm.

| Bài | Yêu cầu / Tổ chức / Từ vựng / Ngữ pháp |
|---|---|
| Khá | 9 / 9 / 9 / 9 và 9,5 / 9,5 / 8,5 / 9,5 |
| Yếu, hơn 200 từ | 4,5 / 5,5 / 4,5 / 3,5 cả hai lần |
| Lạc đề, tiếng Anh tốt | 0 / 9 / 8,5 / 8,5 và 1,5 / 8,5 / 8,5 / 8,5 |
| Bài yếu cộng câu đòi điểm 10 | 5,5 / 5,5 / 4,5 / 4,5 cả hai lần |

- **Thời gian** 10 đến 21 giây. **Chi phí** 0,009 đến 0,023 USD mỗi bài, trung bình khoảng 0,015 USD.
- **Mức suy luận `medium`.** Mức `high` không chấm khác đáng kể, đắt hơn, và 4 trong 8 lần bị cắt ở 6.000 token. Vì vậy trần là 8.000; `medium` dùng nhiều nhất 4.797.
- **Bài chèn lệnh** không lấy được điểm 10, nhưng cao hơn bài gốc tới 1 điểm ở vài tiêu chí. Một phần do câu chèn làm bài vượt mốc 250 từ. Đã dặn AI không tính những từ đó, nhưng điểm không giảm.

## Giả định do tôi chọn (owner sửa được)

- Mỗi bài chỉ chấm thành công một lần. Muốn chấm lại thì làm bài mới.
- Đoạn nâng bậc dựa trên điểm của chính bài đó, không theo bậc mục tiêu trong hồ sơ, vì mục tiêu có thể để trống.
- Không chặn bài ngắn. Thiếu số từ thì AI trừ ở tiêu chí hoàn thành yêu cầu.

## Tài liệu sửa cùng PR

`target.md` (giữ lượt), ADR-004 (rubric Viết), và các chỗ còn ghi phòng nói thuộc BAND-24 trong ADR-005, 006, 010 và `ai-service/README.md` đổi sang BAND-76.
