# ADR-014 — Phòng học: tầng trên cùng, WebSocket trong Spring, video qua SFU thuê ngoài

Accepted · 2026-12-26 · BAND-28

## Bối cảnh

[ADR-001](001-modules.md) và BAND-11 chặn mọi phụ thuộc tới và từ `room`. Ngày 26/12/2026 owner mở phòng học với đủ tính năng: phòng, có mặt, Pomodoro chung, chat, gọi video thật, hẹn giờ, thống kê và an toàn. Bản cũ để client tự khai danh tính trên STOMP, và phần video chỉ là mô phỏng ([audit 3.9](../audit/frontend.md)).

VPS chỉ đi ra ngoài qua Cloudflare Tunnel, không có cổng UDP công khai, nên không tự chạy được máy chủ chuyển tiếp video (SFU). Backend chỉ có một bản, giới hạn 768 MB RAM (1,5 GB từ ngày 29/12/2026).

## Quyết định

**Tầng.** `room` là tầng trên cùng. Module này gọi xuống mọi tầng dưới qua API công khai, không ai gọi ngược lên. Module khác nghe event của `room`. `community/api` có thêm `CommunityApi` để hỏi hai người là bạn hay đã chặn nhau.

**WebSocket.** Một endpoint `/api/v1/socket` trong Spring, WebSocket thuần, khung JSON, không STOMP, không SockJS.

- Bắt tay đi qua `SessionFilter` như mọi request, và bắt buộc `Origin` đúng bằng `APP_URL`.
- Kết nối không phụ thuộc công tắc phòng học (từ 29/12/2026), vì tính năng khác cũng dùng nó. Ai đã đăng nhập đều nối được. Kênh `room:` vẫn hỏi công tắc và tư cách thành viên. Trình duyệt giữ một kết nối cho mỗi tab, xem `frontend/src/lib/live/live.ts`.
- Socket chỉ **đẩy xuống**. Mọi thao tác ghi (tin nhắn, đồng hồ, mời ra) đi qua HTTP, nên dùng chung phiên, CSRF, giới hạn tần suất và tài liệu API. Chiều lên chỉ có vào kênh, rời kênh, đang gõ, đang làm gì và nhịp báo còn sống. Không khung nào chứa danh tính.
- Quyền kiểm khi vào kênh, khi gửi, và mỗi 60 giây cùng với phiên. Bị mời ra, bị chủ phòng chặn, đăng xuất, khoá tài khoản thì cắt kênh và video ngay.
- Danh sách kết nối nằm trong bộ nhớ của tiến trình. **Giới hạn:** chạy backend thứ hai thì phải chuyển phần phát tin sang Redis pub/sub trước, cùng lúc với bộ đếm tần suất (ADR-002). Lúc deploy có hai backend chạy (BAND-133) nhưng chỉ một cái có người: cái cũ đóng mọi kết nối bằng mã 1012, trang tự nối sang cái mới sau 0,5–1,5 giây.

**Hẻm nhiều người** (29/12/2026, [thiết kế](../superpowers/specs/2026-12-29-shared-alley-design.md)). Hẻm là một `room` loại `ALLEY`, dùng lại tư cách thành viên, chat, cuộc gọi và báo cáo. Công tắc `ALLEY` riêng, mặc định tắt. Kênh là `alley:{id}`, và là ngoại lệ của luật "chỉ đẩy xuống":

- Chiều lên có thêm `move` (vị trí, 5 khung mỗi giây), `look` (xin vị trí mọi người), `gesture` (cử chỉ) và `bench` (xin một chỗ cạnh giếng, cho trang không có 3D). Đi qua HTTP thì mỗi bước là một request. Các khung này chỉ sửa bộ nhớ, không ghi Postgres, và không chứa danh tính: `visitId` chỉ cho biết trang nào đang giữ người đó.
- `move` có trần riêng 360 khung mỗi phút. Vượt thì bỏ khung, không đóng kết nối. Các khung khác vẫn theo trần 120, vượt là đóng.
- Hẻm gom vị trí và báo 5 lần mỗi giây, một khung chung cho mọi người. Chỉ người có liên quan tới một lượt chặn mới nhận khung lọc riêng.
- Vị trí nằm trong bộ nhớ, cùng giới hạn **một backend** như danh sách kết nối. Deploy thì trang gửi lại chỗ đang đứng.
- Server kiểm toạ độ và tốc độ, nhưng **không biết tường**: ai sửa trình duyệt thì đi xuyên tường được.
- Tiếng nói cần cả công tắc `ALLEY` lẫn `CALLS`. Server từ chối nghe từ 15 m, và cắt luồng khi hai người đi xa nhau.
- Hẻm hỏi `PracticeApi.speakingTurns` mỗi 2 giây để ghi ai đang chờ phòng nói. Hàng đợi không biết gì về hẻm.

**Đồng hồ.** Postgres giữ mốc kết thúc của giai đoạn. Trạng thái tại một thời điểm được tính từ mốc đó, nên deploy lại không mất giờ. `StudyClockJob` tìm đồng hồ đến hạn mỗi giây và báo cho phòng, không giữ gì trong bộ nhớ. Trình duyệt chỉ hiển thị.

**Video.** Dùng Cloudflare Realtime SFU, sau một cổng `VideoProvider` trong `infrastructure/video`. Trình duyệt có một interface tương ứng (`CallConnection`). Module `room` và màn phòng học không biết đang dùng nhà cung cấp nào.

