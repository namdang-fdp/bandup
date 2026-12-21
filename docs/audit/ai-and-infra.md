# Audit AI Python, dữ liệu và hạ tầng/CI — BAND-3

- Ngày: 2026-12-21
- Phạm vi: `ai-services/`, `writing_ai/`, `speaking_ai/`, `flashcard/`, `aws-infrastructure/` (Lambda + Terraform), `crawler/`, `data-seed/`, `Jenkinsfile`, `compose.yml`, Dockerfile và `.dockerignore`/`.gitignore` của backend/frontend, `backend/buildspec-backend.yml`, `frontend/buildspec-frontend.yml`, `.github/workflows/`, cách quản lý env/secret.
- Commit gốc audit: `2a4a77ec` (nhánh `claude/audit-band-3-ai-infra-066548`, cắt từ `main`).
- Cách làm: đọc code, ghi bằng chứng `file:dòng`; số liệu lấy bằng lệnh đọc (đếm dòng, `compileall`, `gitleaks`). Đối chiếu với `docs/superpowers/specs/2026-12-19-bandup-v2-vstep-design.md` (mục 6), `docs/architecture/modules.md`, `docs/audit/backend.md`, và hai dự án đã chạy thật của chủ dự án: RoleCue (tài liệu `api/docs/ai-cost.md`, `docs/interview-ws-protocol.md`, `.github/workflows/ci.yml`, cấu hình routing AI trong `.env.example`) và LiftPing (repo deploy: `.doco-cd.yaml`, `.sops.yaml`, `compose.prod.yaml`). Chỉ trích dẫn mẫu, không chép đường dẫn máy hay giá trị cấu hình.
- Không làm: không build image, không chạy Lambda/Terraform, không gọi dịch vụ ngoài, không sửa code. Mọi kết luận về "chạy được hay không" là suy ra từ code, trừ khi ghi khác.
- Quy ước tên: `…/` = `backend/src/main/java/com/project/Band_Up/`. Không có giá trị secret nào trong tài liệu, chỉ tên biến.

Mức độ: **🔴 Nghiêm trọng** · **🟠 Cao** (chặn kiến trúc v2) · **🟡 Trung bình** · **⚪ Thấp** (dọn dẹp). Ký hiệu: ✅ giữ · ✏️ sửa · 🔁 thay · 🗑️ xoá · 📦 giữ làm lịch sử · ➡️ chuyển.

---

## 1. Tóm tắt

Phần Python **không phải một service**: `ai-services/main.py` chỉ in "Hello", `requirements.txt` không có web framework, và `ai-services/src/__init__.py:9` import `BudgetExceededError` mà không file nào định nghĩa (package này không import được). Code chấm điểm thật nằm ở `ai-services/src/*.py`, được **copy bằng `sed` vào Lambda layer** (`aws-infrastructure/lambda/build-all.sh:298-337`) và chạy sau API Gateway. `writing_ai/`, `speaking_ai/`, `flashcard/` là các bản thử nghiệm CLI đời trước, đã bị thay thế. Toàn bộ ~27,5 nghìn dòng Python (đếm bằng `cat | wc -l` trên mọi `*.py` của sáu thư mục trong phạm vi), trong đó 16,4 nghìn là crawler.

Năm việc quan trọng nhất:

1. 🔴 **CI backend triển khai thẳng lên máy chủ trên mỗi `pull_request`**: job `backend-ci` (`.github/workflows/check.yaml:37-71`) không có điều kiện nhánh, nên PR cùng repo cũng đẩy `:latest` lên Docker Hub rồi SSH vào server chạy `docker compose down` + `up`. Code chưa review đi thẳng vào chạy thật, có downtime mỗi lần (mục 4.1).
2. 🔴 **Image backend chạy bằng root**: `backend/Dockerfile:92` có `# USER appuser` (bị comment). **Đính chính `docs/audit/backend.md` §5** đang ghi "chạy user không phải root": người dùng được tạo (dòng 74-81) nhưng không được dùng.
3. 🟠 **Lớp gọi AI hiện tại không dùng được nguyên trạng**: client Gemini cài tay bằng `requests` (API key nằm trong URL query, `ai-services/src/gemini_client.py:187,350`), `temperature` 0.7 cho việc chấm điểm (`:204,380`), thiếu điểm thì **tự điền 6.0** (`ai-services/src/writing_evaluator.py:84-88,185,214-218`), bộ ngắt mạch dùng chung cho mọi tính năng. Ý tưởng giữ được (retry, ngắt mạch, bảng giá theo token), mã thì viết lại trên nhà cung cấp Foundry (mục 2).
4. 🟠 **Không có kiểm tra chất lượng và bảo mật trong CI**: không test backend (đúng 1 test rỗng), frontend chỉ chạy lint + `tsc`, không gitleaks, không Trivy, không hadolint, workflow dùng action cũ (`login-action@v2`, `build-push-action@v4`, `ssh-action@v0.1.7`) và tag `latest` (mục 4).
5. 🟠 **Compose hiện tại không dùng được trên VPS dùng chung**: Postgres 16 + Redis 7 tự dựng, **Redis mở cổng mà không đặt mật khẩu** (biến `REDIS_PASSWORD` không được lệnh `redis-server` dùng, `compose.yml:20-24`), không giới hạn bộ nhớ, không healthcheck cho backend/frontend, mount khoá CloudFront (mục 4.3).

Tin tốt: gitleaks (bản 8.30.1, cấu hình mặc định) quét cây làm việc và **1065 commit** của bản fork này, **0 phát hiện**; mô hình prompt "JSON có cấu trúc theo tiêu chí + trích câu gốc + gợi ý sửa" dùng lại được; có sẵn dữ liệu và mẫu RoleCue/LiftPing để bắt chước cho sổ chi phí, routing, CI và GitOps (mục 2, 4, 5). Lưu ý: gitleaks báo quét 1065 commit, trong khi `git rev-list --all` đếm 1500 commit (1086 không tính merge); chênh lệch này **chưa được giải thích**, nên không ghi "đã quét toàn bộ lịch sử". Kết luận "sạch" chỉ áp dụng cho các commit gitleaks đã quét trong bản fork này, không nói gì về repo org gốc.

---

## 2. Câu 1 — Phần Python nào gộp vào ai-service mới, phần nào bỏ

### 2.1 Hiện trạng: bốn cách gọi Gemini ở bảy nơi, ba bản chấm Viết, hai bản chấm Nói

| Nơi | Cách gọi Gemini | Ghi chú |
|---|---|---|
| `ai-services/src/gemini_client.py` | REST `generateContent` bằng `requests` | Bản "production", dùng bởi Lambda |
| `writing_ai/writing_evaluator.py:63`, `speaking_ai/gemini_evaluator.py:62` | REST tự viết, key trong URL | Prototype CLI |
| `aws-infrastructure/lambda/shared/faiss_helper.py` | REST (embedding) | Nhánh RAG |
| `flashcard/generator_gemini.py:8` | SDK `google-generativeai` (theo dòng `import`) | RAG local |
| `flashcard/rag/` (và bản Lambda `lambda/rag_flashcard/`) | `langchain-google-genai` (theo `requirements.txt`; chưa đọc hết mã) | RAG nhúng vector |
| `crawler/web_scraping/parser/gemini_enhancement/gemini_client.py:14-15` | SDK `google-genai` (theo dòng `import`) | Phân loại dạng câu hỏi |

Chấm Viết có 3 bản (`writing_ai/writing_evaluator.py` 645 dòng, `ai-services/src/writing_evaluator.py` 233 dòng, `lambda/writing_evaluator/lambda_handler.py` 563 dòng); chấm Nói có 2 bản độc lập (`speaking_ai/` 904+637 dòng và `ai-services/src/speaking_evaluator.py` 949 dòng) cộng bản Lambda 536 dòng. **Bản dùng thật** là `ai-services/src/` qua lớp bọc Lambda; backend gọi **đồng bộ** một URL (`WritingAiEvaluationServiceImpl.java:273-285`, header `x-api-key`), không dùng đường SQS/DynamoDB/`evaluation_status` đã dựng sẵn (không có chỗ nào trong backend poll trạng thái job).

### 2.2 Bảng quyết định theo thành phần

