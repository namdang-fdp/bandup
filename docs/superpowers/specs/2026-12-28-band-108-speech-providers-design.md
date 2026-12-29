# BAND-108: Tách việc chuẩn bị bài nghe khỏi giờ nói của người học

**Owner đã giao làm** · 28/12/2026 · Kaneo BAND-108

## Mục đích

Hiện mọi việc có tiếng nói dùng chung một key Azure miễn phí (F0): mỗi lúc một lượt, 5 giờ mỗi tháng. Đăng một cuốn Cambridge là hết phần của người học, và hai người không vào phòng nói cùng lúc được.

Sau task này:

- Đăng bài nghe không tốn giờ Azure và không làm ai phải chờ.
- Nhiều người nói cùng lúc được.
- Phần trả tiền có trần, chạm trần thì dừng, báo người học và báo admin.

**Không làm ở đây:** dịch bù bài thiếu bản dịch (BAND-109), nhận xét Speaking (BAND-115), AWS trong phòng nói, tính năng mới nào dùng AWS, đổi cách chấm điểm.

## Owner đã chốt

| Việc | Quyết định |
|---|---|
| Tìm mốc giờ của câu | Amazon Transcribe trước, Groq dự phòng. Viết kiểu adapter để sau này lắp bên khác |
| Người học nói | Giữ key F0, thêm key S0 riêng cho phần tràn |
| Phần F0 của BandUp | 2 giờ mỗi tháng, vì dự án khác dùng chung key |
| Trần S0 | 10 USD mỗi tháng, hết thì báo bận và báo admin |
| Chạm 7 USD | Nói theo thôi dùng S0, phần còn lại dành cho phòng nói |
| Nói theo | Từ 150 xuống 50 câu mỗi người mỗi ngày |

## Phương án

| | Cách | Được | Mất |
|---|---|---|---|
| **A** | **AWS và Groq lo bài nghe, F0 rồi S0 lo người học** | Dùng credit sẵn có, người học không chờ nội dung | Thêm hai bên nhận audio, thêm key |
| B | Chuyển hết sang S0 | Ít code nhất | 17 cuốn Cambridge còn lại tốn khoảng 32 USD thay vì 13 USD, phần nền ăn vào trần của người học |
| C | Groq trước, AWS dự phòng | Gần như miễn phí | Mốc giờ kém hẳn, xem bảng dưới |

Owner chọn **A**. Số đo thử ngày 28/12/2026, so với mốc của Azure, tính câu lệch không quá 0,3 giây ở cả đầu và cuối:

| | VOA | Cam 18 Test 1 Part 3 |
|---|---|---|
| AWS, cả 39 bài VOA (722 câu) | 93,9% | 100% |
| AWS, trên 16 bài đã thử với Groq | 94,2% | 100% |
| Groq `whisper-large-v3`, 16 bài | 50,5% | 62,5% |
| Groq `whisper-large-v3-turbo`, 16 bài | 49,7% | 47,3% |

Groq chỉ để bài vẫn đăng được khi AWS hỏng. Bài do Groq làm có thể bị cắt mất đầu hoặc cuối câu.

## Thiết kế

```mermaid
flowchart TD
    A[Đăng bài nghe] --> B[AWS Transcribe]
    B -->|lỗi hoặc quá giờ| C[Groq]
    C -->|lỗi| D[Job thử lại sau]
    E[Người học nói] --> F{F0 rảnh và còn giờ?}
    F -->|có| G[F0]
    F -->|không| H{S0 còn tiền?}
    H -->|có| I[S0]
    H -->|không| J[Báo bận, trả lượt]
```

### 1. Bài nghe: AWS rồi Groq

- Áp dụng cho `clip-preparation` và `transcript-draft` (`clips.py`). Cả hai dùng chung `LISTEN = Route({AWS_STT: 120, GROQ_STT: 90})`. Azure không còn trong đường này.
- Tên đích: `aws:transcribe` và `groq:whisper-large-v3`.
- Tách một Protocol nhỏ `Transcriber` chỉ có `transcribe(...)`. `SpeechProvider` kế thừa nó. **Thêm một bên mới** = một class có `transcribe`, một dòng giá, một tên trong `Route`.
- `sentence_times`, `MIN_MATCHED`, phiên âm và phần dịch giữ nguyên.
- Cả hai adapter gửi FLAC mã hoá từ PCM bằng `av`. Mười phút PCM là 19,2 MB; hai bên nhận tối đa 25 MB.

