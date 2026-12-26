# Epic Nguồn đề: giao việc cho điều phối viên

**Owner giao · 25/12/2026.** Worktree `BAND-56-exam-sources`, nhánh `feature/band-56-exam-sources`.

**Mục tiêu:** kho đề đầy lên được mà không phải gõ tay. Người dùng đưa file Word, PDF, ảnh hoặc nhờ AI sinh, sửa lại, gửi duyệt, biết kết quả duyệt; người học báo được câu sai. Đây là mục E2 của [thiết kế v2](../specs/2026-12-19-bandup-v2-vstep-design.md).

| Task | Việc |
|---|---|
| BAND-56 | Nhập đề từ Word, PDF, ảnh chụp và bản scan |
| BAND-57 | Sinh đề bằng AI, dùng lại phần chạy nền và gọi ai-service của BAND-56 |
| BAND-55 | Thông báo trong web khi trạng thái đề thay đổi |
| BAND-54 | Người học báo đề hoặc câu hỏi có lỗi |
| BAND-59 | Rút lại đề đã gửi duyệt |
| BAND-60 | So sánh hai lần gửi duyệt |

Chỗ cần để ý khi chia đợt (kiểm lại với code, đừng tin sẵn):
- BAND-54, 59, 60 cùng sửa phần duyệt đề, chạy song song dễ đụng nhau. BAND-57 chờ phần nền của BAND-56.
- `modules/content/event` đang trống. BAND-55 cần event khi đề được xuất bản, trả về, gỡ. Phần thông báo nên nhận được thêm loại khác sau này: báo lỗi đề, gói sắp hết hạn (BAND-61 của epic kia).
- Mô tả BAND-56, 57 viết trước khi AI bật. Giờ backend đã gọi ai-service và AI chạy trên production từ 25/12/2026, **chưa có trần cứng nào cho chi phí**. Hai task này tốn tiền hơn chấm bài nhiều, nên spec phải có hạn mức mỗi người, trần chung mỗi ngày, và ai được dùng. Hạn mức theo gói thuộc `billing`, bàn với điều phối viên bên kia.
- Chữ trong file tải lên là nội dung không tin được, theo cách của BAND-81.
- Đề từ sách: thiết kế v2 ghi chỉ dùng riêng, mà web đã mở công khai. Hỏi owner.

## Cách chạy epic

1. **Bạn là điều phối viên của trọn epic này**, tới khi có một PR xanh CI chờ owner. Owner nói chuyện trực tiếp với bạn trong chat này, bằng tiếng Việt.
2. **Bước đầu, rồi dừng:** đọc mô tả và mọi comment của từng task trên Kaneo (MCP "Dorriss MCP", project BAND), đọc `AGENTS.md`, thiết kế v2, ADR liên quan và code hiện có. Viết **một spec chung cho cả epic** và kế hoạch chia đợt vào file này (hoặc file cạnh nó), commit. Gom mọi câu "cần chốt trong spec" của các task thành một danh sách ngắn, mỗi câu kèm đề xuất, rồi hỏi owner **một lần**. Chưa được duyệt thì chưa mở worktree con và chưa code.
3. Owner duyệt xong thì chạy liền các đợt, không dừng hỏi giữa chừng, trừ khi gặp việc chỉ owner quyết được.
4. **Không tạo task Kaneo mới** khi chưa cho owner xem trước. Chỉ dùng các task đã liệt kê. Bạn chuyển trạng thái: In Progress khi bắt đầu, In Review kèm comment tóm tắt khi xong. Done là của owner.

## Mở worktree con

- Đọc `$ORCA_CLI_COMMAND skills get orchestration` trước. **Tối đa 2 agent con chạy cùng lúc**, vì epic kia cũng đang chạy và máy có 14 GB RAM. Việc nhỏ thì tự làm, không cần mở con.
- Tạo con **từ nhánh epic, không phải từ main**, cấp env, rồi mới mở agent:

```sh
$ORCA_CLI_COMMAND worktree create --name BAND-N-slug --branch feature/band-N-slug --base-branch <nhánh epic> --parent-worktree active --json
~/orca/workspaces/bandup/provision-env.sh ~/orca/workspaces/bandup/BAND-N-slug N
$ORCA_CLI_COMMAND orchestration worker-start --environment local --worktree path:<đường dẫn> --agent claude --spec-file <file>
```