| Thành phần | Quyết định | Lý do và bằng chứng |
|---|---|---|
| **Lớp nhà cung cấp** (`gemini_client.py`) | 🔁 Viết lại trên Foundry, **giữ ý tưởng** | Giữ: retry có backoff, ngắt mạch, bảng model theo tính năng (`:98-111`), thu `usage` mỗi lần gọi. Bỏ: REST Gemini, key trong URL, ngắt mạch dùng chung (xem 2.3). RoleCue gọi Azure Foundry qua endpoint kiểu OpenAI v1, tên *deployment* là tên model; BandUp theo cùng cách để dùng chung kinh nghiệm và để đổi nhà cung cấp bằng cấu hình. |
| **Sổ chi phí AI** | ➕ Làm mới, theo `ai-cost.md` của RoleCue | Hiện chỉ có log chi phí từng lần (`gemini_client.py:232-234`) và giá cứng trong class (`:117-121`), không lưu. Xem 2.4. |
| **Chấm Viết** (`ai-services/src/writing_evaluator.py`) | ✏️ Giữ khung, viết lại nội dung | Khung giữ: `Pydantic` request/response, kiểm tra số từ tối thiểu (`:28-29,42-46`), snap điểm về bước 0.5 (`:214-228`), `quoted_examples`. Sửa: điểm thiếu phải **báo lỗi, không điền 6.0**; tiêu chí và thang theo VSTEP; không cache theo `session_id` mà không băm nội dung (xem 2.3). |
| **Chấm Nói** (`ai-services/src/speaking_evaluator.py`) | 🔁 Thay kiến trúc | Hiện: **một** lần gọi Gemini "audio gốc" vừa chép lời vừa chấm (`gemini_client.py:263-440`). v2 theo spec là chuỗi Azure Speech (nhận giọng + chấm phát âm) → LLM → Azure Speech (đọc). Spec đã chọn chuỗi này (mục 4 E3.4, mục 5) và phát âm lấy từ Azure Speech có chấm phát âm, nên đường "audio gốc" không giữ. Khoảng 420/949 dòng là **mã chết** (xem 2.5). |
| **Bộ đệm** (`cache_manager.py`) | ✏️ Bỏ, thay bằng helper Redis chung | Khoá `eval:{session_id}` không tiền tố `bandup:` (`:49,81`), không băm nội dung; `WritingEvaluator` mặc định không có Redis nên cache **không bao giờ bật** (`ai-services/src/writing_evaluator.py:37`). Phải theo quy ước Redis ở `docs/audit/backend.md` §6.8. |
| **Validator** (`validators.py`, `schemas.py`) | ✏️ Giữ `schemas.py` làm gốc, bỏ `validators.py` | Schema Pydantic dùng lại được (`CriterionFeedback`, `QuotedExample`, `EvaluationMetadata` có `token_usage`, `estimated_cost`, `prompt_version`, `prompt_hash`: đúng thứ sổ chi phí cần). `validators.py` trùng việc với Pydantic, và đang kiểm theo IELTS 1-9. |
| **Sinh flashcard** (`ai-services/src/flashcard_generator.py`) | ✏️ Giữ mẫu "chia lô + khoá cache + danh sách loại cho phép" cho E1 | Mẫu chia ngữ cảnh 12.000 ký tự và sinh mỗi lô 5 thẻ (`:46-60,183-215`) dùng được cho "AI bổ sung mục từ" và "bộ chủ đề". Bỏ: tải PDF từ S3 (`boto3`), PyPDF2 (chỉ lấy chữ, không OCR), prompt "IELTS academic coach". |
| **RAG** (`flashcard/`, `lambda/rag_flashcard/`, `lambda/shared/faiss_helper.py`) | 🗑️ Bỏ | Spec v2 không có tính năng cần RAG. Và đường RAG trên Lambda **không dựng lại được từ repo**: `build_lambda_functions.sh:26,47-50,93-96` copy thư mục `faiss_indexer/` và các file `chunk_metadata.py`, `embedding_generator.py`, `faiss_index_manager.py`, `local_indexer.py`, `local_retriever.py` mà **không có file nào trong git**; `flashcard_generator/lambda_handler.py` import `gemini_embeddings`, `faiss_index_manager` (không tồn tại) và tự tắt RAG khi thiếu (`:35-46`). |
| **Lambda `secure-ai-evaluator`** | 🗑️ Bỏ | Dấu vết Cognito: kiểm JWT với `verify_signature: False` "cho demo" (`lambda_handler.py:47-50`). Không nối với luồng nào. |
| **Lambda `s3_upload`, `evaluation_status`, SQS, DynamoDB** | 🗑️ Bỏ | Backend không dùng (chấm đồng bộ, upload qua `S3ServiceImpl`). Chức năng thay bằng presign MinIO ở backend và job JobRunr. |
| **Phân loại dạng câu hỏi Gemini** (`crawler/.../gemini_enhancement/prompt_builder.py`) | ✏️ Chỉ giữ ý tưởng | Prompt chỉ phân loại 40 câu IELTS từ HTML đã cào (`:42-60,66-118`), **không** tách cấu trúc đề từ ảnh/PDF. Với luồng nhập đề (E2, OCR đa phương thức) phải viết mới; bộ mã dạng câu (`MC`, `TF`, `MH`, `SA`…) tham khảo được cho `Question.type`. |

### 2.3 Lỗi thiết kế cần tránh khi chuyển

- 🟠 **Ngắt mạch đếm mỗi lần thử, không đếm mỗi yêu cầu**: `CircuitBreaker.call` được gọi **bên trong** vòng retry (`gemini_client.py:152-170`), ngưỡng 5 (`:113`). Một yêu cầu lỗi thử 3 lần = 3 lỗi → **hai yêu cầu lỗi liên tiếp mở mạch 60 giây** cho mọi tính năng (một `GeminiClient`, một breaker). Đếm theo nhà cung cấp + model, và theo yêu cầu.
- 🟠 **Retry cả lỗi 4xx** (`:155-170`): bắt `Exception` chung, 400/401/403 cũng retry 3 lần rồi báo "Failed after 3 attempts". RoleCue coi 4xx là `failed` không retry, 429 theo `Retry-After`, timeout/5xx là `unknown` (`ai-cost.md`).
- 🟠 **Chấm điểm với `temperature` 0.7** (`:204,380`): điểm không lặp lại được giữa các lần chấm cùng bài. Bản prototype Viết dùng 0.3 (`writing_ai/writing_evaluator.py:48-56`). Chấm: nhiệt độ thấp, ghi `prompt_version`.
- 🟠 **Điểm bịa khi thiếu**: `evaluation.get("overall_band", 6.0)` và mặc định 6.0 ở từng tiêu chí (`ai-services/src/writing_evaluator.py:84-88`), `_ensure_band` đổi giá trị hỏng thành 6.0 (`:214-218`). Người dùng sẽ thấy "6.0" cho một bài mà mô hình không chấm được. Phải lỗi → job retry → trạng thái thất bại.
- 🟡 **`maxOutputTokens` 2048** cho đầu ra JSON dài (`gemini_client.py:206`, Nói 4096 ở `:382`): nguy cơ cắt giữa JSON; cách xử lý hiện tại là tìm `{`…`}` bằng `find/rfind` rồi parse (`writing_evaluator.py:171-172`). Dùng structured output (JSON schema) của API + xác nhận bằng Pydantic.
- 🟡 **Key trong URL + rethrow nguyên thông báo lỗi** (`gemini_client.py:187,350`, `:248-249`): `requests` đưa URL vào thông báo lỗi nên key có thể vào log. Dùng header xác thực.
- 🟡 **Gọi đồng bộ, `time.sleep` trong retry, `requests` chặn luồng** (`:166`): ai-service dùng client bất đồng bộ.
- ⚪ Thang IELTS rải khắp nơi: "Most candidates score 5.5-7.0. Band 8+ is rare" (`speaking_evaluator.py:504`, `lambda/writing_evaluator/lambda_handler.py:461`) và "most essays fall between 5.0 and 7.5" (`ai-services/src/writing_evaluator.py:157`) là neo điểm của IELTS, sẽ làm lệch điểm VSTEP.
- ⚪ `evaluation_id`/`session_id` không phải khoá tự nhiên của một bài nộp; ai-service cần `submissionId` do backend cấp để idempotent (job JobRunr có thể chạy lại).