**AWS** (`aws_speech.py`):
- `boto3`, operation `TranscribeAudio`, `Media.MediaBytes`, `Language="en"`, vùng `ap-south-1`. Gọi trong thread, tắt tự thử lại, `read_timeout` ngắn hơn 120 giây.
- Đọc `TranscriptResponse.Results`: `Transcript`, và `Items` có `Content`, `StartTime`, `EndTime` tính bằng giây. Dấu câu không có giờ thì bỏ khỏi danh sách từ. Trả về một `Segment`, `accuracy` và `fluency` là `None`.
- AWS luôn đổi số thành chữ số ("one hundred" thành "100") và không tắt được. Bộ dóng câu hiện có chịu được mức này trong lần đo.

**Groq** (`groq_speech.py`): `POST /openai/v1/audio/transcriptions`, `response_format=verbose_json`, `timestamp_granularities[]=word`, `language=en`. Lần đo thấy gói miễn phí cho 1.800 giây audio mỗi giờ, 100 lượt mỗi ngày, quá thì trả 429.

**Lỗi**, cho cả hai:

| Lỗi | Kết quả |
|---|---|
| Không kết nối được, sai key, bị giới hạn lượt | `ProviderUnavailable`: không tính tiền, sang bên kế |
| 400, 5xx, trả lời không đọc được | `ProviderUnclear`: tính mức trần, sang bên kế |

Không bên nào được ném `ProviderRejected`, vì lỗi đó dừng cả operation. Cả hai hỏng thì operation thành `RETRYABLE` và `ClipPreparationJob` thử lại như hiện nay.

### 2. Khoá "mỗi lúc một lượt" chỉ còn của F0

`SpeechTurn` đang khoá mọi cuộc gọi. Sau task này:

- `transcribe` tới AWS hoặc Groq **không** giữ khoá.
- Cuộc gọi tới S0 **không** giữ khoá.
- Cuộc gọi tới F0 giữ khoá như cũ, kể cả đọc đề và giọng mẫu ở nền. Đọc giọng ở nền luôn dùng F0.
- `steps.transcribe` còn được phòng nói dùng để nghe lại một câu (`again`). Đường đó vẫn là Azure, không chuyển sang AWS hay Groq.

### 3. Người học: F0 trước, S0 khi tràn

S0 là một provider riêng trong sổ, tên `azure-speech-s0`, dùng lại class `AzureSpeech` với key khác. Giá F0 vẫn là 0 và hai bên đếm riêng được.

**Backend quyết định được dùng tài khoản nào, ai-service chọn cái đang rảnh.** Tiền và giới hạn nằm ở một chỗ, là backend, nơi admin sửa được.

`SpeechGate` mới (cùng kiểu với `AiGate`: đọc sổ, nhớ 1 phút, đọc nền) trả về danh sách tài khoản được phép:

| Tài khoản | Nói theo | Phòng nói |
|---|---|---|
| `FREE` | F0 tháng này dưới 2 giờ | F0 tháng này dưới 2 giờ |
| `PAID` | S0 tháng này dưới 7 USD | S0 tháng này dưới 10 USD |

- Tháng tính theo giờ Việt Nam như các mức khác. F0 đếm mọi giây của `azure-speech`, S0 cộng chi phí của `azure-speech-s0` gồm cả cuộc gọi chưa xác nhận.
- Không đọc được sổ và chưa có số nào của tháng này: chỉ cho `FREE`. Không bao giờ mở `PAID` khi không biết đã tiêu bao nhiêu.
- Danh sách rỗng: nói theo trả `SPEECH_OFF` và cờ mở ở trang bài nghe tắt; phòng nói trả `SPEAKING_UNAVAILABLE`. Kiểm trước khi trừ lượt.
- Danh sách đi trong trường `accounts` của `speech-assessments` và của `RoomPlanResponse`. ai-service hiểu thiếu trường là `["FREE"]`. Lúc release, nếu backend mới chạy trước ai-service cũ thì trường lạ bị từ chối và người học thấy báo bận cho tới khi ai-service mới lên. Chấp nhận khoảng này.

