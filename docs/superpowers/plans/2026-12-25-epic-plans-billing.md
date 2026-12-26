# Epic Gói và thanh toán: giao việc cho điều phối viên

**Owner giao · 25/12/2026.** Worktree `BAND-62-plans-billing`, nhánh `feature/band-62-plans-billing`.

**Mục tiêu:** người học xem được gói, mua được, biết mình còn gì và khi nào hết; admin quản lý được đơn và gói. API đã có từ BAND-23, gần như chưa có màn hình.

| Task | Việc |
|---|---|
| BAND-62 | Màn hình mua gói, gói của tôi, quản lý đơn, cấp và thu gói |
| BAND-99 | Ghi nhận hoàn tiền, tách từ BAND-62 theo yêu cầu của owner |
| BAND-63 | Trang chính sách mua gói và hoàn tiền |
| BAND-61 | Nhắc khi gói sắp hết hạn |

Chỗ cần để ý (kiểm lại với code, đừng tin sẵn):
- Đọc [spec BAND-23](../specs/2026-12-24-band-23-billing-payos-design.md) trước, các quy tắc tiền trong đó owner đã chốt.
- Nút nhận lượt AI miễn phí đã làm trong PR #73. Hook `useClaimFreeAi` ở `frontend/src/lib/billing/use-my-plan.ts` dùng lại được.
- Khi mở bán, `/privacy` cần thêm mục payOS: chữ có sẵn ở "Phụ lục: đoạn chờ" trong [spec BAND-51](../specs/2026-12-24-band-51-privacy-page-design.md).
- *(Owner đổi ngày 26/12/2026: bán luôn, bỏ công tắc.)* **Epic này không tự mở bán.** Khi chưa mở bán thì người học không thấy gì về mua gói. Ghi rõ các bước mở bán để owner làm, gồm một giao dịch thật do owner tự thử.
- BAND-63: luật phải dẫn nguồn chính thức và nêu chỗ cần người có chuyên môn xem. Không tự điền thông tin cá nhân của owner.
- BAND-61: thông báo trong web là BAND-55, thuộc epic Nguồn đề. Làm email trước, theo đường gửi mail mà nhắc học (BAND-27) đang dùng, không sửa `modules/engagement`. Kiểm trước đường đó có dùng lại được không.
- Chưa có bản vẽ cho bảng gói, gói của tôi, kết quả thanh toán và danh sách đơn. Cho owner xem phác thảo cùng spec.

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
7. Web mở cho mọi người đăng ký: thiết kế quyền, giới hạn và riêng tư cho người lạ. Người đăng không bao giờ tự duyệt đề của mình.
8. Event có thể đến hai lần, muộn hoặc sai thứ tự: có test cho cả ba. Module cùng tầng không gọi nhau, xem ADR-001 và ADR-008.
9. Nghiệm thu: `sh mvnw verify`; `bun run lint`, `check-types`, `test`, `build`, `test:smoke`; thử trên trình duyệt thật qua proxy, vi và en, bàn phím, 390 px, hai tài khoản khác nhau. Báo trung thực phần chưa kiểm.
10. Trước khi báo xong: tắt container, volume, image và server do mình mở, xoá file tạm lớn. Không đụng thứ của agent khác.

## Chia đợt

Owner duyệt ngày 25/12/2026: [spec chung](../specs/2026-12-25-band-62-plans-billing-design.md).

| Đợt | Ai | Việc | Xong khi |
|---|---|---|---|
| 1 | Điều phối viên | Khoá hợp đồng: API trong spec, billing `V3`, record event, hợp đồng `/internal/plan-ending`, `openapi.json`, `schema.d.ts`, Bruno 420+ | `mvnw verify` xanh trên nhánh epic |
| 2a | Con `feature/band-63-screens` (N=63) | `/account/plan`, hộp xác nhận, trang kết quả, đường vào, `/purchase-policy`, mục `/privacy`, biến `SELLER_*` (BAND-62, 63) | Lint, types, test, build xanh; thử trình duyệt |
| 2b | Con `feature/band-61-plan-reminder` (N=61) | Job, `plan_notice`, listener identity và bảng `plan_mail` (identity `V6`), route và mẫu thư ở `auth` (BAND-61) | Test trùng, muộn, sai thứ tự; thư vào Mailpit |
| 3 | Điều phối viên | `/admin/orders`, hoàn tiền (BAND-99), cột Gói và hộp cấp gói (BAND-62) | Người không có quyền không thấy, không mở được |
| 4 | Điều phối viên | Review, gộp, nghiệm thu cả epic, `frontend/README.md`, tài liệu, mở PR | CI xanh, task In Review |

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