### 2.4 Sổ chi phí AI: lấy gì từ RoleCue, lấy gì từ code cũ

Từ code cũ chỉ giữ ý: `EvaluationMetadata` (`schemas.py:20-35`) và công thức giá theo token (`gemini_client.py:253-261`, giá cứng, phải thay bằng bảng giá có phiên bản). Mẫu đầy đủ là `ai-cost.md` của RoleCue:

- Ghi **mỗi lần thử** (retry và fallback hiện thành từng dòng): nhà cung cấp, model, tác vụ, trạng thái, thời điểm, **số lượng** (token vào/ra/cache, giây audio, ký tự TTS). **Không lưu prompt, transcript, media, key, thân lỗi.**
- Trạng thái và chi phí: `succeeded` (có tính), 4xx `failed` (0), timeout/5xx `unknown` (không rõ), thiếu `usage` là `missing_usage`; thiếu giá thì chi phí rỗng chứ không phải 0.
- Giá có phiên bản (`effective_from`), tính lại có ghi nhận; hạn mức miễn phí (Azure Speech F0: 18.000 giây STT + 500.000 ký tự TTS mỗi tháng, đã được RoleCue seed) và ngưỡng cảnh báo theo tháng, chỉ cảnh báo không chặn. Phù hợp rủi ro "credit dùng chung với RoleCue" (spec mục 11): tách deployment/khoá cho BandUp, mỗi môi trường đếm cơ sở dữ liệu riêng.
- Ghi sổ có thời hạn chờ ngắn (RoleCue: tối đa 200 ms chờ, 1 s nền) và **không bao giờ làm hỏng cuộc gọi AI**.

> **Cần chủ dự án chốt (mục 8, D1):** ai-service tự ghi sổ vào Postgres (schema riêng), hay trả `usage` về để backend ghi? Khuyến nghị: ai-service tự ghi, vì chỉ lớp thực hiện cuộc gọi mới biết từng lần thử/fallback; backend đọc qua API khi cần kiểm tra ngưỡng/gói.

### 2.5 Mã chết trong bản "production" (`ai-services/src/speaking_evaluator.py`)

Các hàm sau **chỉ xuất hiện đúng một lần** (dòng `def`) trong file, `evaluate_speaking` không gọi chúng (đếm bằng `grep -c`): `_transcribe_audio` (`:255`), `_analyze_fluency/_lexical_resource/_grammatical_range` (`:298-418`), `_build_evaluation_prompt` (`:420`), `_parse_gemini_response` (`:508`). Nhóm còn lại **chết gián tiếp**: `_create_fallback_evaluation` (`:637`) và các `_calculate_*_band` (`:688-755`) có được gọi, nhưng chỉ từ nhánh chết ở trên; `_load_whisper_model` (`:94`) chỉ được `_transcribe_audio` gọi, và `openai-whisper` không có trong `ai-services/requirements.txt`. `generate_learning_guide` (`:757`) không được Lambda gọi (grep trong `aws-infrastructure/lambda` không thấy). Tổng cộng khoảng 420 dòng (`:94-106`, `:255-542`, `:637-755`) trên 949 dòng. Tức nhánh "Whisper + chỉ số heuristic → prompt" đã bị bỏ khi chuyển sang audio gốc của Gemini.

Nhánh chết này lại **trùng với thiết kế v2**: phiên âm có sẵn → thêm chỉ số (tốc độ nói, số lần ậm ừ, từ nối, tỉ lệ từ vựng, độ dài câu) vào prompt cho LLM chấm. Với Azure Speech, các chỉ số đó đến từ thời điểm từng từ mà Azure trả về (spec E4), nên khung `_build_evaluation_prompt` (`:420-506`) đáng đọc lại khi viết bộ chấm Nói; mã Whisper bỏ hẳn.

### 2.6 Khung ai-service đề xuất (chỉ mức module, chọn web framework ở BAND-4)

```
ai-service/
  providers/    giao diện chung + adapter Foundry (+ nhà cung cấp dự phòng), định tuyến theo tác vụ, ngắt mạch theo nhà cung cấp
  ledger/       sổ chi phí, bảng giá, ngưỡng, hạn mức miễn phí
  grading/      chấm Viết (2 task), chấm Nói (5 tiêu chí), thang theo kỳ thi
  feedback/     "biến ý thành câu": giữ câu đúng, sửa, mẫu ở bậc mục tiêu, bản nâng một bậc, gom từ còn thiếu
  content/      sinh đề, nhập đề (OCR đa phương thức), bổ sung mục từ
  speech/       Azure STT (+chấm phát âm), TTS, WebSocket phòng nói
  auth/         xác minh phiên Better Auth hoặc token ngắn hạn do backend cấp
```

Routing theo tác vụ như RoleCue: mỗi tác vụ có `provider:model` + danh sách fallback có thứ tự, bỏ qua nhà cung cấp trả 429 đến hết `Retry-After`, khi tất cả bận trả `AI_SERVICE_BUSY` (backend/JobRunr retry). Khoá chỉ lấy từ env.

### 2.7 Phòng nói live và xác thực: RoleCue làm gì, BandUp có gì để dùng lại

**Phía BandUp: không có gì để dùng lại.** Không có mã WebSocket hay phiên live nào trong phần Python (chấm Nói hiện là một lần gọi đồng bộ trên bản ghi âm đã nộp). Backend có STOMP `/ws` cho phòng học chung (`docs/audit/backend.md` §3.2), không liên quan. Xác thực backend → AI hiện là **một** `x-api-key` dùng chung cho cả ba URL (`WritingAiEvaluationServiceImpl.java:273`, `SpeakingAiEvaluationServiceImpl.java:258`, `FlashCardGenServiceImpl.java:202`; chung biến `API_KEY`, mục 5.2).

**Giao thức RoleCue** (`docs/interview-ws-protocol.md`, v1; đã đọc §1-3 và §6-11; xem mục 9 về phần chưa đọc) cho thấy những điểm đáng bê sang ai-service Python, vì spec (mục 6) đã chọn tham khảo nó:

- **Server làm chủ** trạng thái: server quyết định câu hỏi, có hỏi thêm không, khi nào nghe, khi nào câu trả lời được tính, khi nào kết thúc; client chỉ báo "đã phát xong lượt của giám khảo" và gửi câu trả lời. Đây chính là chỗ cắm "chế độ" (thi thử bám kịch bản / luyện hỏi thêm) mà spec E3.4 yêu cầu: cùng một bộ máy, đổi bộ quyết định "hỏi thêm".
- **Khung tin** có phiên bản (`v`), `stream` + `seq` tăng đúng 1 để loại tin trùng/cũ; tin `session.sync` mở đầu mỗi kết nối chứa **toàn bộ trạng thái**, nên không cần phát lại tin bị mất.
- **Idempotent hai lớp**: theo `id` tin nhắn (nhớ 256 lệnh gần nhất) và theo **vị trí** câu trả lời lưu bền trong DB (ràng buộc một lượt cho mỗi `(phiên, vị trí)`), đúng cho cả khi server khởi động lại. Khớp với nhu cầu idempotent của job JobRunr (mục 2.3).
- **Một socket cho mỗi phiên** (socket mới đóng socket cũ bằng mã `4001`); mã đóng riêng cho từng tình huống (`4000` sai giao thức, `4002` đăng nhập hết hiệu lực, `4003` phiên không nhận câu trả lời); `1008` flood.
- **Kiểm tra trước khi nâng cấp** bằng HTTP thường: UUID hợp lệ, phiên đăng nhập hợp lệ, **`Origin` nằm trong danh sách** (chống chiếm WebSocket chéo trang), phiên thuộc đúng người; subprotocol có phiên bản (`rolecue.interview.v1`).
- **Giữ kết nối** `ping` mỗi 25 giây, đóng nếu 60 giây không có khung nào; timeout ghi 10 giây; giới hạn kích thước khung, độ dài ghi âm một câu trả lời, số lỗi giao thức. Điều này trùng điều spec cảnh báo: WebSocket đi qua Cloudflare Tunnel → `core_nginx` phải có ping (cũng áp dụng cho STOMP `/ws` hiện có của phòng học).
- Câu trả lời nói là **một bản ghi hoàn chỉnh cho mỗi câu** (gửi theo từng chunk ≤256 KiB, giới hạn 4 MiB), server chép lời bằng giao diện `Transcriber` (có `Duration`, lỗi `ErrNoSpeech`), trả **bản nháp** để người học xác nhận/ghi lại; **không ghi log audio hay transcript**. BandUp (nhận giọng Azure Speech) có thể dùng cùng ranh giới này.

