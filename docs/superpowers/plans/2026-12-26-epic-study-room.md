# Epic Phòng học: bàn giao cho agent cloud

26/12/2026 · BAND-28 · nhánh `feature/band-28-study-room` · PR vào `main` của `namdang-fdp/bandup`.

**Mục tiêu:** người học mở phòng, mời bạn, cùng chạy Pomodoro, chat, gọi video thật và thấy mình đã tập trung bao lâu.

Owner chốt ngày 26/12/2026: làm **đủ tính năng**, không làm bản rút gọn. Điều này thay cho chữ "đóng băng phạm vi", "không đầu tư" ở ticket và tài liệu cũ. Agent khác làm song song phòng nói và blog.

## Trước khi bắt đầu

- Bắt đầu từ `main`, không cần chờ PR #78. Riêng đợt 5 cần #78.
- Đọc [AGENTS.md](../../../AGENTS.md), [backend/AGENTS.md](../../../backend/AGENTS.md), [frontend/README.md](../../../frontend/README.md), [modules](../../architecture/modules.md), ADR [001](../../adr/001-modules.md), [002](../../adr/002-session.md), [008](../../adr/008-events.md), [010](../../adr/010-vps.md), [013](../../adr/013-community-friends.md), và [audit frontend](../../audit/frontend.md) mục 3.9.
- Bản vẽ: [design/screens/Room.dc.html](../../../design/screens/Room.dc.html). Chỉ có một màn, các màn còn lại tự thiết kế theo token sẵn có.
- Bản cũ, chỉ để tham khảo chức năng, không chép kiến trúc:
  - Backend: `backend-legacy/`, các lớp `Room*`, `StudySession*`, `Task*`, `Stats*`. Chỉ đọc.
  - Frontend: `git show 'a58bd58b^:frontend/src/app/room/[id]/page.tsx'`, cùng thư mục `room/` và `_admin/room/` ở commit đó.

## Đã có sẵn (kiểm lại với code)

- Schema `room`: `room`, `room_member`, `room_message`, `study_session`, `study_interval`, `study_task`. Module `room` mới chỉ có package rỗng.
- Kết bạn và chặn nằm trong `community`, nhưng `community/api` chưa có interface nào.
- ArchUnit đang chặn mọi phụ thuộc tới và từ `room` (`ArchitectureRulesTest`, `ArchitectureFixturesTest`).
- Backend chưa có WebSocket. `/api/v1/*` đã đi qua Caddy tới backend.
- Gọi video ở bản cũ là **mô phỏng**: danh sách người cứng, chỉ mở camera của chính mình. Bảng xếp hạng và khung chat AI trong phòng cũng là dữ liệu giả. Phải làm mới phần video.

## Owner đã chốt (26/12/2026)

Viết spec chung và **ADR-014** (tiếng Việt), commit, rồi code luôn tới PR. Không dừng chờ duyệt spec. Chỉ hỏi khi có việc phải thêm chi phí ngoài bảng này hoặc xoá dữ liệu.

