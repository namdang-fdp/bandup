# BAND-75: Đưa ai-service lên VPS

2026-12-24 · **Owner đã duyệt** · Liên quan: [BAND-31](2026-12-22-band-31-ghcr-gitops-design.md), [BAND-39](2026-12-23-band-39-foundry-speech-design.md), [ADR-005](../../adr/005-ai.md), [ADR-009](../../adr/009-delivery.md), [ADR-010](../../adr/010-vps.md)

## Mục tiêu

ai-service chạy trên production, chỉ gọi được từ mạng nội bộ, phát hành và rollback như ba app kia. Task này **chưa cho người học dùng AI**: backend chưa được nối vào.

Ngoài phạm vi: `/ws/speaking` (BAND-76), tính năng dùng AI (BAND-24 và sau đó), role DB riêng cho ai-service (xem lại ở BAND-76, theo ADR-010).

## Owner đã chốt (2026-12-24)

Theo mọi đề xuất dưới đây. Q4: owner cho phép agent chạy, schema đã tạo cùng ngày.

| # | Câu hỏi | Đề xuất |
|---|---|---|
| Q1 | Chạy provider thật ngay hay bản giả trước? | **Thật ngay, nhưng chưa nối backend.** Xem [bên dưới](#q1-provider-thật-hay-giả) |
| Q2 | Lấy khoá AI cho production ở đâu? | Dùng lại khoá trong `.env` của repo chính. Bạn cho phép thì tôi mã hoá vào SOPS, không in ra. `AI_SERVICE_KEY` tạo mới. Đổi lại: máy dev và production chung hạn mức miễn phí, và lộ một bên thì phải đổi cả hai |
| Q3 | Ngưỡng cảnh báo chi phí mỗi tháng? | 5 USD như `.env` hiện tại, báo về cùng webhook. Chỉ báo, không chặn cuộc gọi |
| Q4 | Ai tạo schema `ai_cost` trên DB production? | Bạn chạy một lệnh SQL, hoặc cho phép tôi chạy. Xem [bước 1](#các-bước-lên-production) |

## Q1: provider thật hay giả

Lý do chờ BAND-51 không còn, vì trang riêng tư đã merge. Có hai công tắc riêng: `AI_PROVIDER` ở ai-service, và `AI_SERVICE_URL` ở backend. Chữ của người học chỉ tới được AI khi công tắc thứ hai bật.

| Cách | Được | Mất |
|---|---|---|
| **A. Thật, chưa nối backend (đề xuất)** | Kiểm được khoá, một lượt gọi thật và dòng chi phí. Production không bao giờ có điểm giả | Phải có đủ khoá ngay |
| B. Giả, chưa nối backend | Chưa cần khoá | Không kiểm được lượt gọi thật. Sau này phải đổi thêm một lần. BAND-24 cấm nối production với bản giả |
| C. Thật và nối backend luôn | Xong một lần | Chưa có màn hình chấm, và `/privacy` phải đổi cùng lúc |

Với A, `/privacy` **chưa đổi trong task này**: chưa có dữ liệu người học nào đi tới AI, và bạn đã chốt trang chỉ nói về thứ đang chạy. PR nối backend phải làm ba việc cùng lúc:

1. Thêm vào `bandup-backend`: `AI_SERVICE_URL: http://bandup-ai:8000` và `AI_SERVICE_KEY`. Tên biến này lấy từ BAND-24.
2. Cập nhật `/privacy` (vi, en, ngày) bằng chữ ở phụ lục spec BAND-51.
3. Kiểm lại Zero Data Retention của Groq.

BAND-24 đã merge (PR #60). Việc nối nên là một task nhỏ, đi cùng màn hình chấm. Bản phát hành chứa code `/privacy` phải lên trước hoặc cùng lúc với công tắc.

## Đã kiểm tra

Trên VPS tôi chỉ đọc, không đổi gì.

- **DB production chưa có schema `ai_cost`**, và `bandup_app` không có quyền tạo schema. Migrate sẽ lỗi nếu chưa làm bước 1.
- **Đủ RAM:** còn khoảng 4,7 GB. Backend dùng 424 MiB, frontend 88, auth 35. ai-service rảnh dùng 132 MiB (đo trên máy ở chế độ thật).
- **Đủ kết nối DB:** đang dùng 20/100, ai-service mở tối đa 15.
- **Từ internet:** `/internal/costs` và `/readyz` trên tên miền BandUp hiện trả 404. nginx chặn `/internal`, và không có route nào tới ai-service.

Tôi thử hành vi Compose trên máy với container mẫu (Compose 5.8.1). doco-cd nhúng Compose riêng, nên bằng chứng cuối vẫn là lần chạy trên VPS.

| Tình huống | Kết quả |
|---|---|
| Thêm service AI, service khác giữ nguyên | Service khác không khởi động lại |
| Bản phát hành đổi mọi image, migrate AI lỗi, khai như `bandup-migrate` | **Cả web đứng**: auth, backend, frontend đã bị thay nhưng không được khởi động |
| Như trên, thêm `required: false` | Web chạy bình thường, chỉ phần AI lỗi |
| Digest toàn số 0, không có profile | Lỗi kéo image, cả lần deploy hỏng |
| Digest toàn số 0, nằm trong profile đang tắt | Không ảnh hưởng gì |
| Thiếu biến bắt buộc, dù profile đang tắt | Cả file lỗi |
| Tắt profile sau khi đã chạy | Container AI **vẫn chạy**, không tự gỡ |

## Thiết kế

### Image và bot phát hành

- Thêm `ghcr.io/namdang-fdp/bandup-ai`, build từ `ai-service/`, vào job `images`, `publish` và danh sách của bot.
- Đổi code `ai-service/` cũng tạo bản phát hành. Giữ luật BAND-31: một bản phát hành là một commit, build cả bốn image. Hệ quả: đổi riêng ai-service vẫn khởi động lại cả bốn app, như khi đổi riêng frontend hiện nay.
- Bot liệt kê thêm migration của `ai-service/migrations`. Nó cũng cảnh báo: revert qua một migration AI thì bước migrate lỗi, và ai-service bản cũ chạy trên schema mới.

### Compose production

| Service | Khai báo |
|---|---|
| `bandup-ai-migrate` | Chạy một lần `python -m bandup_ai.migrate`, 256 MB, tắt healthcheck |
| `bandup-ai` | Chờ migrate với `required: false`, 256 MB, `stop_grace_period: 40s`, `restart: unless-stopped` |

- **Lỗi AI không làm đứng web.** `required: false` giữ cho migrate lỗi không chặn service khác, và không app nào `depends_on` ai-service. Nếu migrate lỗi mà ai-service vẫn khởi động được, nó chạy với schema cũ cho tới khi sửa. Vì vậy sau mỗi bản có migration AI phải xem log migrate.
- **Không có đường công khai:** không `ports`, không thêm route nginx hay Tunnel. App khác trên cùng mạng Docker vẫn kết nối được, nhưng `/internal/*` đòi `AI_SERVICE_KEY`.
- **`profiles: [ai]` lúc đầu.** Merge vào `main` là deploy, mà digest thật chỉ có sau khi `main` build xong. Profile giữ hai service ở trạng thái tắt cho tới khi bạn cho phép, nên merge PR này không chạy ai-service.
- `check.sh` phải bật mọi profile khi kiểm, nếu không nó bỏ sót hai service này.

### Secret

Thêm vào `secrets.prod.enc.env` trong PR này, vì thiếu biến thì cả stack không deploy được:

`AI_DATABASE_URL`, `AI_SERVICE_KEY`, `AZURE_FOUNDRY_ENDPOINT`, `AZURE_FOUNDRY_API_KEY`, `AZURE_SPEECH_REGION`, `AZURE_SPEECH_KEY`, `GROQ_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_AI_API_TOKEN`, `AI_MONTHLY_ALERT_USD`, `AI_ALERT_WEBHOOK_URL`.

`AI_PROVIDER: real` ghi thẳng trong compose: không phải bí mật, và đổi nó phải thấy được khi review. Repo public nên bản mã nằm mãi trong lịch sử Git, như đã chấp nhận ở BAND-31.

### File sửa

`ci.yml`, `deploy/` (`compose.prod.yaml`, `secrets.prod.enc.env`, `propose-release.sh`, `check.sh`, hai file test, README), `ai-service/README.md`, ADR-009, ADR-010. Thư mục là `ai-service` còn image là `bandup-ai`, nên matrix của CI cần tách hai tên.

## Các bước lên production

| # | Việc | Ai |
|---|---|---|
| 1 | Tạo schema bằng tài khoản quản trị DB: `CREATE SCHEMA ai_cost AUTHORIZATION bandup_app; REVOKE ALL ON SCHEMA ai_cost FROM public;` | Đã xong |
| 2 | Merge PR này. CI đẩy bốn image, bot mở PR digest | Owner |
| 3 | Đổi package `bandup-ai` trên GHCR sang public. Package mới thường ở chế độ riêng tư | Owner |
| 4 | Merge PR digest. ai-service vẫn tắt | Owner |
| 5 | Merge PR bật: chỉ xoá hai dòng `profiles` | Tôi mở, owner merge |
| 6 | Kiểm trên VPS theo bảng dưới | Tôi, khi được phép |

Kaneo ghi một PR, nhưng cần thêm PR bật ở bước 5 vì digest chưa tồn tại lúc PR này merge.

**Rollback**

- Bản ai-service lỗi: revert PR phát hành. Cách này đưa cả bốn app về bản trước. Qua một migration AI thì phải kiểm lại ai-service, vì bản cũ chạy trên schema mới.
- Tắt hẳn ai-service: đặt `scale: 0` cho `bandup-ai`. Đừng thêm lại `profiles`, vì container vẫn chạy.

## Nghiệm thu

| Tiêu chí | Cách kiểm | Khi nào |
|---|---|---|
| Bot ghim cả bốn image, cảnh báo migration AI | Test của `propose-release.sh` | Trong PR |
| `check.sh` thấy service trong profile | Thêm ca thử: service trong profile thiếu digest phải bị từ chối | Trong PR |
| Migrate AI lỗi không làm đứng web | Chạy compose production trên máy với image build tại chỗ | Trong PR |
| `scale: 0` gỡ được container | Như trên | Trong PR |
| healthz, readyz đạt | Gọi từ trong container | Bước 6 |
| Internet không tới được | Gọi `/internal`, `/healthz`, `/readyz` qua tên miền công khai | Bước 6 |
| Service khác không khởi động lại | So giờ khởi động của ba app trước và sau bước 5 | Bước 6 |
| Một lượt gọi thật và dòng chi phí | Đưa `tests/live_llm.py` qua stdin của `docker exec -i bandup-ai python -`, vì image không chứa thư mục test. Dưới 0,02 USD và 8 lượt Groq. Script tự so token với sổ | Bước 6, nếu chọn A |
| RSS | Đo lúc rảnh và sau lượt gọi thật, chỉnh giới hạn nếu cần | Bước 6 |
| Rollback | Bản phát hành có ai-service kế tiếp: revert rồi áp lại. Web gián đoạn ngắn hai lần, nên hỏi bạn trước | Sau bước 6 |

## Rủi ro

- **Cấu hình AI sai thì ai-service khởi động lại liên tục.** Web không bị ảnh hưởng vì chưa app nào gọi nó.
- **Sổ production có dòng chi phí thử**, với user ID ngẫu nhiên. Giữ nguyên, vì đó là tiền thật đã trả.
- **Azure Speech đang ở gói F0** dùng chung với dự án khác. Cần xem lại hạn mức trước khi mở tính năng nói.