**Khác biệt cần chủ dự án chốt (mục 8, D7):** RoleCue xác thực socket bằng **cookie phiên Better Auth**, không có token trong URL, và server kiểm lại đăng nhập mỗi 60 giây (đóng `4002`). Spec BandUp (mục 6) viết khác: trình duyệt nối thẳng ai-service bằng **token ngắn hạn do backend cấp** (backend kiểm phiên và gói). Hai cách đều chạy được; cách của spec cần quy định thời hạn token, việc nó có dùng một lần không, và cách ai-service kiểm lại gói/hết phiên trong lúc đang nói. Cách của RoleCue cần ai-service và Better Auth chung miền cookie.

---

## 3. Câu 2 — Prompt và tiêu chí chấm nào dùng lại cho VSTEP

> **Giới hạn:** spec liệt kê 5 tiêu chí Nói của ULIS (ngữ pháp, từ vựng, phát âm, độ lưu loát, bố cục nội dung) và **không** liệt kê tiêu chí Viết. Tài liệu này **không điền tiêu chí Viết VSTEP từ trí nhớ**; cần nguồn ULIS (đề mẫu + thang chấm chính thức) trước khi viết prompt thật. Trọng số cũng chưa có (spec mục 10).

| Prompt / thành phần | Dùng lại? | Cách dùng |
|---|---|---|
| Khung JSON chấm Viết: `overall`, mỗi tiêu chí có `band`/`feedback`/`strengths`/`weaknesses`/`improvements`, cộng `quoted_examples` (câu gốc, lỗi, bản sửa) (`ai-services/src/writing_evaluator.py:99-158`) | ✏️ **Có**, làm khung | Đổi tên tiêu chí và thang (thang 10, bước 0.5). Trọng số Task 1 = 1/3, Task 2 = 2/3 do **backend/ai-service tính**, không để LLM tự gộp. Ràng buộc "dùng đúng chữ của học viên cho `quoted_examples`" (`:156`) giữ nguyên. |
| Prompt Nói "mô tả 4 tiêu chí + chỉ số + JSON" (`ai-services/src/speaking_evaluator.py:420-506`) | ✏️ **Có một phần** | Đổi thành 5 tiêu chí ULIS; **phát âm lấy từ Azure**, không để LLM chấm; thêm chỉ số lấy từ thời điểm từ của Azure. |
| Prompt "audio gốc" (`gemini_client.py:441-505`) | 🗑️ Không | Phụ thuộc audio gốc của Gemini. |
| Hướng dẫn học "chỉ phân tích lời của chính học viên, **không** kế hoạch tuần, không danh sách tài liệu, có bản viết lại, ≤1200 token" (`speaking_evaluator.py:797-949`) | ✅ **Có**, tinh thần | Gần nhất với vòng lặp phản hồi của E1/E3: trích 10-15 từ/cụm **thật** của học viên, đưa 2-3 lựa chọn thay thế, viết lại 2-4 câu thật của họ. Thêm: bản dịch tiếng Việt kèm câu mẫu, giải thích từ/cụm, bậc mục tiêu + một bậc nâng, danh sách "từ bạn còn thiếu" khi có chữ Việt trộn trong bài. |
| `generate_improvement_suggestions` (`writing_ai/writing_evaluator.py:567-636`): `word_replacements`, `grammar_improvements`, `improved_sentences` | ✏️ **Có**, cho "biến ý thành câu" | Gần nhất với bước "sửa lỗi + bản nâng cấp". Thêm: giữ và khen câu đúng trước, điền chỗ trống bằng tiếng Việt, bậc mục tiêu. |
| Prompt flashcard (`ai-services/src/flashcard_generator.py:215-250`, `flashcard/prompt_builder.py:76-104`) | ✏️ Ý tưởng | Loại thẻ `Vocab_EN_VI` (từ loại + 1 ví dụ) khớp "bổ sung mục từ" của E1; "chỉ dùng ngữ cảnh đã cho, nếu không có thì 'Not in context'" tốt cho nội dung có nguồn. Loại IELTS-only (`YesNoNotGiven`) bỏ. |
| Cụm "BE REALISTIC: Most candidates score 5.5-7.0…" | 🗑️ Không | Neo điểm IELTS; dùng bài mẫu có điểm (từ sách) để hiệu chỉnh VSTEP (spec mục 11). |
| Prompt phân loại dạng câu hỏi (`crawler/…/prompt_builder.py`) | ⚪ Tham khảo | Không phải prompt nhập đề. |

Ghi thêm cho BAND-4: **mọi prompt đưa vào file có `prompt_version`** (băm nội dung) để đọc lại điểm theo phiên bản (`EvaluationMetadata` đã có chỗ). Prompt nên lưu ngoài code Python, dạng file văn bản có phiên bản, để người review đọc được mà không cần đọc Python.

---

## 4. Câu 4 — CI/CD hiện tại thiếu gì và khung CI đề xuất

(Số mục tuân theo câu hỏi: Câu 3 là danh sách dọn dẹp, ở mục 6; Câu 5 ở mục 5.)

### 4.1 Hiện trạng

| Thành phần | Hiện trạng | Vấn đề |
|---|---|---|
| `.github/workflows/check.yaml` | Job `frontend-ci` (bun, `tsc`, `next lint`) + job `backend-ci` | 🔴 `backend-ci` không điều kiện (dòng 37-71): chạy trên **mọi PR**, đẩy `:latest` lên Docker Hub (`:59`, namespace cá nhân), rồi SSH vào server cá nhân (`:61-71`; đường dẫn thư mục máy cá nhân ở `:68`) chạy `compose pull && down && up -d`. Không test, không quét. Tên workflow "Frontend CI" nhưng chứa cả deploy backend. |
| `.github/workflows/deploy.yaml` | Build frontend khi push `main`, đẩy Docker Hub + GHCR | Đăng nhập GHCR bằng PAT riêng (`GHCR_USERNAME/TOKEN`, `:25-30`) thay vì `GITHUB_TOKEN` dù đã cấp `packages: write` (`:10`). Tag `latest` + `v${run_number}` (`:41-44`), không gắn commit SHA, không digest; không quét; tên "Containerized FE". Backend **không** có image GHCR. |
| `Jenkinsfile` | Build 2 image, đẩy ECR, deploy ECS bị comment | 🟠 `stage('Initialize Tags')` nằm **ngoài** khối `stages {}` (`:27-37` so với `:39`): pipeline khai báo không hợp lệ. Hardcode account ECR/region (`:14-15`). Dùng cho AWS đã gỡ. |
| `backend/buildspec-backend.yml`, `frontend/buildspec-frontend.yml` | CodeBuild → ECR → `imagedefinitions.json` | Hardcode account (`:5` mỗi file). Cho CodePipeline/ECS, hết vai trò. |
| Test | Backend: 1 file (`BandUpApplicationTests.java`, không assert); frontend: không có script test | Không có gì để CI chạy. Dockerfile backend build với `-DskipTests` (`:41`). |
| Quét bảo mật | Không gitleaks, không Trivy, không hadolint, không audit phụ thuộc, không SBOM | — |
| Action | `docker/login-action@v2`, `build-push-action@v4`, `setup-buildx@v2`, `ssh-action@v0.1.7`; `bun-version: latest` (`check.yaml:27`); không pin SHA | Chuỗi cung ứng: dùng tag trôi. RoleCue pin theo SHA. |
| Cache/đồng thời | Không `concurrency`, không cache | Mỗi push chạy chồng nhau. |

### 4.2 Image không hợp doco-cd/VPS

Yêu cầu từ spec (mục 6) và mẫu LiftPing: VPS **chỉ kéo image đã build**, không build; compose chỉ có `image:`, không `build:`; image cố định theo **digest**; biến lấy từ file SOPS. Hiện tại:

- Chỉ frontend được đẩy lên GHCR; backend đẩy lên Docker Hub cá nhân, `latest`. Chưa có image cho ai-service và service auth.
- Image không có `HEALTHCHECK` (cả hai Dockerfile) nên compose không biết khi nào sẵn sàng; `depends_on` của frontend không có điều kiện (`compose.yml:63-64`).
- Backend: không đặt giới hạn heap (`ENTRYPOINT` ở `Dockerfile:96` không có cờ JVM); container có thể bị OOM-kill lẫn các app khác trên VPS khi không có `mem_limit`.
- Backend chạy root (🔴, xem mục 1, ý 2). Frontend có `USER nextjs` (`frontend/Dockerfile:31-32`) nhưng lệnh chạy là `bun` image `1.1.26` trong khi build bằng `node:20-bullseye-slim` (`:9`): hai runtime, base image cũ.
- Frontend: hai lockfile cùng tồn tại (`bun.lock`, `package-lock.json`); Dockerfile cài bằng bun nhưng build bằng `npm run build`; `NEXT_PUBLIC_BACKEND_URL` đặt trong compose (`:62`) **không có mã nào đọc** (mã đọc `API_URL`/`WS_URL` ở `frontend/src/lib/service/api-url.ts:4,8`); `WS_URL` còn được đọc trong **client component** (`app/room/[id]/chatting-room.tsx:76`, file có `'use client'`), nơi Next chỉ nhúng biến `NEXT_PUBLIC_*` → ở production luôn rơi về địa chỉ localhost. (Thuộc phạm vi BAND-2, ghi ở đây vì liên quan cấu hình build.)
- Base image backend là `eclipse-temurin:21` (`:12,69`); đích là Java 25 + Spring Boot 4 (`docs/architecture/modules.md`). `mvnw help:evaluate` chạy 2 lần chỉ để đặt tên jar (`:42`), chậm; nên đặt `<finalName>`.
- Phần tốt giữ lại: nhiều tầng, cache Maven bằng `--mount=type=cache`, giải nén layer Spring Boot, `COPY ./src` chỉ copy mã (nên `.env.backend` không lọt vào image dù `.dockerignore` không chặn nó).

### 4.3 `compose.yml`

- 🟠 `redis` mở cổng ra host (`:21-22`) và nhận `REDIS_PASSWORD` làm biến môi trường nhưng lệnh khởi động không có `--requirepass` (`:20`): biến không có tác dụng với image Redis → Redis không mật khẩu. Tương tự Postgres mở `5432` (`:4-5`). Trên VPS dùng chung, dùng `core_postgres18`/`core_redis` qua mạng Docker, **không** mở cổng và không tự dựng; đường vào là Cloudflare Tunnel → `core_nginx` nên service BandUp cũng không cần `ports:` công khai.
- Postgres `16` (`:3`) so với `core_postgres18` của VPS: khác bản chính.
- Mount khoá riêng CloudFront từ đường dẫn máy chủ (`:46,48`): hết vai trò khi bỏ CloudFront.
- Không `mem_limit`, không `restart`, không healthcheck cho backend/frontend, không mạng ngoài.
- Cần tách **hai file**: compose dev (tự dựng Postgres/Redis/MinIO để chạy trên máy) và compose prod (chỉ `image:` + mạng ngoài dùng chung + `mem_limit` + `${VAR:?Required}`), như LiftPing.

### 4.4 Khung CI đề xuất

Bắt chước `ci.yml` của RoleCue (pin action theo SHA, `concurrency`, ma trận image, job tổng hợp `checks`, chỉ publish ở `main`), điều chỉnh cho BandUp:

```
on: pull_request, push main, workflow_dispatch      permissions: contents: read
jobs (song song, mỗi cái một thành phần):
  secrets    gitleaks (PR: chỉ commit của PR; main: toàn lịch sử) + .gitleaks.toml có allowlist cho .env.example
  backend    mvn verify: unit + Testcontainers Postgres 18 + test ArchUnit/Modulith + Flyway migrate trên DB tạm
  frontend   bun install --frozen-lockfile → lint, tsc, vitest, build; audit phụ thuộc; (Playwright e2e: ghi nhận, chưa chặn)
  auth       typecheck, lint, test của service Better Auth
  ai-service ruff, kiểu, pytest (provider giả, test sổ chi phí, test hợp đồng schema)
  images     ma trận [backend, frontend, ai-service, auth]: build → smoke test → hadolint → Trivy (misconfig+secret HIGH/CRITICAL chặn; vuln báo cáo) → SBOM
  compose    `docker compose config -q` với .env.example; kiểm biến compose khớp .env.example; kiểm file secret đã mã hoá SOPS
checks   job tổng hợp (needs tất cả); e2e là advisory như RoleCue
publish  chỉ main + checks xanh: build lại/đẩy GHCR tag sha, ghi digest, (cosign keyless — tuỳ chọn)
deploy   cập nhật digest trong compose prod (PR tự động vào repo/thư mục deploy) → doco-cd trên VPS kéo về
```

Quy tắc cứng: **không có bước nào SSH/ build trên VPS**; PR **không bao giờ** đẩy image hay chạm server; `GITHUB_TOKEN` thay PAT; mọi `latest` bỏ. Gitleaks có bản trong ci của RoleCue và LiftPing nên chủ dự án đã quen vận hành.

> **Chưa kiểm chứng:** hành vi chính xác của doco-cd (cách nó đọc `.doco-cd.yaml`, giải mã SOPS, cập nhật khi đổi digest). Mô hình ở trên suy ra từ repo deploy của LiftPing, **chưa đối chiếu với tài liệu doco-cd**, và chưa xem cấu hình `opengym` (spec nhắc "cách opengym đang làm" nhưng repo đó không có trên máy audit). Cần đọc trước khi viết workflow thật.

> **Cần chủ dự án chốt (mục 8, D2):** cấu hình deploy (compose prod + `.doco-cd.yaml` + file secret mã hoá) nằm **trong repo này** hay trong **repo deploy riêng** như LiftPing. Một repo riêng tách quyền (CI app không cần ghi vào repo chứa secret) và cho lịch sử cập nhật digest sạch; để trong repo này đơn giản hơn cho dự án một người.

### 4.5 Giới hạn bộ nhớ (đề xuất, chưa đo)

Spec ước tính tổng 1-1,3 GiB; đề xuất `mem_limit` để cùng nhau khoảng 1,3 GiB: backend ~640 MB (`-XX:MaxRAMPercentage=70`), frontend ~192 MB (Next standalone), ai-service ~256 MB (không dùng `librosa`/`torch`/`whisper`, xem 2.2 và 2.5), auth ~192 MB (Bun). **Đây là số ước tính từ loại tiến trình, chưa đo trên image thật** (không build trong audit này). Đo `docker stats` ở lần chạy thật đầu tiên rồi chỉnh.

---

## 5. Câu 5 — Quản lý env/secret hiện tại và đường sang SOPS

### 5.1 Hiện trạng

- Ba file `.env` ngoài git: `.env` (gốc, cho Compose), `backend/.env.backend`, `frontend/.env.frontend`, mô tả trong `README.md:108-250`. Tên được liệt kê ở README, không có `.env.example` trong repo.
- Backend đọc **40 biến môi trường** qua `application.properties` (`${...}`): nhóm JWT (4), AWS/S3/CloudFront (10), Google OAuth (3), VNPay (3), SMTP (6), Redis (3), Postgres/JPA (4), URL (2), AI (4: 3 URL + `API_KEY` dùng chung), tên ứng dụng (1) (xem 5.2 để biết số phận từng nhóm).
- Chặn commit file nhạy cảm chỉ bằng `.gitignore` gốc 4 dòng (`.idea/workspace.xml`, `.env`, `backend/.env.backend`, `frontend/.env.frontend`). 🟡 Đây chính là cách secret từng lọt lịch sử (`docs/audit/backend.md` §3.1).
- 🟡 **Mẫu bỏ sót**: `backend/.gitignore:6` ghi `keys/*.pem` nhưng dòng comment trong Dockerfile dùng thư mục `key/` (`Dockerfile:83`) và `.dockerignore` không chặn khoá; `backend/.gitignore:36` dùng `*.env` không khớp `.env.backend` (đuôi là `.backend`); `data-seed/.gitignore` chỉ có `.env`; `frontend/.gitignore:33-34` (`.env*`) là mẫu đúng nhất. Không có `.gitignore` nào cho Python (`__pycache__`, `.venv`, `output/`) hay cho `aws-infrastructure/` (`*.tfstate`, `.terraform/`, `terraform.tfvars`, `build/`). `variables.tf`/`secrets.tf` có khoá Gemini dạng biến Terraform: một `terraform.tfvars` thật dễ bị commit nhầm.
- `compose.yml` đưa mật khẩu qua biến môi trường thường (`:7-8,41-42`); `README.md` dùng mật khẩu mặc định yếu cho Postgres làm ví dụ.
- Giá trị mặc định có sẵn trong code (không phải secret thật nhưng là rủi ro): `data-seed/seed.ts:9-11` có chuỗi kết nối với mật khẩu dev; `frontend/src/lib/service/api-url.ts:4,8` rơi về localhost khi thiếu biến (không báo lỗi khi cấu hình sai trên production).
- Phía AWS cũ: khoá Gemini nằm trong Secrets Manager qua biến Terraform (`aws-infrastructure/terraform/secrets.tf`), Lambda đọc qua `shared/secrets_helper.py` có cache. Đó là mô hình tốt, nhưng gắn với AWS: sẽ bỏ cùng Lambda.