| Việc | Quyết định |
|---|---|
| Máy chủ chuyển tiếp video | Cloudflare Realtime SFU: [1.000 GB tải xuống đầu mỗi tháng miễn phí, sau đó 0,05 USD mỗi GB](https://developers.cloudflare.com/realtime/sfu/pricing/). VPS chỉ ra ngoài qua Cloudflare Tunnel nên không tự chạy SFU. Kiểm lại giá và giới hạn trong ADR. Owner tạo tài khoản và khoá, agent không cần khoá |
| Trần chi phí | Tối đa 6 người bật hình trong một phòng. Mỗi người tối đa 180 phút video mỗi ngày. Video toàn hệ thống tự dừng ở 900 GB mỗi tháng. Cả ba số là cấu hình |
| Tiết kiệm băng thông | Xem mục dưới |
| Video trong phòng công khai | Có, cùng giới hạn như phòng riêng, kèm phần an toàn ở mục dưới |
| Phút tập trung và XP | Tính vào chuỗi ngày học và thống kê riêng. Không tính XP hay giải đấu |
| Giữ tin nhắn | 90 ngày, người gửi xoá được tin của mình |

**Tiết kiệm băng thông.** Tiền tính theo dữ liệu server gửi xuống từng người xem, nên tăng theo số người × (số người - 1).

- Mặc định 360p. Mỗi người gửi nhiều mức chất lượng, người xem nhận mức vừa với ô hình.
- Lúc đồng hồ đang tập trung: hạ camera xuống khoảng 180p, ít khung hình. Lúc nghỉ thì trở lại 360p.
- Ngừng nhận hình khi ẩn tab, thu nhỏ hoặc ô hình không hiện. Có nút "chỉ nghe tiếng".
- Chia sẻ màn hình: mỗi phòng một người một lúc, ít khung hình, ưu tiên nét chữ.
- Không làm đường nối thẳng giữa hai người: tiết kiệm ít, thêm một luồng code thứ hai và lộ IP cho nhau.
- Đo GB thật nếu nhà cung cấp có số liệu, không thì ước tính theo phút và số luồng. Ghi bảng ước tính trong spec.

**An toàn khi người lạ gọi video.** Mic và camera tắt sẵn, có xem trước. Mỗi ô hình có nút ẩn, chặn và báo cáo; báo cáo thì ẩn ngay với người báo. Chủ phòng tắt hình, tắt tiếng và cấm vào lại được. Quản trị viên khoá được quyền gọi video của một người. Không tự chụp hay ghi hình làm bằng chứng.

## Phải làm

- **Phòng:** công khai, riêng tư, chỉ bạn bè. Tạo, sửa, đóng, tìm, vào bằng mã hoặc link, mời bạn, giới hạn số người, chuyển chủ phòng, mời ra, cấm vào lại. Chủ phòng rời đi thì phòng có chủ mới hoặc đóng.
- **Có mặt:** thấy ai đang trong phòng và đang làm gì (ôn từ, luyện Viết…). Người học chọn hoặc ẩn trạng thái của mình. Rớt mạng và mở hai tab không tạo hai người.
- **Pomodoro chung:** giờ do server giữ. Chỉnh độ dài tập trung, nghỉ ngắn, nghỉ dài, số vòng. Chạy, tạm dừng, chạy tiếp, bỏ qua, đặt lại. Người vào sau thấy đúng giờ còn lại. Có chế độ tự do và học một mình không cần phòng.
- **Việc trong phiên:** thêm, sửa, đánh dấu xong, xoá, xem theo ngày. Mặc định chỉ mình thấy, chia sẻ được với phòng.
- **Chat:** tải tin cũ, trả lời, thả cảm xúc, sửa và xoá tin mình, báo đang gõ, số tin chưa đọc. Tin chỉ hiện là đã gửi khi server nhận.
- **Gọi video thật:** mic, camera, chia sẻ màn hình, chọn thiết bị, thử trước khi vào, lưới hình, người đang nói, chủ phòng tắt mic người khác. Vào phòng thì mic và camera tắt sẵn. Mạng yếu thì hạ hình, giữ tiếng. Không ghi hình.
- **Không gian học:** ảnh nền và âm thanh nền (mưa, quán cà phê, nhiễu trắng) có giấy phép cho repo public, âm lượng riêng từng người.
- **Hẹn giờ học:** phòng có lịch, nút "Đặt nhắc", cùng làm một đề rồi so điểm. Mỗi người tự chọn có chia sẻ điểm hay không.
- **Thống kê:** phút tập trung theo ngày, tuần, tháng, năm, phiên dài nhất, việc đã xong. Bảng xếp hạng trong phòng bằng số thật.
- **An toàn:** chặn, báo cáo phòng, người và tin nhắn. Trang cho quản trị viên xử lý báo cáo, đóng phòng, và số liệu tổng.

**Không làm:** trợ lý AI trong phòng. Bản cũ chỉ có giao diện giả, và phần này cần hạn mức và chi phí riêng.

## Chia đợt

1. **Nền:** ADR-014, mở module, phòng và thành viên, WebSocket, có mặt.
2. **Học cùng nhau:** Pomodoro, việc cần làm, chat, không gian học.
3. **Video:** cổng nhà cung cấp trong `infrastructure`, provider giả cho test, màn gọi.
4. **Hẹn giờ, thống kê, an toàn, trang quản trị.**
5. **Nối vào phần có sẵn**, sau khi #78 đã vào `main`: mời và nhắc qua chuông thông báo, phút tập trung vào chuỗi ngày học. #78 đang sửa `engagement`, nên trước lúc đó không đụng module này.

## Quyết định kiến trúc đã chọn

- `room` thành tầng trên cùng: được gọi xuống qua API công khai, không ai gọi ngược lên. Module khác nghe event của `room`. Sửa `modules.md`, ArchUnit và fixture cùng lúc.
- Hỏi quan hệ bạn bè qua một interface nhỏ mới trong `community/api` (là bạn, có chặn). Đó là phần duy nhất bạn được thêm trong `community`.
- WebSocket nằm ở Spring, dưới `/api/v1/`, dùng cookie phiên và kiểm Origin. Không dùng SockJS. Spring chỉ chạy một bản, nên broker trong bộ nhớ là đủ. Ghi giới hạn đó trong ADR.

## Dễ sai

- **Danh tính:** người gửi lấy từ phiên, không bao giờ từ payload. Bản cũ để client tự khai nên giả mạo được.
- **Quyền theo từng kênh:** kiểm thành viên khi đăng ký kênh và khi gửi. Bị mời ra, bị chặn, đăng xuất hoặc khoá tài khoản thì ngắt socket và video ngay. Kiểm lại phiên mỗi 60 giây.
- **Vé video:** ngắn hạn, gắn với người và phòng, do backend cấp. Khoá nhà cung cấp không xuống trình duyệt và không vào log. Người ngoài phòng không nghe được luồng của phòng.
- **Kết nối lại:** backend khởi động lại mỗi lần deploy. Client nối lại có giãn cách ngẫu nhiên, tải tin bị lỡ, không mất đồng hồ.
- **Vào cùng lúc:** hai người vào chỗ cuối cùng thì chỉ một người được. Có test chạy song song.
- **Treo máy:** phiên bỏ quên phải tự kết thúc và không cộng phút vô hạn.
- **Giới hạn:** tần suất gửi, độ dài tin, số phòng mỗi người, số socket mỗi người. Tin nhắn hiện dạng chữ, không HTML.
- **RAM:** backend chỉ có 768 MB. Đo với 50 và 200 socket giả, ghi vào PR.
- **Riêng tư:** `/privacy` phải nói tới tin nhắn, phút học và nhà cung cấp video trước khi bật. IP có thể lộ cho nhà cung cấp video.
- **Merge là tự lên production.** Hai công tắc bằng biến môi trường, mặc định tắt: một cho phòng học, một cho video. Tắt thì ẩn khỏi menu và API từ chối. Biến mới không bắt buộc phải có, để thiếu khoá không làm sập backend. Nginx trên VPS nằm ngoài repo, nên ghi bước mở WebSocket vào `deploy/README.md`. Không đụng VPS.

## Nghiệm thu riêng

- Test qua HTTP và socket: người ngoài, người bị mời ra, người bị chặn, sai Origin, hết phiên, hai tab, rớt mạng, phòng đầy.
- Hai và bốn trình duyệt thật với mic và camera giả của Chrome: thấy hình nhau, chat, đồng hồ lệch không quá một giây. Agent không có khoá video thì chạy với provider giả và ghi rõ là chưa thử với nhà cung cấp thật.
- Dùng được bằng bàn phím, rộng 390 px, vi và en, tôn trọng cài đặt giảm chuyển động.
- Để owner tự thử, ghi rõ là chưa kiểm: camera và mic thật, điện thoại thật, mạng 4G, chất lượng qua nhà cung cấp thật.

## Ranh giới với các agent khác

| | Phòng học (bạn) | Blog | Phòng nói |
|---|---|---|---|
| Module | `room` | `community` | `practice/speaking`, `ai-service` |
| Migration | `room` từ V2, `engagement` V6 (đợt 5) | `community` từ V3, `identity` V6, `engagement` V7 | `practice` V7 đến V9 |
| ADR | 014 | 015 | sửa 002, 004, 010 |
| Bruno `seq` | 530 đến 569 | 570 đến 609 | 490 đến 529 |

- Cần quyền mới cho trang quản trị thì dùng `identity` V7.
- Hai agent cùng sửa ràng buộc `ck_notification_type`, và enum `NotificationType`: PR merge sau phải giữ cả loại thông báo của PR trước.
- Số migration `engagement` và `identity` là **số giữ chỗ**. Trước khi mở PR, xem `main` và đổi số chưa merge của mình sang sau số lớn nhất ở đó, vì Flyway không nhận số nhỏ hơn đến sau.
- File các agent cùng sửa: `SecurityConfiguration.java`, `ArchitectureRulesTest.java`, `modules.md`, `openapi.json`, `schema.d.ts`, `vi.json`, `en.json`, thanh bên, `/privacy`, `deploy/`. PR merge sau kéo `main` về và **sinh lại**, không gộp tay file sinh tự động.

## Luật chung

- Một PR cho cả epic, chỉ mở để merge khi xong đợt cuối. #78 chưa merge lúc tới đợt đó thì báo owner và hỏi có tách đợt cuối thành PR riêng không. Đây là fork, nên luôn chỉ rõ repo: `gh pr create --repo namdang-fdp/bandup --base main`. Không push lên upstream, không merge, không push `main`, không tag.
- GitHub viết tiếng Anh, `docs/` viết tiếng Việt. Commit nhỏ, kiểu conventional, có mã BAND-28. Repo public: không đưa khoá, bản ghi hình, ảnh hay âm thanh không rõ giấy phép vào.
- Tạo `.env` từ `.env.example` với giá trị tự sinh. Giữ `AI_PROVIDER=fake`. Không xin và không dùng khoá production. Không in giá trị biến môi trường.
- JPA, không SQL thô trong code Java. SQL migration nhiều dòng, từ khoá viết hoa. Không sửa migration đã có trong `main`.
- Frontend dùng shadcn và token sẵn có, đủ `vi` và `en`. Không viết "sắp có".
- Web mở cho mọi người đăng ký: kiểm quyền sở hữu, dữ liệu của người khác trả 404, có giới hạn tần suất.
- Kiểm trước khi báo xong:
  - `backend`: `sh mvnw verify` (cần Docker cho Postgres thử).
  - `frontend`: `bun run lint`, `check-types`, `test`, `build`, `test:smoke`.
  - `bash deploy/check.sh` khi sửa `deploy/`.
- Máy cloud không chạy được mục nào thì để CI chạy và ghi rõ trong PR là chưa tự kiểm.
- Agent cloud không cần Kaneo. Owner chuyển trạng thái task.

**Xong khi:** PR xanh CI, công tắc mặc định tắt, có ảnh hoặc video màn hình, các điểm tự chốt, các bước bật trên production và phần chưa kiểm.
