# BAND-39 — Nối ai-service với Microsoft Foundry và Azure Speech

Trạng thái: **owner đã duyệt theo đề xuất** (2026-12-23, Q1–Q6) · 2026-12-23 · Task: BAND-39 · Phụ thuộc: BAND-16 (xong) · Cần trước khi bật chấm AI thật ở BAND-24

## Mục đích

BAND-16 đã dựng khung gọi AI: chống trùng, đổi model khi lỗi, sổ chi phí. Khung đó mới chạy với provider giả. Task này cắm ba dịch vụ thật vào khung: **LLM** (gpt-5.4 mini trên Foundry), **nghe** (giọng thành chữ, kèm chấm phát âm) và **đọc** (chữ thành giọng). Mỗi lần gọi có dòng chi phí theo giá thật, và owner nhận được cảnh báo khi chi phí tháng vượt ngưỡng.

Sau task này người học chưa thấy gì mới. Chấm Viết, chấm Nói và phòng nói vẫn thuộc các task sau.

## Phạm vi

1. Adapter LLM cho Foundry, có JSON schema.
2. Interface và adapter nghe, đọc cho Azure Speech, kèm bản giả để BAND-24 chạy không tốn phí (Q1).
3. Giá thật trong `ai_cost.price`, thêm giá token cache.
4. Cảnh báo khi tổng tháng vượt ngưỡng.
5. Cấu hình `AI_PROVIDER=azure`, test bằng server giả, và một lệnh kiểm tra thật chạy tay.

## Ngoài phạm vi

- Prompt, rubric, chấm điểm, OCR, sinh đề, endpoint nghiệp vụ, WebSocket phòng nói.
- Nghe trực tiếp trong lúc người học đang nói. Bản đầu nhận trọn một câu trả lời, giống RoleCue. BAND-24 cần thì mở rộng cùng adapter.
- Lưu audio. ai-service chưa có đường tới MinIO (ADR-006 giao cho BAND-24).
- Chấm ngữ điệu (prosody). Azure tính thêm 0,30 USD/giờ và chỉ có cho en-US. Quyết khi có rubric Nói.
- Chọn model dự phòng thật. Mỗi use case tự khai báo khi được viết.
- Chặn cuộc gọi khi vượt ngưỡng, trừ hạn mức miễn phí khỏi sổ, màn hình xem chi phí.
- Đưa ai-service lên VPS.

## Không được làm

Ghi prompt, transcript, audio, khoá hay nội dung lỗi của nhà cung cấp vào log. Gọi dịch vụ thật trong CI. Để thư viện tự thử lại một lần gọi có tính tiền. Khởi động `azure` khi thiếu khoá, ngưỡng hoặc kênh cảnh báo.

## Phương án đã cân nhắc

**Nghe.** Bài Nói VSTEP có câu trả lời dài hơn 30 giây, và cần điểm phát âm từng từ.

| Cách | Phát âm | Độ dài | Kết luận |
|---|---|---|---|
| REST audio ngắn | Có | Tối đa 30 giây khi chấm phát âm | Loại, quá ngắn |
| Fast transcription (RoleCue đang dùng) | Không có trong bảng tính năng | 5 giờ | Loại, thiếu phát âm |
| **Speech SDK, chế độ liên tục** | Có | Dài hơn 30 giây | **Chọn** |

SDK là thư viện C chạy luồng riêng, nên phải bọc cẩn thận khi huỷ. Đổi lại, đây là đường Microsoft hướng dẫn cho audio trên 30 giây.

**Đọc.** Dùng REST: một request, một file audio, test được bằng server HTTP giả. SDK chỉ cần khi muốn thời điểm từng từ cho avatar 3D (E7).

**LLM.** Gọi thẳng Chat Completions v1 bằng `httpx2`. Thư viện `openai` thêm một dependency và mặc định tự thử lại, làm sai số lần gọi trong sổ. Không dùng Responses API vì tài liệu ghi dữ liệu được giữ 30 ngày theo mặc định.

## Thiết kế

```mermaid
flowchart TD
    U[Use case] --> S[Steps: llm / transcribe / synthesize]
    S -->|ghi phí trần trước| L[(ai_cost)]
    S --> F[Foundry LLM]
    S --> A[Azure Speech]
    S -->|ghi phí thật| L
    B[Vòng lặp mỗi giờ] --> L
    B -->|vượt ngưỡng| D[Kênh cảnh báo]
```

`Steps` có thêm `transcribe` và `synthesize`, dùng chung một đoạn mã với `llm`: ghi `STARTED` cùng phí trần, gọi, phân loại lỗi, ghi phí thật.

