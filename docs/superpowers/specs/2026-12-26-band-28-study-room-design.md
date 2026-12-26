# Phòng học (BAND-28): thiết kế

26/12/2026 · Owner đã chốt phạm vi và chi phí trong [file bàn giao](../plans/2026-12-26-epic-study-room.md), và bổ sung cùng ngày: cổng video thay được, hai trần 900 GB và 980 GB. Kiến trúc ở [ADR-014](../../adr/014-study-rooms.md). File này ghi cách tính năng hoạt động và các điểm tự chốt.

## 1. Khái niệm

| Từ | Nghĩa |
|---|---|
| Thành viên | Đã vào phòng và chưa rời. Đóng tab vẫn là thành viên: đọc lại được chat, thấy lịch và xếp hạng |
| Có mặt | Thành viên đang có ít nhất một socket mở vào phòng. Mở hai tab vẫn là một người |
| Chủ phòng | Đúng một người mỗi phòng đang mở |
| Phiên học | Một lần học của một người, trong phòng hoặc một mình. Mỗi người chỉ có một phiên đang chạy, nên mở hai phòng không được tính phút hai lần |
| Chỗ trong cuộc gọi | Một người trong cuộc gọi của phòng. Mỗi người một chỗ, vào từ tab khác thì chỗ cũ đóng |

## 2. Phòng

- **Ai thấy và vào được:**

| Loại | Thấy trong danh sách | Vào được |
|---|---|---|
| Công khai | Mọi người | Mọi người |
| Chỉ bạn bè | Bạn của chủ phòng | Bạn của chủ phòng, người được mời |
| Riêng tư | Không ai | Người có mã hoặc link, người được mời |

- Mã 8 ký tự, bỏ các chữ dễ nhầm (0, O, 1, I, L). Mã của phòng chỉ bạn bè không cho người lạ vào. Chủ phòng đổi được mã, mã cũ hết dùng ngay.
- Sức chứa 2 đến 50, mặc định 8, đếm theo **thành viên**. Hai người vào chỗ cuối cùng cùng lúc: khoá dòng `room` nên chỉ một người vào được.
- Phòng công khai đầy: người vắng mặt lâu nhất, từ 24 giờ trở lên, nhường chỗ. Nếu không thì vài ngày sau phòng công khai nào cũng đầy người không còn đến. Phòng riêng tư và bạn bè không tự bỏ ai.
- Mỗi người mở tối đa 5 phòng và là thành viên của tối đa 30 phòng.
- Chủ phòng chuyển quyền, mời ra, hoặc cấm vào lại (gỡ được). Chủ phòng rời đi: người đang có mặt vào sớm nhất thành chủ mới, không ai có mặt thì thành viên vào sớm nhất, không còn ai thì phòng đóng.
- Phòng không ai vào trong 60 ngày thì tự đóng.
- **Chặn:** hai người đã chặn nhau thì không thấy phòng do người kia làm chủ, không vào được (404). Chủ phòng chặn một thành viên thì người đó bị đưa ra ngay. Hai thành viên thường chặn nhau thì vẫn ở lại phòng, nhưng không thấy tin nhắn, hình và tiếng của nhau.
- **Tên:** người trong phòng thấy tên hiển thị của nhau, kể cả người tắt trang cá nhân. Ảnh và đường dẫn trang chỉ hiện khi trang đang mở. Màn vào phòng nói rõ điều này.

## 3. Kết nối và có mặt

Khung JSON trên `/api/v1/socket`.

| Chiều | Khung |
|---|---|
| Lên | `join {topic}`, `leave {topic}`, `typing {topic}`, `activity {topic, activity}`, `beat {active}` |
| Xuống cho cả phòng | `joined`, `refused`, `beat {now}`, `changed {topic, part}`, `message {topic, data}`, `typing`, `removed {topic, reason}` |
| Xuống cho một người | `study` (phiên của mình đổi), `call-ended`, `call-silenced`, `reminder {title, roomName, startsAt}` |