### 5.2 Số phận từng nhóm biến của backend

| Nhóm | Biến (tên) | v2 |
|---|---|---|
| Postgres/JPA | `SPRING_DATASOURCE_URL/USERNAME/PASSWORD`, `SPRING_JPA_HIBERNATE_DDL_AUTO` | Giữ 3 biến datasource (đổi sang DB/user `bandup` trên `core_postgres18`). **Bỏ** `DDL_AUTO` (Flyway). |
| Redis | `SPRING_DATA_REDIS_HOST/PORT/SSL_ENABLED` | Giữ; thêm mật khẩu + chỉ số DB riêng; khoá `bandup:`. |
| JWT | `JWT_ACCESSKEY/REFRESHKEY/ACCESSEXPIRATION/REFRESHEXPIRATION` | **Bỏ** (Better Auth). Không tái dùng giá trị cũ (đã lộ). |
| Google OAuth | `SPRING_SECURITY_OAUTH2_CLIENT_REGISTRATION_GOOGLE_*` | **Chuyển** sang service auth. |
| AWS/CloudFront | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `AWS_S3_BUCKET`, `AWS_S3_BUCKET_DOCUMENT`, `AWS_S3_BUCKET_SPEAKING_AUDIO`, `CLOUDFRONT_DOMAIN`, `CLOUDFRONT_KEYPAIR_ID`, `CLOUDFRONT_PRIVATE_KEY_PATH`, `CLOUDFRONT_PRIVATE_KEY_PEM` | **Thay** bằng MinIO: endpoint, access key/secret **riêng chỉ có quyền trên bucket `bandup-*`**, tên bucket. |
| VNPay | `VNP_URL`, `VNP_SECRET`, `VNP_TMNCODE` | **Bỏ** (code chết). PayOS đang dùng nhưng cấu hình PayOS không nằm trong `application.properties`: cần kiểm ở BAND-4. |
| SMTP | `SPRING_MAIL_*` | **Bỏ**; thêm khoá Resend khi làm E5. |
| AI | `AI_WRITING_API_URL`, `AI_SPEAKING_API_URL`, `AI_FLASHCARD_API_URL`, `API_KEY` | **Thay** bằng một URL ai-service + token dịch vụ riêng cho từng người gọi. |
| URL | `FRONTEND_URL`, `BACKEND_URL` | Giữ nếu cần (CORS, liên kết trong mail). |

### 5.3 Biến cần có ở v2 (chỉ tên, đề xuất)

