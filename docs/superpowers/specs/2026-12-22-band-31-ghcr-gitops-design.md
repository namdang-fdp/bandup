# BAND-31: Image GHCR và GitOps bằng doco-cd

2026-12-22 · Owner đã duyệt · Liên quan: [ADR-009](../../adr/009-delivery.md), [ADR-010](../../adr/010-vps.md), [kiến trúc đích](../../architecture/target.md)

## Mục tiêu

Merge code vào `main` thì CI build image, đẩy lên GHCR và bot mở PR đổi digest. Owner merge PR đó thì doco-cd trên VPS tự kéo về chạy. Không ai SSH để deploy, và rollback là revert PR.

Đợt này gồm `auth`, `backend`, `frontend`. Ngoài phạm vi: `ai-service` (sau BAND-16), mọi thay đổi trên VPS, DNS, Tunnel, nginx, DB và MinIO (BAND-32).

## Owner đã chốt (2026-12-22)

- Làm giống LiftPing: compose ghim digest, secret SOPS, doco-cd poll `main`, bot mở PR phát hành, owner merge.
- Cấu hình nằm trong `deploy/` của repo này, không tạo repo riêng.
- Image public trên GHCR.
- Không diễn tập doco-cd trên máy dev. Chạy đúng digest và rollback được kiểm trên VPS ở BAND-32.

## Đã kiểm tra

- **doco-cd đã chạy ổn định trên VPS.** Thêm BandUp chỉ là thêm một mục poll.
- **Commit không đụng stack thì không deploy lại.** Source của bản đang dùng so hash compose và các file compose dùng; ví dụ chính thức của bản đó cũng ghi vậy. Đây là đọc code, chưa chạy thử.
- **Container migrate chạy một lần rồi thoát là hợp lệ** khi service sau khai `service_completed_successfully`.
- **`DEPLOY_CONFIG_BASE_DIR` áp dụng cho cả instance** và không tìm lại ở gốc. Đổi nó thành `deploy/` thì LiftPing, đang để `.doco-cd.yaml` ở gốc, sẽ mất cấu hình.
- **Image backend hiện không build được trên máy sạch.** Image JDK thiếu `unzip`, nên `mvnw` tải Maven bản `.tar.gz` trong khi checksum ghim là của bản `.zip`. Thêm `unzip` thì build từ builder trống thành công (173 giây). Auth và frontend build sạch được (27 và 33 giây).
- **Frontend không cần biến môi trường.** Sau BAND-38 nó không đọc biến nào.
- **Auth chỉ nhận origin localhost hoặc `https://bandup.dorriss.com`**, nên không có domain staging riêng.

## Luồng

```text
PR code ──► CI: test, build thử image (không đẩy), kiểm deploy/
merge main ──► checks xanh ──► đẩy 3 image, tag sha-<commit>
           ──► bot mở hoặc cập nhật PR đổi 3 digest
owner merge PR đó ──► doco-cd: migrate ► auth ► backend ► frontend
revert PR đó ──► doco-cd chạy lại digest cũ
```

## Thiết kế

```text
.doco-cd.yaml                  # chỉ trỏ vào deploy/
deploy/
  compose.prod.yaml            # stack production, ghim digest
  secrets.prod.enc.env         # SOPS
  .sops.yaml                   # khoá công khai được phép giải mã
  check.sh                     # luật CI cho thư mục này
  propose-release.sh           # bot gọi để mở PR
  test/                        # test cho hai script trên
  README.md                    # phát hành, rollback, sửa secret
```

`.doco-cd.yaml` là file duy nhất phải nằm ở gốc, vì lý do `DEPLOY_CONFIG_BASE_DIR` ở trên.

### Image

- `ghcr.io/namdang-fdp/bandup-{auth,backend,frontend}`, `linux/amd64`, tag `sha-<40 ký tự>`. Không có `latest`. Không đẩy lên Docker Hub.
- Job `publish` chỉ chạy khi push `main`, sau job `checks`. Chỉ job này có `packages: write`.
- Code của một trong ba app đổi thì build **cả ba**, nên một bản phát hành luôn là một commit. Nếu chỉ build app vừa đổi, một commit hỏng CI rồi được sửa bằng commit ở app khác sẽ làm mất image.
- Merge chỉ có docs hoặc `deploy/` thì không build, nên PR digest không tạo vòng lặp.
- PR vẫn build thử ba image, không đăng nhập registry và không đẩy.
- Sửa `backend/Dockerfile` để build được từ đầu, và cho bước tải Maven trong Docker dùng cùng mirror với CI (BAND-33).

### Bot phát hành

