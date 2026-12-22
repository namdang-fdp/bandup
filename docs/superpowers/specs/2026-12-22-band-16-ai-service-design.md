# BAND-16 — Dựng ai-service, provider và sổ chi phí

Trạng thái: **chờ owner duyệt Q1–Q9** · 2026-12-22 · Task: BAND-16 · Phụ thuộc: BAND-4, BAND-11, BAND-12 (xong) · Mở khoá: BAND-21, BAND-24

## Mục đích

Mọi lần gọi AI của BandUp đi qua một service Python. Service này đảm bảo ba việc: chạy lại một job không gọi AI (và không trả tiền) lần nữa khi đã có kết quả, mỗi lần gọi đều có dòng chi phí, và đổi nhà cung cấp mà nơi gọi không phải sửa. Task này dựng khung đó theo [ADR-005](../../adr/005-ai.md), chạy bằng provider giả. Chưa có tính năng AI nào cho người học.

## Phạm vi

1. **Service `ai-service/`**: Python 3.14, FastAPI, một process.
2. **REST nội bộ** có khoá service, dùng chung phong bì `{success, data | error}` với Spring.
3. **Bộ chạy operation**: chống trùng, thử lại, chuyển provider dự phòng, giới hạn thời gian và số lần.
4. **Sổ chi phí** trong schema `ai_cost`, migration riêng, API đọc tổng.
5. **Provider giả** cho LLM.
6. **Vỏ WebSocket** `/ws/speaking`: kiểm Origin và vé ở frame đầu (Q3).
7. **Compose, CI, smoke** không tốn phí. **Bảng đối chiếu** `ai-services/` rồi xoá thư mục đó (Q7).

## Ngoài phạm vi

- Adapter Foundry, Azure Speech và khoá thật. **Hiện chưa có task Kaneo nào làm phần này** (BAND-24 cũng ghi "provider giả"), xem Q8.
- Prompt, rubric, chấm Viết/Nói, OCR, sinh đề. Mỗi tính năng thêm endpoint của nó.
- Interface STT và TTS. Viết khi BAND-24 có luồng gọi thật để biết hình dạng. Sổ chi phí đã chứa được giây và ký tự.
- Client Java trong `infrastructure/ai`, API đổi vé ở Spring, giao thức lượt nói, kiểm lại phiên mỗi 60 giây, route công khai `/ws/speaking` ở proxy (BAND-24).
- Cảnh báo ngưỡng chi phí tháng. Chưa có chi phí thật. Làm cùng adapter thật.
- Ngắt mạch (circuit breaker), Redis, metrics. JobRunr đã giãn cách các lần thử lại.
- Đưa image lên GHCR và VPS (sau BAND-31).

## Không được làm

Ghi prompt, bài viết, kết quả, vé hay khoá vào log. Gọi provider khi chưa ghi được sổ. Bịa điểm hay kết quả khi AI trả sai dạng. Mở `/internal/*` ra ngoài. Khởi động bằng provider giả khi không ai yêu cầu (`AI_PROVIDER` bắt buộc, không có mặc định).

## Cơ chế

```mermaid
sequenceDiagram
    participant J as Job Spring
    participant A as ai-service
    participant L as ai_cost
    participant P as Provider
    J->>A: POST + requestId
    A->>L: tạo hoặc nhận operation
    A->>L: ghi attempt STARTED + phí trần
    A->>P: gọi, có timeout
    P-->>A: kết quả + usage
    A->>L: ghi phí thật
    A->>L: SUCCEEDED + kết quả
    A-->>J: 200
```

### Chống trùng theo `requestId`

`requestId` là UUID do Spring cấp, giữ nguyên qua mọi lần job chạy lại (ví dụ ID của `practice.ai_grading`). Chủ động chấm lại thì dùng ID mới. Dấu vân tay là SHA-256 của JSON chuẩn hoá gồm feature, `userId` và input.

| Khi nhận một `requestId` | Xử lý |
|---|---|
| Chưa có | Tạo operation `RUNNING`, chạy |
| Dấu vân tay khác | 409 `REQUEST_ID_REUSED`, không đổi gì |
| `SUCCEEDED` | Trả lại kết quả đã lưu, không gọi provider |
| `FAILED` | Trả lại đúng lỗi cũ, không gọi provider |
| `RUNNING`, còn hạn giữ | 503 `OPERATION_IN_PROGRESS` + `Retry-After` |
| `RUNNING`, hết hạn giữ (process trước đã chết) | Attempt `STARTED` chuyển `UNKNOWN`, chạy tiếp |
| `RETRYABLE` | Attempt còn kẹt ở `STARTED` (nếu có) chuyển `UNKNOWN`, chạy tiếp |