- `changed` chỉ báo **cái gì** đổi (`ROOM`, `PEOPLE`, `TIMER`, `TASKS`, `CALL`, `PLANS`). Client tải lại phần đó qua HTTP. Nhờ vậy mọi luật ai được thấy gì chỉ viết một lần, ở API.
- Tin nhắn được đẩy cả nội dung, và bỏ qua người đang chặn người gửi.
- Server gửi `beat` mỗi 25 giây, client trả lời. Server không nghe gì trong 70 giây thì đóng. Client không thấy `beat` trong 60 giây thì nối lại.
- Trang chỉ mở socket khi đang ở trong phòng, đang học một mình, hoặc có lời nhắc trong vòng một ngày (`reminded` của `/rooms/features`).
- Nối lại sau 1, 2, 4... tối đa 30 giây, nhân ngẫu nhiên 0,5 đến 1,5. Nối lại xong thì vào lại kênh và tải lại mọi phần.
- Rớt mạng dưới 30 giây không làm người khác thấy "đã rời".
- Mỗi người tối đa 5 socket, khung lên tối đa 1 KB, 120 khung mỗi phút. Người nhận chậm quá 200 khung chờ thì bị đóng và phải nối lại.
- Đang làm gì: tự đoán theo trang đang mở (`/review` là ôn từ, trang làm bài là luyện kỹ năng tương ứng), tự chọn, hoặc ẩn.
- Phòng vẫn chạy khi người học sang trang khác trong BandUp. Một thanh nhỏ giữ đồng hồ, mic và nút quay lại.

## 4. Đồng hồ và phút tập trung

- Mặc định 25/5/15 phút, 4 vòng. Tập trung 5 đến 120, nghỉ ngắn 1 đến 30, nghỉ dài 1 đến 60, 1 đến 12 vòng. Hết vòng cuối thì nghỉ dài rồi dừng, nên đồng hồ không chạy mãi.
- Tự chuyển giai đoạn. Chế độ tự do chỉ đếm lên.
- Trong phòng, chủ phòng bấm đồng hồ. Chủ phòng có thể cho mọi người cùng bấm.
- Postgres giữ `ends_at`, hoặc số giây còn lại khi tạm dừng. Đọc lúc nào cũng tính lại từ mốc đó, kể cả khi đã qua vài giai đoạn. Một job chạy mỗi giây tìm đồng hồ đến hạn, lưu giai đoạn mới và báo cho phòng. Job không giữ gì trong bộ nhớ, nên khởi động lại không cần dựng lại gì.
- **Phút tập trung** chỉ cộng khi: đồng hồ đang chạy **và** ở giai đoạn tập trung **và** người đó đang trong phiên.
- **Treo máy:**
  - Không có thao tác nào trong 60 phút thì phiên kết thúc tại phút thứ 60. Trước đó 5 phút màn hình hỏi "Bạn còn học chứ?".
  - Trong phòng, mất kết nối quá 3 phút thì phiên kết thúc tại lúc thấy lần cuối. Nối lại kịp thì không mất phút nào, nên deploy không làm mất phút.
  - Học một mình không cần kết nối, vì điện thoại khoá màn hình vẫn là đang học.
- Phút được cộng vào ngày theo múi giờ của người học, phiên qua nửa đêm được chia đôi.
- **Chuỗi ngày học:** ngày có từ 5 phút tập trung trở lên thì tính vào chuỗi. Phút này không cộng vào mục tiêu ngày, không có XP và không tính giải đấu, vì đồng hồ chỉ biết người học ngồi đó chứ không biết đã học gì.

## 5. Việc cần làm, chat

- Việc thuộc về một ngày. Mặc định chỉ mình thấy. Bật chia sẻ thì người trong phòng thấy tên việc và đã xong chưa. Tối đa 50 việc mỗi ngày.
- Tin nhắn tối đa 1.000 ký tự, hiện dạng chữ, tự nhận link. 20 tin mỗi phút, 1.000 mỗi ngày. Client gửi kèm một id, gửi lại sau khi rớt mạng không tạo tin đôi.
- Sửa trong 15 phút, xoá lúc nào cũng được. Xoá là xoá nội dung khỏi cơ sở dữ liệu, chỉ còn dòng "Tin đã xoá". Chủ phòng xoá được tin trong phòng mình.
- Sáu cảm xúc cố định. Tin cũ hơn 90 ngày bị xoá mỗi ngày.
- Chỉ thấy tin gửi từ lúc mình vào phòng lần đầu.

## 6. Cuộc gọi

