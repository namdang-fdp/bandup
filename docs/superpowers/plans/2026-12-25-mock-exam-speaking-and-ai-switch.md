# Thi thử, phòng nói và bật AI: giao việc

**Owner cho làm · 25/12/2026.** Ba ticket cuối mà trang chủ còn chờ. Cả ba tách từ `feature/band-78-ui-feedback` (đã có BAND-80 và BAND-81).

| Task | Nhánh | Được sửa | Migration | Bruno | Cổng |
|---|---|---|---|---|---|
| [BAND-53](#band-53) · Phòng thi thử | `feature/band-53-mock-exam` | `modules/practice/{attempt,scoring}/**`, `frontend/src/features/practice/**`, route thi thử | `practice` V7 | 380–399 | 353xx |
| [BAND-76](#band-76) · Phòng nói | `feature/band-76-speaking-room` | `ai-service/**`, phần nói mới trong `modules/practice/**`, `frontend/src/features/speaking/**`, route phòng nói, route WebSocket ở proxy | `practice` V8 | 400–419 | 376xx |
| [BAND-84](#band-84) · Bật AI | `feature/band-84-turn-ai-on` | `/privacy`, `deploy/**`, spec và ADR liên quan | không có | không có | 384xx |

Test, Bruno, tài liệu kiến trúc và chữ của phần mình thì được sửa kèm.

## Luật chung

Theo [Luật chung của đợt 1](2026-12-25-learner-personalisation.md#luật-chung-cho-mọi-worktree) và [của đợt 2](2026-12-25-learner-personalisation-wave-2.md#luật-chung), trừ các điểm sau:

1. **Làm một mạch: spec ngắn, plan, code, tự kiểm.** Không dừng chờ duyệt spec, vì owner audit một lần ở cuối. Câu nào mô tả ticket ghi "cần chốt" thì chọn phương án an toàn nhất, ghi lý do và cách đổi vào mục "Chờ owner audit" ở đầu spec.
2. **Phần cần owner cho phép thì làm tới sát rồi để tắt**, không tự quyết thay: rubric Nói, gọi AI thật, mọi thay đổi trên production.
3. Commit ở máy rồi dừng. Không push, không mở PR, không merge.
4. BAND-53 gộp trước BAND-76. BAND-76 không sửa màn làm bài của `features/practice`; cần gì ở đó thì ghi vào báo cáo.

## BAND-53

Mô tả và nghiệm thu trong ticket. Bản vẽ: `design/screens/Exam*.dc.html`.

**Có sẵn:** `AttemptMode.MOCK_EXAM`, bảng `practice.mock_exam_run` (phần hiện tại, hạn của phần, `audio_played`), chấm Nghe và Đọc, chấm Viết bằng AI (BAND-24, màn hình ở BAND-80), nghe chép và transcript (BAND-85).

**Đề xuất cho câu còn mở**
- Thi Nghe, Đọc, Viết ngay. Phần Nói để chỗ, nói rõ "chưa có" và không tính điểm chung cả kỳ thi khi thiếu.
- Rớt mạng hay tải lại trang: giờ vẫn chạy, audio tiếp từ vị trí theo đồng hồ của server, không phát lại từ đầu.
- Giờ từng phần lấy từ nguồn chính thức, ghi link vào spec.

**Phải chặn:** đề đang thi thử không mở được nghe chép, transcript và đáp án qua bất kỳ API nào, cho tới khi nộp.

**Để sẵn cho trang chủ:** component thẻ "Lần thi thử gần nhất" (điểm từng kỹ năng, ngày thi, link kết quả, trạng thái trống có nút vào thi). Lane BAND-78 gắn vào bento, dùng `components/tile.tsx`.

## BAND-76

Mô tả và nghiệm thu trong ticket. Bản vẽ: `SpeakingSetup`, `SpeakingRoom`, `SpeakingResult`, `ExamSpeaking`.

**Có sẵn:** `practice.speaking_session`, `ai_grading.kind = SPEAKING`, `BillingApi.SPEAKING_LIVE` và `SPEAKING_TRIAL`, STT và TTS của Azure trong `ai-service`, thu âm trong trình duyệt và chấm phát âm (BAND-90), bộ lọc chèn lệnh (BAND-81, bắt buộc dùng cho lời đã chuyển thành chữ).

**Ba điều ticket ghi cần owner quyết**
- **D7 của ADR-002** (vé dùng một lần, 30 giây): code theo đúng đề xuất trong ADR, để trạng thái Proposed cho owner duyệt lúc audit.
- **Role DB của ai-service (ADR-010):** viết phần so sánh và đề xuất. Không đổi role.
- **Rubric Nói (ADR-004):** soạn bản nháp từ nguồn chính thức. Chấm điểm Nói nằm sau một biến cấu hình, **mặc định tắt**. Khi tắt, người học vẫn có hội thoại, bản ghi lời và nhận xét không điểm. Không chép trọng số chưa duyệt vào ADR như đã chốt.

**Chỉ chạy với `AI_PROVIDER=fake`.** Đo RSS và số kết nối với provider giả, ghi số liệu cho BAND-32. Route `/ws/speaking` chỉ thêm ở compose máy; phần cho production viết thành đề xuất trong spec.

**Để sẵn cho trang chủ:** điểm Nói đi vào cùng đường với ba kỹ năng kia (`AttemptSubmittedEvent`, điểm quy đổi), để thẻ "Điểm gần nhất" tự hiện. Chỉ có khi chấm điểm được bật.

## BAND-84

Mô tả và nghiệm thu trong ticket. Đây là bước đưa bài của người học thật tới AI, nên **agent chỉ chuẩn bị, không bật**.

1. **Chữ `/privacy`** vi và en cho mọi thứ sẽ chạy: chấm Viết (BAND-24, 80), biến ý thành câu (BAND-82), nói theo (BAND-90) và phòng nói nếu đã có. Đọc code để ghi đúng bên nào nhận dữ liệu gì và giữ bao lâu, ở ai-service và ở backend. Đoạn chờ trong spec BAND-51 đã cũ.
2. **Hai nhánh riêng.** Chữ `/privacy` ở `feature/band-84-turn-ai-on`. Thay đổi `deploy/compose.prod.yaml` để ở nhánh `feature/band-84-enable-backend` tách từ nhánh trên. **Nhánh thứ hai không được gộp vào lane BAND-78 hay `main`** trước khi trang mới đã chạy trên production: merge file compose có hiệu lực sau khoảng 1 phút.
3. **Checklist bật và tắt nhanh** trong `deploy/README.md`, gồm các việc chỉ owner làm được: đổi `CLOUDFLARE_AI_API_TOKEN` và `AI_ALERT_WEBHOOK_URL`, xác nhận Zero Data Retention của Groq, cho phép một lượt chấm thật.
4. **Kiểm đường lấy lượt AI.** Backend trả `FREE_AI_NOT_CLAIMED` khi chưa nhận lượt miễn phí. Màn hình nhận lượt thuộc BAND-62, chưa làm. Ghi rõ người học thật sẽ thấy gì lúc bật, kèm phương án nhỏ nhất.

Không SSH, không deploy, không đọc `.env.prod`, không gọi AI thật.
