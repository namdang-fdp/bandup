# Cổng nạp nhận thêm loại và mở cho AI: giao việc cho agent

**BAND-102 và BAND-103 · nhánh `feature/band-102-intake-types` · một PR vào `main` của `namdang-fdp/bandup`.** PR này khép lại epic cổng nạp.

**Mục tiêu:** bộ thẻ, câu hỏi "Biến ý thành câu", bài nghe và blog đi qua đúng cổng mà đề thi đang đi. Người có AI nối thẳng vào BandUp qua MCP. Người học chia sẻ được bộ thẻ, có người duyệt.

Đọc trước: [thiết kế owner đã duyệt](../specs/2026-12-26-intake-gate-design.md) mục 4, 7, 8 và "Kết quả bước 0", [ADR-016](../../adr/016-intake.md), [plan đợt trước](2026-12-26-band-100-101-implementation.md), phần đầu của PR #85.

**Không làm:** pipeline tách sách, đăng nhập OAuth cho MCP, chủ đề mới cho câu hỏi, tên người đăng ở kho bộ thẻ, các lỗi nhỏ ghi ở "Known gaps" của #85.

## Nhánh này đứng trên đâu

Nhánh gồm `main` lúc tạo và toàn bộ #85 (BAND-100, 101). #85 và #80 (blog) lúc đó **chưa merge**.

- Thứ tự lên `main`: **#80 → #85 → PR này**. Mở PR sớm ở dạng draft để CI chạy; khi #85 đã vào `main` thì gộp `main` rồi mới chuyển sang sẵn sàng.
- Làm blog **sau cùng**. Tới đó mà #80 chưa vào `main` thì gộp nhánh `origin/feature/band-29-blog` nếu CI của nó xanh. Repo merge bằng merge commit nên gộp trước không gây trùng.
- Không sửa trên nhánh của #85 hay #80. Thấy lỗi của #85 thì báo owner; lỗi chặn đường thì sửa ở nhánh này và ghi vào PR.

| | Của nhánh này |
|---|---|
| Migration | `vocabulary` từ V7, `identity` từ V10, `engagement` từ V9, `community` từ V7, `content` từ V15 |
| Bruno `seq` | 640 đến 679 |

Kiểm lại số với `main` trước khi mở PR, vì Flyway không nhận số nhỏ hơn đến sau.

## Khung có sẵn

- Một loại mới là một bean `IntakeHandler`; mẫu là handler của đề thi trong `content`. **Không sửa logic của `intake` cho riêng một loại.** Nếu interface không đủ cho loại mới thì mở rộng cho mọi loại và ghi vào ADR-016.
- `IntakeSolver` chỉ dành cho loại có đáp án. Bốn loại ở đây không cần.
- Giao diện còn ba chỗ chỉ biết `TEST`: `features/intake/reading.ts`, `package-review.tsx`, `my-package.tsx`. Đổi thành một bảng khai báo theo loại: đường xem trước, chữ, có nút AI hay không.

## Đợt 3: thêm loại (BAND-102)

1. **Chia sẻ bộ thẻ có duyệt**, làm trước vì handler cần nó.
   - Bản chung là **bản chụp** lúc được duyệt, tách khỏi bộ của chủ. Chủ sửa thì bản chung không đổi. Danh sách, xem và lưu về đọc từ bản chụp.
   - Gửi duyệt, rút lại, trả về kèm lý do, đăng, gỡ, lịch sử. Theo `TestReviewService`: khoá dòng, kiểm lần gửi mới nhất, không ai duyệt của mình trừ admin.
   - Ai cũng gửi được. Trang duyệt có chỗ cho bộ thẻ gửi từ web, không nằm trong lô nào.
   - Người học báo lỗi được bộ chung, người duyệt xử lý cùng kiểu với báo lỗi đề. Thông báo khi được đăng, trả về, gỡ.
2. **Loại `DECK`.** `submit: false` là bộ cá nhân, học được ngay. `submit: true` là gửi duyệt. Kiểm miễn phí: thẻ thiếu nghĩa, từ lặp trong bộ, phần lớn từ đã có ở một bộ chung.
3. **Loại `IDEA_QUESTION`.** Mỗi mục là một câu.
   - Quyền mới `idea:manage`, chỉ ADMIN có, dùng để gửi, đăng, thêm và xoá. Thay `content:publish` ở `IdeaController` và ở nút trên màn hình. Trên web admin vẫn thêm là hiện ngay.
   - Cổng đòi mỗi mục có bản nháp, mà `idea_question` chưa có trạng thái. Thêm trạng thái vào bảng đó. Người học chỉ thấy câu đã đăng, ở **mọi** chỗ đọc: danh sách, mở theo id, nộp bài. Gỡ câu đã có người trả lời thì bài cũ của họ vẫn mở được.