- Vào phòng không tự vào cuộc gọi. Màn chuẩn bị có xem trước, chọn thiết bị, thử mic. Mic và camera tắt sẵn.
- 12 người mỗi cuộc gọi, 6 người bật hình, một người chia sẻ màn hình.
- Camera gửi hai mức: 360p (24 hình/giây, 450 kbps) và 180p (15 hình/giây, 120 kbps). Ô nhỏ nhận 180p. Lúc tập trung chỉ còn 180p, 8 hình/giây, 80 kbps, và backend từ chối cấp mức cao hơn.
- Màn hình: 5 hình/giây, 600 kbps, ưu tiên nét chữ.
- Tiếng Opus 32 kbps, có ngắt khi im lặng.
- Ngừng nhận hình khi ẩn tab, thu nhỏ, ô không hiện, hoặc bật "chỉ nghe tiếng".
- Mạng yếu (mất gói trên 8% hoặc băng thông ước tính dưới 250 kbps trong 10 giây): hạ xuống 180p, rồi ngừng nhận hình. Tiếng giữ nguyên.
- Chủ phòng tắt mic, tắt hình người khác. Người đó tự bật lại được. Muốn chặn hẳn thì mời ra hoặc cấm vào lại.
- Mỗi ô có nút ẩn, chặn, báo cáo. Ẩn và báo cáo được lưu, tải lại trang vẫn ẩn. Backend không cấp luồng của người đã ẩn.
- Quá 180 phút video trong ngày: người đó chuyển sang chỉ nghe tiếng tới hết ngày. Tính một phút khi đang gửi hoặc nhận bất kỳ hình nào.
- Không ghi hình, không chụp hình, cả khi có báo cáo. Người báo cáo tự mô tả.

### Ước tính chi phí

GB mỗi giờ = kbps × 0,00045. Đã cộng khoảng 10% phần đầu gói.

| Người bật hình | Số luồng xuống | Nghỉ (360p) | Tập trung (180p) | Tiếng | Một giờ Pomodoro 25/5 | 900 GB đủ cho |
|---|---|---|---|---|---|---|
| 2 | 2 | 0,45 | 0,08 | 0,03 | 0,17 GB | 5.200 giờ phòng |
| 4 | 12 | 2,70 | 0,49 | 0,19 | 1,04 GB | 860 giờ phòng |
| 6 | 30 | 6,75 | 1,22 | 0,47 | 2,61 GB | 340 giờ phòng |

- Chia sẻ màn hình cho 5 người xem: 1,5 GB mỗi giờ.
- 12 người chỉ nghe tiếng: 2,1 GB mỗi giờ nếu ai cũng nói. Khi im lặng thì gần bằng 0, nên số thật thấp hơn nhiều.
- Từ 900 tới 980 GB còn 80 GB, đủ khoảng 170 giờ cho phòng 6 người chỉ nghe tiếng.
- Vượt 1.000 GB mới tốn tiền: 50 USD cho mỗi 1.000 GB tiếp theo. Trần 980 GB dừng trước mốc này.

Mỗi phút backend cộng số luồng đang mở × bitrate của mức đó vào giờ hiện tại, tách hình và tiếng. Chạm trần thì đóng luồng hình của mọi phòng trong vòng một phút.

## 7. Hẹn giờ, thống kê

- Lịch: tên, giờ bắt đầu, độ dài, lặp lại (không, hằng ngày, hằng tuần), kèm một đề hoặc không. Chủ phòng tạo. Giờ lặp lại giữ theo múi giờ của người tạo.
- "Đặt nhắc": 10 phút trước giờ học, socket báo cho người đang mở BandUp, và phát event để `engagement` đưa vào chuông thông báo. Lời mời vào phòng cũng tới chuông.
- Cùng làm một đề: mọi người mở đề từ lịch. Nộp xong tự chọn "Chia sẻ điểm". Bảng điểm chỉ có người đã chia sẻ, rút lại được. Chỉ nhận bài của chính mình, đúng đề đó, nộp sau giờ bắt đầu trừ 1 giờ. Tối đa 20 lịch mỗi phòng.
- Thống kê: phút theo ngày (7 ngày, 30 ngày), theo tháng (12 tháng), tổng, phiên dài nhất, việc đã xong.
- Xếp hạng trong phòng: phút tập trung **trong phòng này** của tuần này, chỉ thành viên hiện tại.

## 8. An toàn và quản trị

- Báo cáo phòng, người, tin nhắn: 5 lý do và một ô mô tả. Báo cáo tin nhắn lưu bản chụp nội dung chữ, để người gửi xoá tin không làm mất bằng chứng. 10 báo cáo mỗi ngày. Gửi xong thì tin, phòng hoặc hình của người bị báo ẩn ngay với người báo.
- Quyền mới `room:moderate`, chỉ role `ADMIN`. Trang `/admin/rooms`: hàng đợi báo cáo, danh sách phòng, đóng phòng, xoá tin, khoá quyền gọi video của một người, số liệu tổng (phòng, người, phút học, GB trong tháng so với hai trần).
- Quản trị viên không đọc được chat của phòng, trừ tin bị báo cáo.
- Báo cáo đã xử lý bị xoá người báo và nội dung sau 90 ngày.