Hạn giữ bằng tổng thời gian cho phép của use case cộng 30 giây. Khi ghi kết quả, service kiểm hạn giữ vẫn là của mình, nên một lần chạy cũ không ghi đè lần mới.

Request ngắt giữa chừng thì operation vẫn chạy xong và lưu kết quả. Lần gọi lại nhận được ngay.

### Một lần chạy

Mỗi use case khai báo các bước. Mỗi bước có danh sách `provider:model` theo thứ tự, timeout từng lần gọi và số token ra tối đa. Mỗi lần chạy thử mỗi model tối đa một lần:

| Kết quả lần gọi | Attempt | Chi phí | Tiếp theo |
|---|---|---|---|
| Có kết quả đúng dạng | `SUCCEEDED` | Theo usage | Xong bước |
| Kết quả sai dạng | `INVALID_OUTPUT` | Theo usage | Model kế |
| 429, không kết nối được, sai khoá | `FAILED` | 0 | Model kế |
| Timeout, 5xx, mất kết nối giữa chừng | `UNKNOWN` | Chưa biết | Model kế |
| Provider từ chối nội dung yêu cầu | `FAILED` | 0 | Dừng, operation `FAILED` |

Hết model thì operation thành `RETRYABLE`, trả 503, JobRunr gọi lại sau. Khi một operation đã có **6 lần gọi có thể tốn tiền** (mọi attempt trừ `FAILED`) mà chưa xong thì thành `FAILED` với lý do `ATTEMPTS_EXHAUSTED`. Lần gọi miễn phí không tính, để provider nghẽn lâu không làm hỏng bài của người học.

### Tiền chưa rõ sau timeout

ADR ghi "timeout chưa rõ phí phải đối soát trước khi gọi lại". Azure không có API tra phí của từng request, nên đối soát thật là việc tay và người học phải chờ. Đề xuất (Q2) là đối soát tự động theo hướng xấu nhất:

- Trước khi gọi, ghi `max_cost`, tức **phí trần**: số byte UTF-8 của input (luôn nhiều hơn hoặc bằng số token văn bản) và số token ra tối đa, nhân đơn giá.
- Mọi tổng chi phí dùng `coalesce(cost, max_cost)`. Lần gọi không rõ phí được tính ở mức trần, nên sổ chỉ có thể báo dư, không báo thiếu.
- Vì đã tính đủ, được gọi lại ngay trong giới hạn 6 lần.

Provider trả kết quả nhưng thiếu usage cũng để `cost` trống và tính theo trần. Phần văn bản bao ngoài (role, JSON schema) do adapter thật cộng vào trần.

### Khi sổ lỗi

- Không ghi được **trước** khi gọi: 503 `LEDGER_UNAVAILABLE`, provider không bị gọi.
- Không ghi được **sau** khi gọi: thử ghi lại 3 lần trong khoảng 1 giây rồi trả 503. Attempt còn `STARTED` nên vẫn được tính phí trần. Lần chạy sau sẽ gọi provider lại. Đây là trường hợp duy nhất có thể trả tiền hai lần dù đã có kết quả.

### Lưu kết quả để trả lại

Muốn trả lại kết quả cũ thì phải lưu nó. Kết quả nằm ở `operation.result`, có thể chứa câu trích từ bài của người học. Input, prompt và audio **không** lưu. Một vòng lặp nền chạy mỗi giờ xoá `result` cũ hơn 7 ngày và giữ lại dòng chi phí. Hỏi lại sau đó nhận 410 `RESULT_EXPIRED`, không gọi AI lại (Q5).

## Dữ liệu (`ai_cost`)

```mermaid
erDiagram
    operation ||--o{ attempt : has
    price ||--o{ attempt : prices
    operation {
        uuid request_id PK
        uuid user_id
        text feature
        text fingerprint
        text status
        jsonb result
        timestamptz lease_until
    }
    attempt {
        uuid request_id PK
        text step PK
        int attempt PK
        uuid price_id FK
        text status
        numeric max_cost
        numeric cost
    }
    price {
        uuid id PK
        text provider
        text model
        text unit
        timestamptz effective_from
    }
```