4. **Loại `LESSON`.** Gọi `LessonService`. Gửi được thì phải có quyền chỉ ADMIN có, theo điều owner đã chốt; đăng vẫn cần `content:publish`. File audio, video, ảnh bìa đi qua `POST /intake/uploads`. Ghi một dòng trong `tools/voa-lessons/README.md` là có đường mới, không viết lại script đó.

## Đợt 4: MCP và blog (BAND-103)

1. **MCP ở `/api/v1/mcp`**, theo cấu hình đã thử ở "Kết quả bước 0". Năm công cụ, chung cho mọi loại: xem loại, xem dạng dữ liệu, kiểm thử, gửi lô, xem kết quả. Công cụ gọi đúng service của API, không chép luật.
2. **Trang hướng dẫn nối** nằm cạnh trang token: lệnh cho Claude Code, cách cho Codex, Claude trên web. Chỉ ghi "đã chạy được" cho cái đã thử thật. Có vài câu mẫu để người dùng nói với AI.
3. **Loại `POST`** trong `community`. Nội dung blog là cây JSON có danh sách khối cho phép (`RichTextPolicy`), AI khó viết đúng. Cho gửi Markdown rồi đổi sang cây đó bằng code phía server, đi qua đúng `RichTextPolicy`. Phần Markdown không hỗ trợ thì báo lỗi rõ, không bỏ im lặng.
4. **Cập nhật** `tools/intake/README.md`, bảng trong [spec đường nạp](../specs/2026-12-26-content-intake-design.md), `modules.md`, `database.md`, `/privacy` nếu thu thêm dữ liệu.

## Dễ sai

- **Nâng cấp production:** bộ đang chia sẻ phải được chụp thành bản chung ngay trong migration, không biến mất khỏi kho. Câu hỏi đang có phải thành trạng thái đã đăng.
- **Ảnh bìa bộ thẻ** dùng chung một file giữa bộ gốc, bản chụp và các bản lưu về. Chỗ dọn file (`deleteUnused`) hiện chỉ đếm bảng `deck`.
- **Bộ riêng tư không lộ** ở danh sách, tìm kiếm, link trực tiếp, kể cả tên. Gỡ có hiệu lực ngay. Bản người học đã lưu về vẫn còn.
- **Tạo lại không nhân đôi:** `create` nhận lại cùng mã mục phải ra đúng một bản, kể cả khi job chết giữa chừng.
- **Giới hạn:** token thường vẫn theo mức 100 bộ thẻ cá nhân. `limited = false` mới được vượt.
- **Token mở thêm đúng một đường dẫn** là `/api/v1/mcp`, không mở cả nhánh con hay route khác. Giữ mọi test quyền cũ.
- **MCP không kèm token** đang nhận 403. Thử với Claude Code xem có cần 401 không.
- **Lỗi trả cho AI phải sửa được:** nói mục nào, trường nào, sai gì. Không trả stack trace.
- **Quyền của AI:** không công cụ nào đăng, xoá, hay đọc dữ liệu của người khác. Chữ trong nội dung hiện dạng chữ thường, có test HTML độc hại.
- **Thông báo:** ràng buộc `ck_notification_type` phải giữ mọi loại của #80 và #85.

## Nghiệm thu

- Trên trình duyệt thật qua proxy, mỗi loại đi trọn: gửi bằng script → duyệt theo lô → người học thấy → gỡ → không thấy nữa.
- Người học chia sẻ bộ thẻ từ web → người duyệt đăng → người học khác lưu về → chủ sửa → bản chung chưa đổi → gửi lại.
- **Claude Code thật** nối vào `http://localhost:<PROXY_PORT>/api/v1/mcp` bằng token: tạo một bộ thẻ cá nhân, một đề nháp, và sửa được một mục báo lỗi. Chạy ngắn vì dùng gói của owner. Xoá cấu hình MCP đó khi xong. Codex thì thử nếu máy đã đăng nhập, không thì ghi là chưa thử.
- Test migration chạy trên dữ liệu có sẵn bộ đang chia sẻ và câu hỏi đã có người trả lời.
- `sh mvnw verify`; `bun run lint`, `check-types`, `test`, `build`, `test:smoke`; `bash deploy/check.sh` nếu sửa `deploy/`. Đủ `vi` và `en`, bàn phím, 390 px.

## Owner phải làm

Ghi vào `deploy/README.md` và đầu PR. Nếu MCP nhận lô lớn thì nginx cần cùng mức dung lượng cho `/api/v1/mcp`.

## Luật chung

Theo mục "Luật chung" của [bản giao việc trước](2026-12-26-band-100-intake-gate.md), đổi mã task thành `BAND-102` và `BAND-103`. Viết plan từng bước rồi làm liền hai đợt, không dừng chờ owner, trừ khi phải đổi điều đã chốt, tốn thêm tiền hoặc xoá dữ liệu.

**Xong khi:** PR xanh CI, có ảnh màn hình, danh sách điểm tự chốt, việc owner phải làm, và phần chưa kiểm.