## 9. Công tắc và cấu hình

| Biến | Mặc định | Tác dụng |
|---|---|---|
| `ROOM_ENABLED` | `false` | Tắt: mọi API phòng và socket trả 403, menu ẩn |
| `ROOM_VIDEO_ENABLED` | `false` | Tắt: không có cuộc gọi, phần còn lại vẫn chạy |
| `CLOUDFLARE_SFU_APP_ID`, `CLOUDFLARE_SFU_APP_TOKEN` | trống | Trống: như tắt video |
| `CLOUDFLARE_TURN_KEY_ID`, `CLOUDFLARE_TURN_TOKEN` | trống | Trống: chỉ dùng STUN, mạng chặn UDP không gọi được |
| `CLOUDFLARE_ANALYTICS_ACCOUNT_ID`, `CLOUDFLARE_ANALYTICS_TOKEN` | trống | Trống: chỉ dùng ước tính |

Các con số ở mục 2 đến 8 nằm dưới `bandup.room` trong `application.yml`.

`GET /api/v1/rooms/features` luôn trả lời, để web biết ẩn hay hiện.

## 10. Dữ liệu

Schema `room`: V2 phòng, V3 học cùng nhau, V4 cuộc gọi, V5 lịch và an toàn. `identity` V7 thêm quyền, `engagement` V6 thêm hai loại thông báo và nguồn `FOCUS`. Các bảng có sẵn chưa có dòng nào trên production, nên V2 được đổi ràng buộc trực tiếp.

| Dữ liệu | Giữ bao lâu |
|---|---|
| Tin nhắn | 90 ngày |
| Phiên và phút học | Tới khi xoá tài khoản |
| Chỗ trong cuộc gọi, luồng | 30 ngày |
| Lịch học một lần | 7 ngày sau buổi học |
| Điểm chia sẻ | 30 ngày, hoặc tới khi gỡ |
| Báo cáo | Xoá nội dung, ghi chú và người báo 90 ngày sau khi xử lý |

`/privacy` nói tới tin nhắn, phút học, Cloudflare và địa chỉ IP trong cùng PR, trước khi bật công tắc.

## 11. Kiểm thử

- `TimerPolicy`, `FocusPolicy`, hạn mức video: test thuần, không cần database.
- HTTP và socket chạy với Postgres thật: người ngoài, bị mời ra, bị chặn, sai Origin, thiếu Origin, hết phiên, hai tab, rớt mạng, phòng đầy (20 luồng song song vào một chỗ).
- Cloudflare: server HTTP giả kiểm đúng đường dẫn, thân lệnh và không lộ khoá.
- `tools/fake-sfu`: SFU nhỏ viết bằng Go (Pion), nói cùng API với Cloudflare và chuyển hình thật. Hai và bốn Chrome với camera giả.
- RAM với 50 và 200 socket trong container 768 MB.

Kết quả đo RAM ngày 26/12/2026, socket giả, phòng 8 người, đang nhắn tin và chạy đồng hồ. Cột "nhẹ hơn" là `MaxRAMPercentage=45` cùng `MALLOC_ARENA_MAX=2`.

| Lúc đo | Cấu hình đang chạy (60%) | Nhẹ hơn |
|---|---|---|
| Chưa có socket | 610 MB | 502 MB |
| 50 socket | 678 MB | 575 MB |
| 200 socket | 746 MB | 631 MB |
| Tin tới nơi, giữa / 99% | 25 / 41 ms | 25 / 46 ms |

Bộ nhớ còn sống sau khi dọn chỉ 106 MB lúc trống và khoảng 140 MB với 200 socket. Phần còn lại là heap chưa trả lại và mức nền của Spring, có từ trước phòng học. Vì vậy `deploy/README.md` yêu cầu đổi sang cấu hình nhẹ hơn trước khi bật phòng.

## 12. Giao diện

Thiết kế lại ngày 26/12/2026 theo góp ý của owner: danh sách phòng chưa đặt phòng làm chính, màn học có quá nhiều thứ gây xao nhãng. Lấy ý từ BandUp cũ: đồng hồ lớn trên nền ảnh toàn màn hình.

![Tìm phòng](2026-12-26-band-28-rooms.jpg)

**Tìm phòng (`/rooms`)**