- Trình duyệt không gọi API của Cloudflare. Backend cấp một chỗ trong cuộc gọi, gắn với người, phòng và phiên, hết hạn sau 45 giây nếu không có nhịp. Trình duyệt chỉ nói "muốn xem camera của người X". Backend kiểm hai người cùng phòng, không chặn nhau, rồi tự điền mã luồng. Khoá nhà cung cấp không xuống trình duyệt và không vào log.
- Mời ra thì backend đóng luồng bằng `force`, không cần trình duyệt hợp tác.
- Không làm đường nối thẳng giữa hai người.

**Chi phí** (kiểm ngày 26/12/2026 từ tài liệu Cloudflare qua công cụ tìm kiếm, vì mạng của máy agent chặn trang gốc; owner nên mở lại trước khi bật):

| Điều | Giá trị | Nguồn |
|---|---|---|
| Giá | 1.000 GB tải xuống đầu mỗi tháng miễn phí, sau đó 0,05 USD mỗi GB. SFU và TURN **dùng chung** phần miễn phí | [Pricing](https://developers.cloudflare.com/realtime/sfu/platform/pricing/) |
| Chiều gửi lên | Không tính tiền | như trên |
| TURN đi kèm SFU | Miễn phí | [TURN FAQ](https://developers.cloudflare.com/realtime/turn/faq/) |
| Tần suất API | 50 lệnh mỗi giây cho **mỗi phiên**, không giới hạn theo ứng dụng | [Limits](https://developers.cloudflare.com/realtime/sfu/limits/) |
| Số luồng mỗi lệnh | 64 | như trên |
| Luồng không có dữ liệu | Bị dọn sau 30 giây | như trên |
| Đóng luồng từ server | `tracks/close` với `force: true`, không cần trao đổi SDP | [Connection API](https://developers.cloudflare.com/realtime/sfu/api/) |

Trần, đều là cấu hình: 6 người bật hình mỗi phòng, 12 người mỗi cuộc gọi, 180 phút video mỗi người mỗi ngày. Toàn hệ thống tới **900 GB** trong tháng thì mọi phòng chuyển sang chỉ nghe tiếng, tới **980 GB** mới tắt cuộc gọi. Hai số này tính trên tổng mọi dữ liệu, vì phần miễn phí cũng tính như vậy.

Backend ước tính GB theo số luồng và thời gian. Cloudflare có số đo trong GraphQL (`callsUsageAdaptiveGroups`), nhưng không ghi trong tài liệu và mang nhãn alpha. Khi owner cấu hình token đọc, trần dùng **số lớn hơn** trong hai số, nên số đo sai cũng không làm vượt trần.

**Hai công tắc**, mặc định tắt: `ROOM_ENABLED` và `ROOM_VIDEO_ENABLED`. Tắt thì API từ chối và menu ẩn. Thiếu khoá video thì backend vẫn khởi động, phòng học chạy không có cuộc gọi.

## Đường lui: LiveKit

Nếu Cloudflare đổi giá, chất lượng kém ở Việt Nam hoặc API thay đổi, thay bằng LiveKit (Cloud, hoặc tự chạy trên một VPS có IP và cổng UDP công khai). Chưa viết dòng code nào cho LiveKit. Việc phải làm khi đó:

| Phần | Cloudflare hiện nay | LiveKit |
|---|---|---|
| `VideoProvider.admit` | Tạo session, trả ICE server | Ký JWT gắn phòng và người, trả URL và token. `Admission` phải thêm hai trường này |
| `publish`, `subscribe`, `answer`, `close` | Chuyển SDP qua backend | Không dùng. SDK nói thẳng với máy chủ LiveKit |
| `prefer` | Đổi mức hình của một luồng | SDK đổi mức; backend chặn mức cao bằng quyền trong token |
| `cut` | `tracks/close` với `force` | `MutePublishedTrack` hoặc `RemoveParticipant` |
| `measuredBytes` | GraphQL | Chỉ số egress của LiveKit, hoặc chỉ dùng ước tính |
| `CallConnection` ở trình duyệt | `cloudflare.ts` | `livekit.ts`, dùng `livekit-client` |
| Chặn nhau, trần 6 camera | Backend kiểm từng lần xem | Quyền trong token, và quyền xem luồng do người gửi đặt |

Không phải sửa: module `room`, đồng hồ, chat, màn phòng học, hạn mức và cách đếm. Phải xem lại: số ước tính GB, `/privacy` (đổi tên nhà cung cấp), và ai trả tiền. Provider giả trong `tools/fake-sfu` chỉ nói API của Cloudflare, LiveKit có máy chủ dev riêng.

## Hệ quả và kiểm chứng

- Mọi lệnh thương lượng video đi qua backend, chậm thêm một chặng so với gọi thẳng. Đổi lại backend là nơi duy nhất kiểm quyền.
- Một người cố tình gửi hình bitrate cao hơn mức quy định thì ước tính bị thấp. Số đo của Cloudflare bù chỗ này khi đã cấu hình. Khoản lệch tối đa bị chặn bởi 6 camera và 180 phút.
- Test: người ngoài phòng, bị mời ra, bị chặn, sai Origin, hết phiên, hai tab, rớt mạng, phòng đầy, chạm từng trần. Hai và bốn trình duyệt thật với provider giả chuyển hình thật.
- Trình duyệt chỉ gỡ được một ô hình khi vẫn giữ ô đầu tiên của kết nối: ô đó giữ đường truyền chung, đóng nó là mất mọi hình và tiếng. `cloudflare.ts` để trống ô này thay vì đóng, có test giữ chỗ.
- `CsrfFilter` từng cấp lại cookie ở mỗi request, nên hai lệnh ghi gửi cùng lúc thì một lệnh nhận 403. Phòng học gửi song song nhiều nên lộ lỗi này. BAND-55 sửa cùng cách trong `main`.
- Chưa thử với Cloudflare thật cho tới khi owner có khoá.