- **`price`**: đơn giá có phiên bản. `unit` là `TOKEN`, `SECOND` hoặc `CHARACTER`, kèm giá vào và ra cho một triệu đơn vị, tiền tệ USD. Đổi giá là thêm dòng mới bằng migration, không sửa dòng cũ. Mỗi attempt trỏ tới đúng dòng giá đã dùng.
- **`attempt`**: thêm số lượng vào/ra, mã lỗi ngắn, giờ bắt đầu và kết thúc (UTC). Provider, model, tiền tệ đọc qua `price`, người dùng và feature đọc qua `operation`, không chép lại.
- Model được định tuyến mà không có giá thì service không khởi động.
- Token cache của Azure tính như token thường, tức hơi dư. Tách giá khi làm adapter thật.
- `user_id` là `identity.app_user.id`, không có khoá ngoại xuyên schema.

Migration là file `.sql` đánh số, chạy bằng lệnh riêng, có history, checksum và advisory lock, đúng kiểu [auth](../../../auth/src/db.ts). Role DB đề xuất là `bandup_app` dùng chung (Q9).

## Hợp đồng

Xác thực bằng `Authorization: Bearer <AI_SERVICE_KEY>`, tối thiểu 32 ký tự, khác `AUTH_SERVICE_KEY`, so sánh thời gian hằng.

| Endpoint | Việc |
|---|---|
| `POST /internal/v1/smoke` | `{requestId, userId, input:{text}}` → `{requestId, provider, model, result:{text}}`. Chỉ có khi `AI_PROVIDER=fake` |
| `GET /internal/v1/costs?from=&to=` | Tổng theo feature, provider, model trong `[from, to)` UTC: `calls`, `cost`, `unconfirmedCost`, `currency` |
| `GET /healthz`, `GET /readyz` | Không cần khoá. `readyz` kiểm DB |
| `WS /ws/speaking` | Xem dưới |

Mỗi use case sau này có endpoint kiểu riêng (ví dụ `/internal/v1/writing-gradings`) và dùng chung bộ chạy operation. Không có endpoint nhận prompt tự do: prompt thuộc về ai-service.

| HTTP | Mã | Job Spring nên |
|---|---|---|
| 200 | — | Lưu kết quả |
| 400 | `INVALID_REQUEST` | Dừng, ghi lỗi |
| 401 | `UNAUTHENTICATED` | Ném lỗi để thử lại (sai cấu hình) |
| 409 | `REQUEST_ID_REUSED` | Dừng, đây là bug |
| 410 | `RESULT_EXPIRED` | Dừng |
| 422 | `AI_FAILED`, `details.reason` = `REJECTED` hoặc `ATTEMPTS_EXHAUSTED` | Dừng, ghi lỗi, cho chạy lại bằng ID mới |
| 503 | `OPERATION_IN_PROGRESS`, `AI_UNAVAILABLE`, `LEDGER_UNAVAILABLE` | Ném lỗi để thử lại |

**WebSocket.** Subprotocol `bandup.speaking.v1`. Origin khác `APP_URL` bị từ chối trước khi nâng cấp (HTTP 403). Frame đầu phải tới trong 5 giây, tối đa 4 KiB, dạng `{"type":"session.start","ticket":"..."}`. Vé hợp lệ nhận `{"type":"session.ready"}`. Đóng bằng `4000` khi sai giao thức hoặc quá giờ, `4002` khi vé không hợp lệ, `1011` khi không kiểm được vé. Bộ kiểm vé là một hàm truyền vào. **Bản chạy thật từ chối mọi vé** cho tới khi BAND-24 nối với Spring. Sau `session.ready` chưa nhận gì: frame tiếp theo đóng `4000`. Ping mỗi 25 giây.

## Cấu trúc

```
ai-service/
  pyproject.toml, uv.lock, Dockerfile, .dockerignore, README.md
  migrations/001_ledger.sql
  src/bandup_ai/
    main.py          tạo app, nối các phần, vòng xoá kết quả cũ
    config.py        đọc và kiểm biến môi trường
    api.py           REST, khoá service, phong bì lỗi
    live.py          vỏ WebSocket
    operations.py    bộ chạy operation
    providers.py     interface LLM, loại lỗi, provider giả
    ledger.py        ba entity và mọi truy vấn sổ
    migrate.py       lệnh migration
  tests/             pytest với Postgres 18 thật, smoke.sh
```

Thư viện chạy: `fastapi`, `uvicorn`, `websockets`, `sqlalchemy[asyncio]`, `psycopg[binary]`. Thư viện dev: `pytest`, `pytest-asyncio`, `testcontainers`, `httpx2`, `ruff`, `mypy`. Truy vấn sổ dùng SQLAlchemy ORM (Q6).