- **Nghe:** nhận PCM 16 kHz, 16-bit, mono, tối đa 10 phút. Trả danh sách đoạn: chữ, thời điểm, điểm chính xác, điểm trôi chảy, và từng từ kèm thời điểm, điểm, loại lỗi. Không gộp thành một điểm chung, việc đó thuộc rubric. Im lặng là kết quả hợp lệ với danh sách rỗng, vẫn tính tiền.
- **Đọc:** nhận chữ (tối đa 5.000 ký tự), tên giọng và định dạng `mp3` hoặc `pcm`, trả bytes. Từ chối giọng HD vì giá khác. Azure cắt audio ở 10 phút nên phải giới hạn ký tự.
- **Audio không nằm trong kết quả lưu lại** (`operation.result` là JSON). Use case nào cần trả lại audio thì phải tự lưu file rồi trả khoá.

### Phân loại lỗi

| Azure trả | Attempt | Chi phí | Tiếp theo |
|---|---|---|---|
| Không kết nối được (LLM, đọc), 401, 403, 404, 429 | `FAILED` | 0 | Model kế |
| 408, 5xx, mất kết nối, trả lời không đọc được | `UNKNOWN` | Phí trần | Model kế |
| Quá thời gian | `UNKNOWN` | Phí trần | Model kế |
| 400 vì bộ lọc nội dung, và 400/415 khác | `UNKNOWN` | Phí trần | Dừng, operation `FAILED` (`REJECTED`) |
| 200 nhưng câu trả lời bị lọc hoặc bị cắt vì hết token | `INVALID_OUTPUT` | Theo usage | Model kế |

Riêng phần nghe, SDK không cho biết đã gửi audio hay chưa khi mất kết nối, nên mọi lỗi kết nối đều tính phí trần. Cũng vậy khi SDK đã nối được một lần rồi bị từ chối (429, 401) lúc nối lại: audio gửi trước đó có thể đã bị tính tiền.

**Sửa một giả định của BAND-16.** BAND-16 ghi phí 0 khi nhà cung cấp từ chối nội dung. Theo trang chi phí của Azure (tôi chỉ đọc được qua kết quả tìm kiếm), 400 do bộ lọc hoặc quá giới hạn input vẫn bị tính tiền, 401 và 429 thì không. Azure không trả usage trong lỗi 400, nên sổ tính phí trần. Nếu thông tin này sai thì sổ chỉ báo dư, không báo thiếu (Q6).

### "Khớp usage" nghĩa là gì

| Dịch vụ | Azure trả usage? | Số lượng ghi sổ |
|---|---|---|
| LLM | Có | Đúng số token vào, token cache, token ra (gồm token suy luận) |
| Nghe | Không | Số giây audio đã gửi, làm tròn lên |
| Đọc | Không | Số ký tự đã gửi trong thẻ `voice`, gồm dấu cách |

Với nghe và đọc, chỉ đối chiếu được với số liệu trên Azure Portal, và lệnh kiểm tra thật in sẵn số để so. Phí trần của LLM tính thêm schema và 500 token cho phần khung hội thoại.

### Giá

Lấy từ Azure Retail Prices API ngày 2026-12-23, vùng `southeastasia`, USD:

| Target | Đơn vị | Vào / 1 triệu | Cache | Ra / 1 triệu |
|---|---|---|---|---|
| `foundry:gpt-5.4-mini` (Global Standard) | token | 0,75 | 0,075 | 4,50 |
| `azure-speech:stt`, gói F0 | giây | 0 | — | 0 |
| `azure-speech:tts-neural`, gói F0 | ký tự | 0 | — | 0 |
| `azure-speech:stt`, gói S0 | giây | 277,777778 (1 USD/giờ) | — | 0 |
| `azure-speech:tts-neural`, gói S0 | ký tự | 15 | — | 0 |

- Bản Data Zone ở cùng vùng đắt hơn 20% (0,90 / 0,09 / 5,40). Global rẻ hơn nhưng Azure có thể xử lý ở vùng khác.
- **Tên deployment phải đúng là `gpt-5.4-mini`**, để không cần bảng ánh xạ. Đổi loại deployment thì thêm dòng giá mới.
- **Migration chỉ nạp giá Speech của gói được chọn ở Q3.** Với F0 giá là 0, còn số giây và ký tự vẫn được ghi. Nếu ghi giá S0 cho gói miễn phí, ngưỡng tháng sẽ báo vì khoản không ai phải trả. Khi lên S0 phải thêm dòng giá mới **trước** khi đổi khoá, nếu không sổ báo thiếu.

### Dữ liệu

Migration `002_azure.sql`, không sửa file 001:

- `price.cached_input_per_million` (trống nghĩa là bằng giá vào).
- `attempt.cached_input_quantity`.
- Bảng `budget_alert (month, threshold, sent_at)`, khoá chính `(month, threshold)`.
- Năm dòng giá: LLM, hai dòng Speech theo gói ở Q3, và `fake:stt`, `fake:tts`.

### Cảnh báo tháng

Mỗi giờ, và khi khởi động, service cộng chi phí từ đầu tháng UTC, tính cả phí trần chưa rõ. Trong ngày đầu tháng nó kiểm tra cả tháng trước, để không bỏ sót giờ cuối cùng. Khi tổng **bằng hoặc vượt** ngưỡng, nó gửi một tin rồi ghi `budget_alert`. Mỗi tháng và mỗi mức ngưỡng báo một lần, kể cả sau khi khởi động lại. Gửi lỗi thì không ghi, giờ sau gửi lại. Tin chỉ có tháng, tổng tiền và ngưỡng. Cảnh báo không chặn cuộc gọi.

### Cấu hình

`AI_PROVIDER` nhận `fake` hoặc `azure`. Khi là `azure` thì cả sáu biến sau bắt buộc:

`AZURE_FOUNDRY_ENDPOINT`, `AZURE_FOUNDRY_API_KEY`, `AZURE_SPEECH_REGION`, `AZURE_SPEECH_KEY`, `AI_MONTHLY_ALERT_USD`, `AI_ALERT_WEBHOOK_URL`.

`compose.yml` mặc định vẫn là `fake`. Endpoint `/internal/v1/smoke` vẫn chỉ có ở chế độ `fake`.

## Kiểm thử

| Nghiệm thu trên Kaneo | Cách kiểm | Cần khoá? |
|---|---|---|
| 429, 5xx, timeout, nội dung bị từ chối, không tốn phí | Server HTTP và WebSocket giả chạy trong pytest, qua đúng adapter thật | Không |
| Khoá không ở repo hay log | Test đặt khoá và nội dung bí mật vào lỗi giả rồi soi log, response. Gitleaks trên nhánh | Không |
| Có cảnh báo khi vượt ngưỡng | Webhook giả: dưới ngưỡng im, chạm ngưỡng báo một lần, gửi lỗi thì thử lại | Không |
| Mỗi lần gọi thật có dòng chi phí khớp usage | `tests/live.py` chạy tay: LLM có schema, đọc một đoạn khoảng 45 giây, nghe lại đoạn đó, in dòng sổ cạnh usage | **Có** |

Lệnh kiểm tra thật tốn ước tính dưới 0,05 USD mỗi lần, không chạy trong CI.

## Đã chạy thử (2026-12-23, ngoài repo, không gọi Azure)

Speech SDK 1.53.2 trên image `python:3.14-slim` mà Dockerfile đang dùng, với một server WebSocket giả:

- Cài được, nặng 9,4 MB, đọc được kết quả phát âm từng từ.
- 429, 401, 403, 400, 500, 503 và từ chối kết nối đều cho mã lỗi riêng, phân loại được.
- Với 429, 500, 503, **SDK tự nối lại, tổng 5 lần** trong khoảng 1 giây. Đây là bước bắt tay, chưa gửi audio, nên sổ vẫn tính một lần gọi.
- Server treo thì lệnh dừng SDK mất **10 giây**. Adapter phải dừng ở luồng nền để không giữ request.

Khi làm (2026-12-23) đã kiểm thêm:

- Image thật kết nối TLS được tới Azure Speech vùng `southeastasia`, cả nghe và đọc. Dùng khoá giả nên Azure trả 401, không tốn phí.
- **SDK tự giới hạn tốc độ gửi audio.** Với server giả ở máy: 20 giây audio mất 7 giây, 60 giây mất khoảng 40 giây. SDK có thuộc tính tắt giới hạn này nhưng không có tài liệu, nên không dùng. BAND-24 cần gửi audio ngay trong lúc nói nếu muốn trả lời nhanh.
- Nếu đối tượng nhận giọng của SDK còn sống lúc Python thoát, process **không bao giờ tắt**. Adapter luôn huỷ nó ở luồng nền ngay sau mỗi lần gọi.

## Chưa kiểm được

- Lỗi 400 có bị tính tiền không: bản trang hiện tại không còn đoạn đó.
- Chưa gọi Azure thật lần nào. JSON schema với gpt-5.4 mini trên Azure và hình dạng usage chỉ kiểm được khi có khoá.
- Server WebSocket giả nói theo giao thức nội bộ của SDK, nên phải ghim đúng 1.53.2. Nâng SDK có thể phải sửa server giả.
- Nếu đứt mạng giữa chừng, SDK có thể tự gửi lại một phần audio. Chưa rõ Azure có tính thêm không.
- Hành vi khi hết hạn mức F0, và việc BandUp có tạo được thêm tài nguyên F0 cạnh RoleCue không.