- Một GitHub App riêng, chỉ cài trên repo này, quyền `contents` và `pull requests` ghi. Dùng App vì PR tạo bằng `GITHUB_TOKEN` không kích hoạt check bắt buộc theo cách thông thường.
- Khoá App nằm trong environment `release`, chỉ job chạy từ `main` đọc được. Code trong PR không lấy được khoá.
- Bot ghi vào nhánh `automation/release`, luôn một commit, chỉ sửa `compose.prod.yaml`. Branch protection chặn bot push thẳng vào `main`.
- Khác LiftPing: ở đó bot ghi vào repo deploy riêng, ở đây bot có quyền ghi nhánh ở repo code. Về kỹ thuật token này cũng merge được PR đã xanh, vì `main` không bắt buộc người duyệt. Script không làm vậy.
- Bot bỏ qua bản cũ hơn bản đang có, kể cả khi chạy lại workflow cũ.

### Compose production

- Chỉ có `image: ...@sha256:...`. Không `build:`, `ports:` hay mount file từ repo.
- `bandup-migrate` (một lần) → `bandup-auth` → `bandup-backend` → `bandup-frontend`, mỗi bước chờ bước trước xong hoặc healthy. Cần tiền tố `bandup-` vì trên mạng dùng chung, tên service cũng là tên DNS.
- Giới hạn bộ nhớ ban đầu: auth 256 MB, frontend 256 MB, backend 768 MB. Đo và chỉnh ở BAND-32.
- Digest ban đầu là 64 số 0. VPS chưa poll repo này nên không có gì chạy.

### Secret

- Mọi giá trị nằm trong `secrets.prod.enc.env`, gồm URL DB, tên mạng Docker và email admin. Tên biến vẫn đọc được, giá trị thì không.
- Dùng khoá doco-cd sẵn có trên VPS, nên không phải đổi gì ở đó.
- Đánh đổi (owner chấp nhận): repo public nên bản mã nằm công khai mãi trong lịch sử Git. Lộ khoá thì phải đổi mọi secret mã hoá bằng khoá đó.
- `check.sh` chặn secret chưa mã hoá, image không ghim digest và biến compose dùng nhưng thiếu trong file secret.

### Rollback

Revert PR phát hành. Giới hạn: auth từ chối khởi động nếu DB có migration mà image không biết (`auth/src/db.ts`), nên **không rollback được auth qua một migration auth**. Khi đó phải sửa tiến hoặc phục hồi DB. Bot ghi cảnh báo vào PR khi khoảng phát hành có migration.

## Nghiệm thu

| Tiêu chí | Bằng chứng | Khi nào |
|---|---|---|
| PR không đẩy image | Quyền của job và log PR | Trong PR |
| CI không có khoá giải mã | Không secret nào chứa khoá age; `check.sh` không giải mã | Trong PR |
| Image build được từ máy sạch | Job build trên PR, chưa có cache | Trong PR |
| Đẩy image, bot mở PR | Lần chạy `main` đầu tiên | Sau khi merge |
| Merge PR digest không build lại | Test phân loại đường dẫn; lần chạy `main` kế tiếp | Cả hai |
| Đúng digest, rollback, commit khác không deploy lại | Trên VPS thật | BAND-32 |

## Rủi ro

- **Lần đầu stack này chạy thật là trên VPS.** Lỗi cấu hình compose sẽ lộ ra ở BAND-32, khi chưa có người dùng.
- Migration lỗi lúc deploy có thể làm auth dừng tới khi revert, vì Compose có thể thay container cũ trước khi migrate xong. Đặt tối đa 2 lần thử lại, cách nhau 1 phút, vì mặc định doco-cd thử không giới hạn. Sao lưu DB trước bản có migration.
- Đăng nhập trên web phụ thuộc BAND-18 và BAND-36.

## Cách làm đã cân nhắc

1. **Bot mở PR như LiftPing (owner chọn).** Không phải chạy lệnh tay. Đổi lại phải tạo App và giữ khoá.
2. **Owner chạy script để mở PR.** Ít quyền hơn, nhưng thêm một bước mỗi lần phát hành.
3. **Tag động, không ghim digest.** Trái ADR-009, và Git không còn cho biết bản nào đang chạy.

## Việc owner làm

1. Tạo GitHub App (ví dụ `bandup-release-bot`), cài chỉ cho repo này, rồi lưu `RELEASE_BOT_CLIENT_ID` và `RELEASE_BOT_PRIVATE_KEY` vào environment `release`.
2. Sau lần đẩy đầu, đổi ba package GHCR sang public.
3. Điền secret chỉ owner có: Resend, địa chỉ gửi mail, OAuth, email admin.

## Bàn giao cho BAND-32

- Chỉ thêm mục poll **sau khi** PR digest đầu tiên đã merge và secret đã điền đủ. Kiểm token Git của doco-cd có clone được repo này không.
- Tạo role, DB và schema trên Postgres 18; bucket và user trên MinIO.
- Thêm hostname vào Tunnel, cần quyền Cloudflare.
- Thêm server block nginx: route theo `auth/Caddyfile`, ghi đè IP khách từ nguồn tin cậy, không ghi query string vào log.
- Host media nên là `bandup-media.dorriss.com`: chứng chỉ miễn phí mặc định của Cloudflare chỉ phủ một cấp subdomain.