- Một ô nhận cả tên, mã và link. Chuỗi 8 chữ và số có thể là tên, nên chỉ hiện thêm nút "Tới phòng có mã…". Link thì Enter là đi.
- Thứ tự: lời mời, phòng của bạn, phòng đang mở. Chữ trong ô lọc cả phòng của bạn.
- Mỗi phòng một dòng: tên, mô tả, đồng hồ đang ở đâu, số người đang ở đó, số chỗ. API trả `phase` và `phaseEndsAt` trong danh sách, rỗng khi đồng hồ không chạy. Danh sách tự tải lại mỗi phút.

![Màn học khi không ai chạm vào trang](2026-12-26-band-28-quiet.jpg)

**Màn học (`/rooms/{id}`, `/rooms/alone`)**

- Toàn màn hình, không có thanh menu bên. Chính giữa chỉ có đồng hồ, việc đang làm và một nút lớn.
- Đang tập trung mà 4 giây không ai chạm vào trang: mọi nút mờ đi, chỉ còn đồng hồ và việc đang làm. Di chuột, chạm hoặc gõ phím là hiện lại. Nút đang giữ focus bàn phím không mờ. Nút của cuộc gọi không bao giờ mờ, vì người đang gọi phải luôn thấy nút tắt mic.
- Chat, người trong phòng, việc, lịch và không gian học nằm trong **một** bảng bên phải (điện thoại: từ dưới lên), mỗi lúc một thứ. Tin mới chỉ là một con số trên nút chat. Chữ gõ dở còn nguyên khi đổi bảng. Esc đóng bảng và trả focus về nút đã mở nó.
- Cuộc gọi là một hàng ô nhỏ phía trên đồng hồ, phóng to được để xem hình hoặc màn hình chia sẻ.

![Chọn không gian học](2026-12-26-band-28-space.jpg)

**Không gian học:** mỗi người chọn cho mình, người khác trong phòng không thấy. Lựa chọn được nhớ trong trình duyệt.

- Ảnh nền: bộ sưu tập chung, ảnh của riêng mình, hoặc năm cảnh vẽ sẵn. Ảnh chụp có thêm thanh chỉnh độ tối.
- Ảnh riêng (tối đa 12) nằm trong IndexedDB của trình duyệt đó, không gửi lên BandUp. Trình duyệt vẽ lại ảnh, tối đa 2560 px, nên nơi chụp và giờ chụp trong file gốc cũng mất. Xoá dữ liệu trình duyệt là mất ảnh.
- Tiếng mưa, quán cà phê, nhiễu trắng và chuông hết giờ. Link nhạc của riêng mình (tối đa 20) mở ở tab mới, nên BandUp không nhúng trình phát của bên nào.
- Mẫu giờ có sẵn: 25/5, 50/10, 15/3.

**Thêm ảnh vào bộ sưu tập chung**

1. Đặt file vào `frontend/public/scenes/`. Tên chỉ gồm chữ thường, số và dấu gạch ngang. WebP, JPEG hoặc AVIF, ảnh ngang, tốt nhất 2560 × 1440, dưới 1,5 MB. Đồng hồ nằm giữa, nên phần giữa ảnh cần thoáng.
2. Thêm một dòng vào `collection` trong `frontend/src/features/room/scene-collection.ts`: tên file, tên tiếng Việt và tiếng Anh, người làm ảnh.

Muốn ảnh nào hiện ra đầu tiên cho người chưa chọn thì đổi `firstScene` trong cùng file thành `photo:<tên file>`. Test báo lỗi khi quên một trong hai bước hoặc file quá nặng. Repo công khai, nên chỉ thêm ảnh tự làm hoặc có giấy phép cho dùng lại, và ghi nguồn ở `by`. Tám ảnh nền của BandUp cũ không được chép sang vì không rõ giấy phép.

## 13. Điểm tự chốt

Owner cho phép không dừng hỏi. Các lựa chọn đáng xem lại:

1. Sức chứa đếm theo thành viên, và phòng công khai tự nhường chỗ của người vắng 24 giờ.
2. Mỗi cuộc gọi tối đa 12 người. Không có trần này, một phòng 50 người chỉ nghe tiếng có thể tốn hơn 30 GB mỗi giờ.
3. Hai trần 900 và 980 GB tính trên tổng hình và tiếng, vì phần miễn phí tính như vậy.
4. Trần dùng số lớn hơn giữa ước tính và số đo.
5. Chủ phòng tắt mic người khác, người đó tự bật lại được.
6. Người trong phòng thấy tên hiển thị của nhau dù trang cá nhân đang tắt.
7. Treo máy 60 phút thì phiên kết thúc.
8. Phút tập trung giữ chuỗi ngày học từ 5 phút mỗi ngày, và không cộng vào mục tiêu ngày.