Sửa ngoài thư mục mới: `auth/provision.sql` (thêm schema `ai_cost`), `compose.yml`, `.env.example`, `ci.yml`, README, ADR-005, ADR-010, `database.md`. `proxy` và `backend` không phụ thuộc ai-service, nên `auth/tests/stack.sh` không đổi.

## Đối chiếu `ai-services/`

Bản cũ đọc lại được bằng `git show 4346872:ai-services/...`. Lý do chi tiết ở [audit §2.2–2.5](../../audit/ai-and-infra.md).

| File cũ | Quyết định | Phần còn giá trị và nơi dùng |
|---|---|---|
| `main.py`, `src/__init__.py` | Bỏ | Chỉ in Hello; `__init__` import tên không tồn tại |
| `requirements.txt` | Bỏ | Gemini, AWS, OpenSearch, librosa không còn dùng |
| `src/gemini_client.py` | Viết lại ở task này | Giữ ý: model theo tính năng, thu usage, giá theo token. Bỏ khoá trong URL, thử lại lỗi 4xx, nhiệt độ 0.7, ngắt mạch chung |
| `src/cache_manager.py` | Thay ở task này | `operation.result` theo `requestId` và dấu vân tay thay cache theo `session_id` |
| `src/schemas.py` | Chuyển khi có tính năng | `CriterionFeedback`, `QuotedExample` cho chấm Viết/Nói. `EvaluationMetadata` thành sổ chi phí |
| `src/validators.py` | Bỏ | Trùng Pydantic, khoá cứng thang IELTS 1–9 |
| `src/writing_evaluator.py` | Chuyển khi có rubric | Khung JSON theo tiêu chí, trích đúng chữ học viên, số từ tối thiểu. **Không** mang theo điểm mặc định 6.0 |
| `src/speaking_evaluator.py` | Chuyển khi có rubric | Prompt dùng chỉ số lời nói và hướng dẫn học từ lời thật của học viên. Bỏ khoảng 420 dòng chết và đường audio Gemini |
| `src/flashcard_generator.py` | Chuyển khi làm từ vựng | Chia lô ngữ cảnh, danh sách loại thẻ. Bỏ tải PDF từ S3 |

## Đã chạy thử (2026-12-22, ngoài repo)

- Mọi thư viện trên cài được trên Python 3.14 bằng uv 0.14.0: FastAPI 0.168.4, SQLAlchemy 2.1.10, psycopg 3.3.10, uvicorn 0.58.0.
- **Lỗi 422 mặc định của FastAPI chép lại nguyên giá trị người gửi** (thử bằng một bài viết giả, bài viết nằm trong response). Phải thay handler này.
- `TestClient` của Starlette báo `httpx` đã lỗi thời và yêu cầu `httpx2`; dùng `httpx2` thì chạy.

Chưa thử: chống trùng khi hai request tới cùng lúc trên Postgres thật, WebSocket qua proxy, bộ nhớ của container.

## Kiểm thử

| Nghiệm thu | Test |
|---|---|
| Kaneo: smoke không tốn phí | `smoke.sh` dựng Compose riêng, gọi `/internal/v1/smoke` trên image thật bằng provider giả, đọc lại tổng chi phí |
| Kaneo: fallback | Model đầu trả 429, model hai trả kết quả: 200, hai dòng attempt, dòng đầu phí 0 |
| Kaneo: timeout | Model đầu treo: attempt `UNKNOWN`, tổng chi phí tính phí trần, model hai được gọi |
| Kaneo: request trùng | Gọi lại sau khi xong: provider được gọi đúng một lần. Hai request cùng lúc: một 200, một 503. Cùng ID khác nội dung: 409 |
| Kaneo: thiếu xác thực | Thiếu hoặc sai khoá: 401. WebSocket sai Origin, thiếu vé, sai vé: bị đóng |
| Kaneo: ledger lỗi | Sổ hỏng trước khi gọi: 503 và provider không được gọi. Hỏng sau khi gọi: 503, attempt vẫn tính phí trần |
| Kaneo: bảng đối chiếu legacy | Mục trên |
| Process chết giữa chừng | Operation hết hạn giữ được chạy tiếp, attempt cũ thành `UNKNOWN` |
| Kết quả sai dạng | Hai model đều sai dạng: 503, không có kết quả bịa; tới lần thứ sáu thì 422 |
| Không lộ nội dung | Input sai kiểu và lỗi provider: response và log không chứa nội dung bài |
| Migration | Chạy hai lần không đổi. Sửa file đã chạy thì báo lỗi |

## Rủi ro