**Nói theo** (`assess`): `FREE` được phép và khoá đang rảnh thì F0. Không thì S0 nếu được phép. Không nữa thì chờ F0 tối đa 4 giây như hiện nay rồi báo bận. F0 từ chối vì dự án khác đang dùng thì thử S0 ngay trong cùng lượt.

**Phòng nói**: chọn **một tài khoản khi mở phòng và giữ tới hết buổi**, cho cả nghe và đọc.

- Chưa có phòng nào ở F0 và `FREE` được phép thì vào F0. Không thì S0. Không có chỗ nào thì `BUSY`, đường này đã trả lượt sẵn.
- `ROOMS` từ 1 thành 5, trong đó tối đa một phòng ở F0. `mem_limit` của `bandup-ai` thêm 60 MB (đã đo khoảng 15 MB mỗi phòng).
- Phòng ở F0 bị từ chối vì key đang bận: từ cuộc gọi kế tiếp chuyển hẳn sang S0 nếu được phép. Câu đang nói dở được nghe lại từ bản ghi bằng đường `again` sẵn có.
- Buổi đã mở thì được đi hết, kể cả khi vừa chạm trần. Cắt giữa câu trả lời tệ hơn vài xu.

**Trần 10 USD là trần cho buổi mới.** Buổi tốn nhất (15 phút nghe, 6.000 ký tự đọc) khoảng 0,34 USD, nên năm phòng mở sát trần có thể vượt tới khoảng 1,7 USD. Buổi thường khoảng 0,14 USD. Azure không tự dừng ở số tiền nào.

### 4. Giá trong sổ

Migration `005_speech_providers.sql` của ai-service, chỉ thêm dòng:

| Provider | Model | Đơn vị | USD mỗi triệu |
|---|---|---|---|
| `aws` | `transcribe` | SECOND | 116,666667 (0,42 USD mỗi giờ) |
| `groq` | `whisper-large-v3` | SECOND | 0 (gói miễn phí) |
| `azure-speech-s0` | `stt` | SECOND | 277,777778 |
| `azure-speech-s0` | `pronunciation` | SECOND | 361,111111 |
| `azure-speech-s0` | `tts-neural` | CHARACTER | 15 |

Trước khi viết migration, kiểm lại giá và mức tính tối thiểu mỗi lần gọi `TranscribeAudio`.

### 5. Admin

- `SPEECH_HOURS` đổi nghĩa thành "phần F0 của BandUp". Mặc định trong `application.yml` từ 5 thành 2. Production đã lưu sẵn số 5 nên owner phải tự đổi ở trang admin.
- Hai mức mới, mặc định trong `application.yml` và sửa được như các mức khác: `SPEECH_PAID_USD` = 10, `SPEECH_PAID_SHADOWING_USD` = 7. Đặt 0 là tắt S0.
- Cảnh báo mới `SPEECH_MONEY`, gửi Discord và hiện ở `/admin/alerts`: một lần khi chạm 7 USD, một lần khi chạm 10 USD. `SPEECH_HOURS` vẫn báo ở 80%.
- `/admin/money` hiện thêm S0 đã dùng trên trần.
- Sửa hai câu "Dùng giờ miễn phí của Azure Speech" và "Giờ Azure Speech miễn phí mỗi tháng" cho đúng, cả vi và en.

### 6. Người học thấy gì

- Nói theo: giới hạn mới là `RateLimit("practice-shadowing", 20, 50)`. Sửa mô tả API đang ghi 150.
- Câu "Phòng đang có người khác" không còn đúng khi có năm phòng. Đổi thành "Phòng nói đang kín chỗ. Bạn không mất lượt, thử lại sau vài phút."
- Trang riêng tư, cả vi và en: thêm **Amazon Web Services** (Mumbai, Ấn Độ) và **Groq**, nhận file âm thanh của bài nghe khi người soạn đăng bài hoặc nhờ chép lời. Bỏ ý đó khỏi dòng Microsoft Azure. Thêm hai bên vào câu về máy chủ ngoài Việt Nam. Giọng của người học vẫn chỉ gửi Microsoft Azure.

## Cấu hình

| Biến | Là gì |
|---|---|
| `AZURE_SPEECH_REGION_S0`, `AZURE_SPEECH_KEY_S0` | Key S0, đã có trong `.env` ở máy owner |
| `AWS_TRANSCRIBE_REGION` | `ap-south-1` |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Người dùng IAM chỉ có quyền `transcribe:TranscribeAudio` |