## Rủi ro

- **Câu trả lời bị lọc hoặc bị cắt có thể lặp lại y hệt.** Khi chỉ có một model, job thử lại sẽ tốn đủ 6 lần rồi mới dừng. Token suy luận cũng tính vào giới hạn ra, nên use case đặt giới hạn quá thấp sẽ luôn bị cắt.
- **Hình dạng interface nghe/đọc** do task này đặt trước khi BAND-24 có luồng gọi thật, nên có thể phải chỉnh.
- **Sổ chỉ thấy phần của BandUp.** Credit dùng chung với RoleCue có thể hết dù BandUp chưa chạm ngưỡng. Nên đặt thêm Azure Budget cho cả subscription. Budget chậm khoảng một ngày và cũng chỉ báo, không chặn.

## Bàn giao

- **BAND-24:** gọi `Steps.transcribe` và `Steps.synthesize`. Trình duyệt phải gửi PCM, hoặc BAND-24 tự chuyển định dạng. Fingerprint cần mã băm của audio, không phải audio.
- **Khi deploy ai-service:** sáu biến trên qua SOPS, cho phép ra ngoài HTTPS và WSS tới Azure.

## Owner đã quyết (2026-12-23, theo đề xuất)

- **Q1. Làm phần nghe và đọc ở đây hay ở BAND-24?** Kaneo giao cho task này, còn ADR-005 và spec BAND-16 giao interface cho BAND-24. Đề xuất: **làm ở đây**, interface tối thiểu, sửa ADR-005 theo. Phương án khác: giờ chỉ làm LLM, giá và cảnh báo. An toàn hơn về hình dạng, nhưng BAND-24 to thêm.
- **Q2. Loại deployment.** Đề xuất **Global Standard**, tên `gpt-5.4-mini`. Chọn Data Zone nếu muốn giữ dữ liệu trong một khu vực, đắt hơn 20%.
- **Q3. Gói Azure Speech.** Đề xuất **bắt đầu bằng F0**: miễn phí 5 giờ nghe và 500.000 ký tự đọc mỗi tháng, nhưng chỉ nghe được một câu tại một thời điểm. Hai người cùng nói thì một người gặp 429. Lên S0 khi điều đó xảy ra, chỉ cần đổi khoá và thêm dòng giá.
- **Q4. Ngưỡng tháng.** Đề xuất **5 USD** khi Speech ở F0, vì lúc đó chỉ LLM tốn tiền: khoảng 6,6 triệu token vào, hoặc 1,1 triệu token ra. Nếu chọn S0 thì đề xuất 15 USD, vì 10 giờ nghe đã là 10 USD.
- **Q5. Kênh cảnh báo.** Đề xuất **Discord webhook**: một URL, không cần địa chỉ email trong service. Phương án khác: email qua Resend, phải đưa khoá Resend và địa chỉ của bạn vào ai-service.
- **Q6. Yêu cầu bị từ chối (400) tính phí trần thay vì 0.** Đổi một dòng bạn đã duyệt ở BAND-16. Đề xuất: **đổi**, vì sổ thà báo dư còn hơn báo thiếu.

Q1, Q5 và Q6 cần trước khi code. Q2, Q3, Q4 và khoá chỉ cần trước lần gọi thật, vì dòng giá có thể sửa tới khi merge.

## Nguồn

- [Giá](https://prices.azure.com/api/retail/prices) và [giá Speech, hạn mức F0](https://azure.microsoft.com/en-us/pricing/details/speech/)
- [Lỗi nào bị tính tiền](https://learn.microsoft.com/azure/ai-services/openai/how-to/manage-costs) (đọc qua kết quả tìm kiếm; trang hiện đã chuyển sang bản khác, không còn đoạn này)
- [Bộ lọc nội dung](https://learn.microsoft.com/en-us/azure/ai-foundry/openai/concepts/content-filter), [API v1](https://learn.microsoft.com/en-us/azure/foundry/openai/api-version-lifecycle), [JSON schema](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/structured-outputs), [Responses API](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/responses)
- [Chấm phát âm](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-pronunciation-assessment), [REST audio ngắn](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/rest-speech-to-text-short), [Fast transcription](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/fast-transcription-create), [REST đọc giọng](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/rest-text-to-speech), [hạn mức Speech](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-services-quotas-and-limits)
- [Azure Budget](https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets)