- Cổng là 30000 + 100 × N, script tự kiểm cổng trống. Biến mới do agent thêm thì chép về `.env` của checkout chính trước khi xoá worktree.
- Con chỉ commit trên nhánh của mình: không push, không mở PR, không merge, không sửa Kaneo. Bạn review, gộp vào nhánh epic, xoá worktree con sau khi gộp. Xem file bị git bỏ qua trước khi xoá.
- Khoá hợp đồng dùng chung (API, DTO, migration, mã lỗi) trên nhánh epic trước khi chia cho nhiều con.

## Luật chung

1. Một PR cho cả epic, mở vào `origin` (namdang-fdp/bandup). Không push lên upstream, không merge, không push main, không tag. GitHub viết tiếng Anh, tài liệu trong `docs/` viết tiếng Việt. Commit nhỏ, kiểu conventional, có mã task.
2. **Không in giá trị trong `.env`, `auth/.env` hay biến môi trường production.** Đã có nhiều agent làm lộ khoá ra log. Cần cổng thì `grep -E '^[A-Z_]+_PORT=' .env`. Không `cat .env`, không `env`, không `docker compose config` thiếu `-q`, không `docker inspect` phần Env.
3. Giữ `AI_PROVIDER=fake`. Muốn gọi AI thật để đo thì hỏi owner trước, kèm chi phí ước tính. Không gửi email thật, thư ở máy vào Mailpit. Không đụng VPS.
4. Khoá payOS trong `.env` là **khoá production**: không tạo đơn thật, không đăng ký webhook. Thử bằng payOS giả.
5. Việc nặng (`mvnw verify`, `next build`, `docker compose build`, cả bộ `pytest`) chạy qua `flock ~/.cache/bandup-heavy.lock <lệnh>`. Mã thoát 137 là hết RAM, chạy lại, không coi là đạt.
6. Theo `backend/AGENTS.md` và `frontend/README.md`. JPA, không SQL thô trong code; SQL migration nhiều dòng, từ khoá viết hoa. Frontend dùng tối đa shadcn, theo `design/system`; đủ `vi.json` và `en.json`. Không viết "sắp có", không hứa thứ chưa chạy.
7. Web mở cho mọi người đăng ký: thiết kế quyền, giới hạn và riêng tư cho người lạ. Người đăng không bao giờ tự duyệt đề của mình, trừ admin (owner đổi 25/12/2026).
8. Event có thể đến hai lần, muộn hoặc sai thứ tự: có test cho cả ba. Module cùng tầng không gọi nhau, xem ADR-001 và ADR-008.
9. Nghiệm thu: `sh mvnw verify`; `bun run lint`, `check-types`, `test`, `build`, `test:smoke`; thử trên trình duyệt thật qua proxy, vi và en, bàn phím, 390 px, hai tài khoản khác nhau. Báo trung thực phần chưa kiểm.
10. Trước khi báo xong: tắt container, volume, image và server do mình mở, xoá file tạm lớn. Không đụng thứ của agent khác.

## Ranh giới với epic kia

| | Nguồn đề (BAND-56) | Gói và thanh toán (BAND-62) |
|---|---|---|
| Schema được thêm migration | `content` từ V5, `practice` từ V7, `engagement` từ V5, ai-service từ 005 | `billing` từ V3, `identity` từ V6, `auth` |
| Bruno | 370 đến 419 | 420 đến 459 |
| Không đụng | `modules/billing`, trang gói | `modules/content`, `ai-service`, `modules/engagement` |

- Mỗi schema chỉ một epic sửa, nên PR nào merge trước cũng được, Flyway không bị nhảy số. Cần sửa phần của bên kia thì nhắn điều phối viên bên đó bằng `$ORCA_CLI_COMMAND orchestration send` (tìm chat theo worktree bằng `agent list --json`), không tự sửa.
- File chung hay đụng: `openapi.json`, `schema.d.ts`, `vi.json`, `en.json`, thanh bên, trang `/privacy`. PR merge sau thì kéo main về và sinh lại.
- `/privacy` phải đổi trước hoặc cùng lúc với việc thu loại dữ liệu mới.
- Đang hoãn, không kéo vào: thi thử và phòng nói (BAND-53, 76), hẻm 3D (BAND-72 đến 74), BAND-58, 97, 98.

## Spec và đợt

[Spec chung](../specs/2026-12-25-epic-exam-sources-design.md): câu cần owner chốt, thiết kế, chia hai làn. Agent con chạy Opus 5.6 (owner chọn 25/12/2026). Chưa duyệt thì chưa mở worktree con.