- **Service giữ request tới khi AI xong**, có thể một hai phút. Client Java ở BAND-24 phải đặt timeout dài hơn tổng thời gian của use case.
- **Use case nhiều bước chạy lại từ bước đầu** nếu bước sau lỗi. Chấp nhận tới khi có use case như vậy.
- **Role DB chung**: nếu ai-service bị chiếm quyền thì mọi schema bị lộ, kể cả hash mật khẩu và token phiên. Xem Q9.
- **Xung đột file** `compose.yml`, `ci.yml`, `README.md` với BAND-18 và BAND-31 đang làm song song.

## Bàn giao

- **BAND-24:** bảng mã lỗi ở trên, timeout client dài hơn tổng thời gian use case, nối `verify_ticket` với API đổi vé của Spring, kiểm lại phiên mỗi 60 giây, route công khai `/ws/speaking` ở proxy, interface STT và TTS.
- **BAND-31:** thêm image `ai-service`, chạy `python -m bandup_ai.migrate` trước khi khởi động.
- **BAND-32:** tạo schema `ai_cost` trên `core_postgres18`, nginx không bao giờ đưa `/internal/*` tới ai-service, đặt giới hạn bộ nhớ theo số đo ở task này.

## Giả định do tôi chọn (owner sửa được)

- ADR-005 liệt kê người dùng, feature, provider, model và tiền tệ trên từng dòng gọi. Thiết kế này lấy chúng qua khoá ngoại tới `operation` và `price`. Hai bảng đó không sửa các cột này sau khi ghi, nên thông tin tương đương.

- Tên package `bandup_ai`, cổng trong container 8000, cổng local `AI_PORT` 31606 chỉ mở trên `127.0.0.1`.
- Smoke: 10 giây mỗi lần gọi, 30 giây cả operation.
- Giới hạn 6 lần gọi có thể tốn tiền, thời gian giữ thêm 30 giây.
- Dòng giá của provider giả nằm luôn trong migration đầu, giá khác 0 để test được phép tính.

## Cần owner quyết

- **Q1. Duyệt ADR-005 (D1, D3, D4)** với FastAPI, thư mục `ai-service/` và sổ do ai-service giữ. Đề xuất: duyệt, kèm sửa câu về timeout theo Q2.
- **Q2. Timeout chưa rõ phí.** Đề xuất tính phí trần rồi cho gọi lại ngay, tối đa 6 lần. Phương án khác là treo operation tới khi có người đối soát, đúng chữ ADR hơn nhưng một lần timeout làm bài chấm đứng lại.
- **Q3. WebSocket làm tới đâu, và D7.** Đề xuất duyệt D7 (vé một lần) và chỉ làm vỏ ở task này, từ chối mọi vé. Phương án khác: chuyển hẳn WSS sang BAND-24. Khi đó bỏ Task 5 của plan.
- **Q4. Sổ lỗi thì chặn cuộc gọi mới.** ADR ghi chặn, còn audit (mẫu RoleCue) khuyên sổ không bao giờ làm hỏng cuộc gọi. Đề xuất theo ADR: job tự thử lại nên chỉ chậm, đổi lại không có chi phí nào thoát sổ.
- **Q5. Giữ kết quả 7 ngày** để job chạy lại không trả tiền lần nữa. Dài hơn thì an toàn cho chạy lại, ngắn hơn thì ít lưu nội dung học viên.
- **Q6. Truy vấn sổ bằng SQLAlchemy ORM, migration bằng file SQL.** Đề xuất vậy vì giống cặp JPA và Flyway ở backend. SQL tay qua psycopg ít thư viện hơn.
- **Q7. Xoá `ai-services/` ngay trong PR này**, ở commit cuối sau khi smoke xanh. Phương án khác là chỉ giao bảng đối chiếu rồi xoá sau.
- **Q8. Tạo task mới cho adapter Foundry và Azure Speech** kèm cảnh báo ngưỡng tháng. Đề xuất có, đặt sau BAND-16 và trước khi bật chấm thật. Tôi chưa tạo gì trên Kaneo.
- **Q9. Role DB.** Ngày 22/12 bạn chọn một role `bandup_app` cho Spring và auth, còn ADR-010 ghi role riêng theo service. ai-service khác hai service kia ở chỗ sẽ nhận dữ liệu qua socket công khai. Đề xuất vẫn dùng chung cho nhất quán, xem lại trước khi mở socket ở BAND-24. Phương án khác: role `bandup_ai` chỉ sở hữu `ai_cost`, thêm một mật khẩu và vài dòng trong `provision.sql`.