- Bắt buộc khi `AI_PROVIDER=real`, như các key khác. Thêm vào `config.py`, `.env.example`, `compose.yml`, `deploy/compose.prod.yaml` và SOPS.
- Key AWS được truyền thẳng vào client. Không để `boto3` tự tìm key trên máy.
- `AI_PROVIDER=fake` phải chạy đủ mọi đường mà không cần key nào. Agent trên cloud làm và test bằng đường này, **không cần và không được nhận key thật**.

## Thứ tự làm

Một nhánh, một PR. Mỗi bước có test và commit riêng.

1. ai-service: `Transcriber`, hai adapter, giá, đổi `LISTEN`, khoá chỉ còn cho F0.
2. ai-service: provider S0, `accounts`, chọn tài khoản cho nói theo và phòng nói, `ROOMS`.
3. Backend: `SpeechGate`, hai mức mới, `accounts`, cảnh báo, giới hạn 50.
4. Frontend: trang admin, câu báo bận, trang riêng tư. Sinh lại `schema.d.ts`.
5. Tài liệu: ADR-005 (câu "STT và TTS chỉ dùng Azure Speech" không còn đúng), `target.md`, hai README.

## Việc của owner khi release

- [ ] Tạo người dùng IAM và access key cho Transcribe. Tài khoản AWS hiện chưa có người dùng IAM nào, và chưa thử xem tài khoản kiểu mới này có cho tạo không.
- [ ] Đưa bốn key mới vào SOPS. Merge mà thiếu key thì ai-service không khởi động.
- [ ] Bật Zero Data Retention ở Groq.
- [ ] Đặt cảnh báo ngân sách 10 USD ở Azure cho S0, phòng khi sổ của BandUp tính sai.
- [ ] Ngay sau khi release: đổi `SPEECH_HOURS` trên production từ 5 thành 2.
- [ ] Nâng `AI_BUDGET_USD`, đang là 5, vì S0 và Transcribe cũng cộng vào đó. Mức này chỉ cảnh báo.

## Kiểm chứng

**Test tự động**, provider giả hoặc máy chủ giả:

- AWS lỗi, quá giờ, trả lời hỏng: Groq làm tiếp, sổ có hai dòng. Cả hai hỏng: thử lại sau, bài không bị đánh dấu xong.
- Một bài nghe đang chuẩn bị không làm một lượt nói theo phải chờ.
- F0 rảnh thì dùng F0. F0 bận, hết 2 giờ, hoặc bị từ chối thì sang S0.
- 7 USD: nói theo hết dùng S0, phòng nói vẫn vào được. 10 USD: cả hai dừng, không trừ lượt.
- Không đọc được sổ: không dùng S0.
- Hai phòng cùng lúc: một F0, một S0. Phòng thứ sáu nhận `BUSY` và được trả lượt.
- Phòng đang mở khi vừa chạm trần vẫn đi hết buổi.
- Thiếu trường `accounts` thì chạy như `["FREE"]`.
- Mỗi mốc cảnh báo chỉ gửi một lần trong tháng.
- Key không xuất hiện trong log hay thông báo lỗi.

**Thử thật trên production**, owner cùng xem, sau khi release:

1. Đăng một bài VOA: có mốc giờ, sổ ghi `aws`, F0 không tăng.
2. Hai người vào phòng nói cùng lúc, cả hai nói và nghe được.
3. Đăng Cam 17 Test 1, nghe thử 10 câu ngẫu nhiên. Ổn thì mới đăng phần còn lại, khoảng 0,8 USD cho cả cuốn.
4. Thử đường Groq bằng một script chạy tay trong `ai-service/tests/`, không làm hỏng key AWS trên production.

## Lưu ý

- Tháng 12/2026 F0 đã dùng khoảng 2,8 giờ cho bài nghe. Release trước ngày 1/1 thì phần 2 giờ của tháng đó đã hết, nên người học đi thẳng S0 cho tới đầu tháng.
- Quay lại: đặt `SPEECH_PAID_USD` = 0 để tắt S0 ngay. Muốn bỏ AWS hay Groq thì sửa `Route` và release lại.
- Bài đã có mốc giờ của Azure không làm lại.
- BAND-109 sửa cùng `clips.py`, nên làm sau khi task này merge.