- **ai-service**: `AZURE_FOUNDRY_ENDPOINT`, `AZURE_FOUNDRY_API_KEY` (khoá/deployment **riêng cho BandUp** để sổ chi phí tách khỏi RoleCue), tên deployment theo từng tác vụ (`AI_<TASK>_PROVIDER/MODEL/FALLBACK`), `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, kết nối Postgres (schema ledger), MinIO, địa chỉ service auth. Cấu hình theo mẫu routing của RoleCue.
- **auth (Better Auth)**: `BETTER_AUTH_SECRET`, URL gốc, kết nối Postgres, Google client id/secret, khoá Resend.
- **backend**: như 5.2 + `AI_SERVICE_URL`, token gọi ai-service, `RESEND_API_KEY`, cấu hình MinIO.
- **frontend**: tách biến **build-time** `NEXT_PUBLIC_*` (không phải secret) khỏi biến chạy ở server; không đọc biến không có tiền tố trong client component.

### 5.4 Đường sang SOPS (theo mẫu LiftPing/RoleCue)

1. **Kiểm kê** biến theo 5.2/5.3: phân loại *secret* / *cấu hình* / *build-time public*. Chỉ secret vào file mã hoá; cấu hình thường để trong compose.
2. **`.env.example`** cho từng thành phần (chỉ tên + giá trị giả rõ ràng); CI kiểm biến dùng trong compose **khớp** `.env.example` (đúng như job của LiftPing) và compose prod dùng `${VAR:?Required}` để thiếu là lỗi, không rơi về mặc định.
3. **`.sops.yaml`**: `creation_rules` theo `path_regex` cho `secrets.<env>.enc.env`; người nhận là khoá `age` của chủ dự án **và** khoá `age` của doco-cd trên VPS (LiftPing đã dùng hai người nhận; khoá của chủ dự án giữ ngoài repo).
4. **File `secrets.prod.enc.env`** commit vào git; `.doco-cd.yaml` khai `compose_files` + `env_files` trỏ đến nó.
5. **Hàng rào chống lộ**: `.gitignore` chuẩn (`.env*` + `!.env.example`, `*.pem`, `*.key`, `*.tfstate`, `.terraform/`, `terraform.tfvars`, `__pycache__/`, `.venv/`, `output/`), gitleaks trong CI (PR + hằng tuần toàn lịch sử, như `secret-scan-history.yml` của RoleCue), pre-commit hook local, và một kiểm tra CI rằng mọi `*.enc.env` có phần siêu dữ liệu của SOPS (không phải văn bản thường).
6. **Xoay vòng**: vì lịch sử cũ từng lộ (`docs/audit/backend.md` §3.1), **không dùng lại bất kỳ giá trị nào** từ ba file `.env` cũ; mọi khoá v2 tạo mới. Khoá MinIO và Foundry là khoá riêng của BandUp.
7. **Không** để secret làm đối số `build-arg` hoặc nằm trong layer image (Trivy `scanners: secret` bắt việc này).

> **Chưa kiểm chứng:** cách doco-cd giải mã trên VPS (nơi đặt khoá `age`, quyền) chưa được đọc từ tài liệu; chưa xem cấu hình thật của VPS. Cần chủ dự án/ tài liệu VPS xác nhận.

---

## 6. Câu 3 — Danh sách dọn dẹp repo

Quy tắc: **mỗi dòng đúng một quyết định**. 🗑️ xoá khỏi cây (lịch sử git vẫn giữ); 📦 giữ nguyên làm lịch sử (spec quyết định chỉ cho `aws-infrastructure/`); ➡️ chuyển (nơi đích ghi rõ); ✏️/🔁 giữ nhưng sửa/viết lại. Đây là đề xuất của BAND-3; phần đã thực hiện ghi ở 6.5.

### 6.1 Python AI

| Đường dẫn | Quyết định | Lý do |
|---|---|---|
| `ai-services/` | ➡️ **Chuyển**: lấy `schemas.py`, khung `writing_evaluator.py`, mẫu `flashcard_generator.py`, ý tưởng `gemini_client.py` sang `ai-service/` mới (tên chốt ở BAND-4), rồi xoá thư mục này | Không chạy được như service (xem mục 1); nội dung dùng lại nằm ở mục 2.2. |
| `writing_ai/` (gồm `main.py`, `writing_evaluator.py`, `requirements.txt`, `writing_sample.json`) | 🗑️ Xoá | Prototype CLI IELTS; bản tốt hơn ở `ai-services/`. Trước khi xoá trích prompt `generate_improvement_suggestions` (xem 3). |
| `writing_ai/output/20250928_192222/` | 🗑️ Xoá | Kết quả chạy thử (bài luận mẫu + JSON), không phải đầu vào của gì. |
| `speaking_ai/` (gồm `main.py`, `gemini_evaluator.py`, `requirements.txt`, `speaking_sample.json`) | 🗑️ Xoá | Prototype Whisper + Gemini; kéo `torch`/`transformers` vào `requirements.txt`. |
| `speaking_ai/IELTS_spk_3.mp3` (1,6 MB) | 🗑️ Xoá | Bản ghi giọng người nói chưa rõ nguồn/đồng ý, trong repo public. Nếu cần mẫu hiệu chỉnh chấm Nói thì lưu ở kho riêng (xem mục 8, D5). |
| `speaking_ai/output/` | 🗑️ Xoá | Kết quả chạy thử. |
| `flashcard/` (mã, `README.md`, `web_ui.py`, `rag/`, `rag_pipeline.py`…) | 🗑️ Xoá | RAG local (FAISS + Streamlit) không thuộc v2; có bản Lambda trùng. |
| `flashcard/Eve.pdf`, `flashcard/RAG.pdf` (2,1 + 1,7 MB) | 🗑️ Xoá | PDF học thuật bên thứ ba dùng làm đầu vào thử, không liên quan nội dung; không rõ giấy phép phân phối lại. |

### 6.2 AWS (`aws-infrastructure/`) — 📦 giữ làm lịch sử (spec mục 4 E0.1)

Toàn bộ thư mục giữ nguyên; **chỉ thêm** (đề xuất, mức nhỏ): một `README.md` đầu thư mục ghi "lưu trữ, không dùng, không chạy" và một `.gitignore` (mục 5.1). Lưu ý để người sau biết: `lambda/build-all.sh:298` phụ thuộc `ai-services/src`; khi xoá `ai-services/` thì build Lambda cũ gãy, chấp nhận được vì đã là lịch sử (xem mục 8, D4). Các file bên trong có vấn đề đã ghi ở 2.2 (RAG không dựng lại được, `secure-ai-evaluator` không kiểm chữ ký) nhưng **không sửa**.

### 6.3 Dữ liệu: crawler và seed

| Đường dẫn | Quyết định | Lý do |
|---|---|---|
| `crawler/web_scraping/parser/` (16,2 nghìn dòng, kể cả `gemini_enhancement/` 5 nghìn dòng) | 🗑️ Xoá | Cào một trang luyện thi bên thứ ba (`url_generator.py:18`), phụ thuộc Gemini, khai báo thêm Firecrawl trong `requirements.txt` (không thấy dùng trong `parser/*.py`), chạy trên Windows; backend đã định gỡ công cụ crawl (`docs/audit/backend.md` §2 #5); spec v2: "không crawl". Công cụ nhập đề của E2 viết mới. |
| `crawler/web_scraping/IELTS_PROCESSING_COMPLETE_GUIDE.md`, `requirements.txt` | 🗑️ Xoá | Hướng dẫn riêng của công cụ trên, đường dẫn ổ `e:\`. |
| `crawler/test_viewer/` | 🗑️ Xoá | Trình xem Flask cho JSON crawler, có `start.bat`. |
| `crawler/web_scraping/parsed/` (10 file, 472 KB) và `parsed_enhanced/` (10 file, 504 KB) | ➡️ **Chuyển ra khỏi repo public** (kho riêng của chủ dự án) | Xem 6.3.1: nội dung bên thứ ba, chưa có cấu trúc câu hỏi; spec ghi "còn dùng để nhập lại IELTS sau". |
| `data-seed/` | 🗑️ Xoá | Bun + faker ghi thẳng vào DB, vượt mặt ứng dụng (`docs/audit/backend.md` §2 #4); thay bằng migration dữ liệu dev của Flyway. `BLOG_IMAGES` (`seed.ts:18-27`) trỏ tới khoá ảnh trong bucket đã gỡ. |

#### 6.3.1 Dữ liệu crawler: còn dùng được không (đo trên 20 file)

- Mỗi file là một đề Đọc IELTS: 3 đoạn văn (HTML) + 40 đáp án = 10 đề × 3 đoạn × 40 đáp án ở **cả hai** thư mục (đo bằng script đọc JSON, không có đề thiếu đáp án).
- Trường: `passages[]` (HTML), `answers.passage{1-3}` (`html`, `answers[]`), `metadata`; `parsed_enhanced` thêm `questionTypes` (40 mã loại câu/đề). **Không có trường `questions` có cấu trúc.** Script tìm dấu hiệu câu hỏi (thẻ `<input` hoặc chữ "Questions N") trong `content` thấy ở **10/30 đoạn** (mỗi đề đúng một đoạn); câu hỏi của 20 đoạn còn lại nằm ở đâu thì chưa xác định (có thể trong `answers.*.html`, chưa kiểm). Nên muốn nhập vào `Question` phải tách thêm một lần nữa (công cụ nhập đề E2 làm việc này).
- Nhiễm quảng cáo: 4/10 file `parsed` còn ảnh từ máy chủ quảng cáo (`ad.plus`); `parsed_enhanced` đã lọc gần hết, còn 2 file trỏ ảnh về trang nguồn.
- Chỉ có **Đọc IELTS** (không có Nghe/Nói/Viết đã cào xong dù hướng dẫn nói 111/50/50/24 đề); không có audio.
- 🟠 **Vấn đề bản quyền**: đây là nội dung cào từ một trang luyện thi, commit vào repo **public**; trong khi spec mục 3 ghi "không crawl" và "đề từ sách/cộng đồng chỉ dùng riêng". Cần chủ dự án quyết định (mục 8, D5). Gỡ khỏi cây không xoá khỏi lịch sử.
- Kết luận: **giá trị thấp** cho v2 (không phải VSTEP, thiếu cấu trúc câu hỏi, có thể phải nhập lại), nên không đáng giữ trong repo.

### 6.4 CI, build, container

| Đường dẫn | Quyết định | Lý do |
|---|---|---|
| `Jenkinsfile` | 🗑️ Xoá | Cú pháp lỗi (4.1), AWS ECR/ECS đã gỡ. |
| `backend/buildspec-backend.yml`, `frontend/buildspec-frontend.yml` | 🗑️ Xoá | CodeBuild/ECR đã gỡ. |
| `.github/workflows/check.yaml` | 🔁 Thay | Viết lại theo khung 4.4, tách deploy khỏi PR. |
| `.github/workflows/deploy.yaml` | 🔁 Thay | Gộp vào pipeline `publish` mới (GHCR, digest). |
| `compose.yml` | 🔁 Thay | Tách compose dev và compose prod (4.3). |
| `backend/Dockerfile` | ✏️ Sửa | Bật `USER appuser`; Java 25; cờ heap; `HEALTHCHECK`; bỏ `-DskipTests` ở image (test chạy ở CI); đặt `<finalName>`; bỏ khối CloudFront (comment). |
| `backend/README.Docker.md` | 🗑️ Xoá | Sinh sẵn từ `docker init`, nội dung mẫu ("ứng dụng ở cổng 2024"). |
| `backend/.dockerignore` | ✏️ Sửa | Thêm `.env*` (hiện `**/.env` không khớp `.env.backend`), `key*/`, `*.pem`; bỏ mẫu của Gradle/NetBeans thừa. |
| `frontend/Dockerfile`, `frontend/.dockerignore` | ✏️ Sửa (tạm) | Frontend sẽ viết lại (BAND-2); trong lúc đó: một runtime, base image còn hỗ trợ, `HEALTHCHECK`, `.dockerignore` thêm `.env*`, `.next`. |
| `frontend/package-lock.json` | 🗑️ Xoá | Giữ `bun.lock` (Dockerfile, CI, RoleCue đều dùng bun). |
| `.gitignore` (gốc), `backend/.gitignore`, `data-seed/.gitignore` | ✏️ Sửa | Theo 5.1/5.4 (`data-seed/` bị xoá nên bỏ luôn). |
| `docs/bandup-architecture.jpg` | 🗑️ Xoá (đã xoá ở `b41a2e9`; README mới dùng sơ đồ mermaid) | Sơ đồ kiến trúc AWS cũ (CloudFront, ECS Fargate, API Gateway→SQS→Lambda→DynamoDB, Cognito, Bedrock); **không khớp** code thật (code dùng JWT tự viết và Gemini, không Cognito/Bedrock) nên còn gây hiểu nhầm. |
| `README.md` (gốc) | ✏️ Viết lại | Sau BAND-4 (`docs/audit/backend.md` §2 #1). |

> Các mục ngoài phạm vi (`backend/src/main/resources/static/*.html`, `test-data-quizlet-stat.sql`, `frontend/public/` 59 MB ảnh nền) thuộc BAND-1/BAND-2; ghi lại để khỏi sót: `frontend/public/` chiếm 59 MB trong 30 file (mỗi ảnh nền phòng 2–7 MB), nên được tối ưu hoặc đưa lên MinIO khi viết lại frontend.

### 6.5 Trạng thái thực hiện (BAND-8, 2026-12-21)

- **Đã xoá:** `.github/workflows/` (cả hai file), `Jenkinsfile`, hai file `buildspec`, `backend/README.Docker.md`, `writing_ai/`, `speaking_ai/`, `flashcard/`, `crawler/`, `data-seed/`, `frontend/package-lock.json`.
- **Đã sửa:** `.gitignore` gốc, `backend/.dockerignore`, `frontend/.dockerignore`; thêm `aws-infrastructure/README.md`; viết lại `README.md` gốc.
- **Quyết định D5:** JSON Đọc IELTS (`crawler/web_scraping/parsed*`) bị xoá hẳn khỏi cây, **không lưu bản sao**; chủ dự án chấp nhận chỉ còn trong lịch sử git. Không tạo tag lưu trữ.
- **Chưa làm (thuộc task khác):** `ai-services/` (đợi ai-service mới), `compose.yml`, hai Dockerfile, `backend/.gitignore`, CI mới (BAND-9).

---

## 7. Giữ / sửa / thay (tóm tắt theo thành phần)

| Thành phần | Giữ | Sửa | Thay/Bỏ |
|---|---|---|---|
| Lớp AI | Ý tưởng: retry, ngắt mạch, bảng model theo tính năng, `EvaluationMetadata`, schema Pydantic | Khung chấm Viết, cách chia lô sinh thẻ | Client Gemini REST, `cache_manager`, `validators`, RAG, Whisper, đường chấm audio gốc |
| Prompt | Khung JSON theo tiêu chí + `quoted_examples`; hướng dẫn "chỉ phân tích lời thật của học viên"; `improvement_suggestions` | Tiêu chí/thang VSTEP (cần nguồn ULIS) | Neo điểm IELTS, prompt "audio gốc" |
| Hạ tầng AWS | Giữ cả thư mục làm lịch sử | — | Không dùng nữa |
| Dữ liệu | — | — | `crawler/`, `data-seed/` (JSON Đọc IELTS chuyển ra kho riêng) |
| CI/CD | Ý tưởng job `frontend-ci` (tsc + lint) | — | Toàn bộ workflow, Jenkinsfile, buildspec |
| Container | Dockerfile backend nhiều tầng + cache Maven + layer Spring Boot | Root → non-root, healthcheck, heap, Java 25 | `compose.yml` cũ |
| Secret | Mô hình "secret không nằm trong code" | `.gitignore`, `.env.example`, kiểm CI | `.env` ba file thường → SOPS |

---

## 8. Cần chủ dự án chốt

| # | Câu hỏi | Khuyến nghị |
|---|---|---|
| D1 | Sổ chi phí AI: ai-service tự ghi Postgres (schema riêng) hay trả `usage` cho backend ghi? | Ai-service tự ghi (2.4). |
| D2 | Cấu hình deploy (compose prod, `.doco-cd.yaml`, file SOPS) ở **repo này** hay **repo deploy riêng** như LiftPing? | Quyết sau khi đọc tài liệu doco-cd; mặc định bắt chước LiftPing (repo riêng) nếu muốn tách quyền ghi secret khỏi CI app. |
| D3 | Tên và vị trí thư mục ai-service mới; framework web (spec mục 10 để ngỏ) | Chốt ở BAND-4. |
| D4 | Có xoá `ai-services/` khi chuyển, chấp nhận Lambda cũ (trong `aws-infrastructure/`) không còn build được? | Có: đã là lịch sử (spec). |
| D5 | JSON Đọc IELTS cào từ trang bên thứ ba và mp3 Nói mẫu: gỡ khỏi repo public? Gỡ khỏi cây không xoá khỏi lịch sử, muốn xoá hẳn phải viết lại lịch sử (repo vừa được làm sạch một lần). | Gỡ khỏi cây ngay; lưu bản cần dùng ở kho riêng; không cào lại. |
| D6 | Mức chặn của Trivy: HIGH/CRITICAL chặn hay chỉ báo cáo ở giai đoạn đầu? | Misconfig+secret chặn, lỗ hổng chỉ báo cáo (như RoleCue) rồi siết dần. |
| D7 | Xác thực phòng nói live: **token ngắn hạn do backend cấp** (spec mục 6) hay **cookie phiên Better Auth** như RoleCue (2.7)? | Quyết ở BAND-4; nếu giữ token: một lần dùng, hết hạn ngắn, ai-service kiểm lại gói theo chu kỳ. |
| D8 | Tắt hai workflow hiện có ngay (`check.yaml`, `deploy.yaml`) cho tới khi có CI mới? Mục 1 ý 1 chỉ đúng nếu Actions đang bật và các secret deploy còn hiệu lực (chưa kiểm). | Tắt (vô hiệu hoá Actions trên fork hoặc xoá hai file) trước, viết CI mới sau. |

---

## 9. Chưa kiểm chứng

- **Không build/chạy** image, Lambda, Terraform, CI; không đo bộ nhớ hay kích thước image. Con số bộ nhớ ở 4.5 là ước tính.
- **doco-cd và VPS**: chưa đọc tài liệu doco-cd; chưa thấy cấu hình `opengym`; chưa xác nhận phiên bản Redis/pgvector có trên `core_*`, cấu hình mạng `infrastructure` dùng chung, hay chỗ đặt khoá giải mã. Mẫu lấy từ repo deploy của LiftPing.
- **Tiêu chí chấm Viết VSTEP và trọng số**: chưa có nguồn; không điền.
- **Chi phí Foundry/Azure Speech** thực tế: dựa vào ước tính của spec (mục 5) và số hạn mức F0 từ `ai-cost.md` của RoleCue (ghi tại ngày 2026-12-10), chưa kiểm với hợp đồng/deployment của BandUp.
- **RoleCue**: bản đang đọc **lùi 28 commit** so với nhánh gốc của nó (checkout cục bộ), nên tài liệu có thể đã đổi. Đã đọc: `ai-cost.md` (đủ), `interview-ws-protocol.md` (**khoảng 330/795 dòng**: §1-3 là kết nối, khung tin, trạng thái; §6-11 là giới hạn, mã đóng, kết nối lại, ranh giới STT, cấu hình, socket nghe), `ci.yml` (đủ phần ci + publish), `secret-scan-history.yml`, `.gitleaks.toml`. **Chưa đọc**: §4-5 của giao thức (lược đồ từng loại tin, hỏi thêm, câu hỏi ngược), mã engine/hub bằng Go, mã provider/fallback chi tiết (chỉ đọc chú thích routing trong `.env.example` và tên kiểu trong `config/ai.go`), và `auth/` (Better Auth) ngoài README đầu trang. Cách Spring/ai-service xác minh phiên vẫn là mục để ngỏ ở spec mục 10.
- **Chạy CI cũ**: chưa kiểm fork có bật GitHub Actions hay còn secret `DOCKER_*`/`SERVER_*`; kết luận 🔴 ở mục 1 ý 1 dựa trên nội dung file workflow, không dựa trên lịch sử chạy. Cũng chưa kiểm namespace GHCR hardcode trong `deploy.yaml:43-44` (thuộc org cũ) còn quyền ghi hay không.
- **Cloudflare Tunnel → `core_nginx`**: không có cấu hình nào trên máy audit; chỉ có phần liên quan WebSocket ở 2.7 (ping giữ kết nối) và `compose` bỏ cổng công khai (4.3).
- **PayOS**: biến cấu hình không nằm trong `application.properties`; chưa tìm nơi nạp.
- **`gitleaks`**: chỉ quét bản fork này với cấu hình mặc định (không có `.gitleaks.toml`); chưa quét repo org gốc; chưa quét ảnh/Docker layer.
- Phần **frontend** (cả Dockerfile) chỉ đọc ở mức hạ tầng; nội dung thuộc BAND-2.
