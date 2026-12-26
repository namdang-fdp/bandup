# Cổng nạp dữ liệu và duyệt theo lô: giao việc cho agent

**26/12/2026 · BAND-100 và BAND-101 · nhánh `feature/band-100-intake-gate` · một PR vào `main` của `namdang-fdp/bandup`.**

**Mục tiêu:** Claude Code, Codex hoặc một script gửi được 40 đề bằng token; người duyệt xem mục nghi vấn và vài mẫu rồi đăng cả lô, và gỡ lại được cả lô.

Thiết kế đã duyệt: [Cổng nạp dữ liệu](../specs/2026-12-26-intake-gate-design.md). File này chỉ ghi thứ tự làm và chỗ dễ sai. Hai bên nói khác nhau thì theo spec, trừ khi ở đây ghi rõ lý do.

**Không làm trong PR này:** bộ thẻ, câu hỏi, bài nghe (BAND-102), MCP và blog (BAND-103), pipeline tách sách. Khung phải nhận thêm được chúng, nhưng không viết trước code cho chúng.

## Bước 0: thử chỗ rủi ro trước

Làm nhanh, không giữ code thử. Cái nào không được thì dừng và báo owner kèm cách khác.

1. `intake.api.IntakeHandler` khai báo ở `intake`, `content` cài đặt, `ModulesTest` và `ArchitectureRulesTest` vẫn qua.
2. Thêm schema `intake` vào database đã có dữ liệu của `main`, với role `bandup_app` như ở `auth/provision.sql`.
3. Spring AI MCP chạy được dưới `/api/v1/mcp` với Spring Boot 4.2 và `SessionFilter`. Chỉ để biết trước cho BAND-103: ghi kết quả vào spec, **không thêm dependency vào PR này**.

## Đợt 1: cổng nạp (BAND-100)

1. **Khung module.** `intake` với `api/`, `event/`, schema riêng, `package-info.java`. Sửa cùng lúc: `ModuleMigrations.MODULES`, `auth/provision.sql`, `ModulesTest`, `BaselineSchemaTest`, `modules.md`, `backend/AGENTS.md` ("nine modules"), `database.md`, ADR-016 mới, `docs/adr/README.md`.
2. **Token.** Bảng `identity.api_token`, service, API tạo, xem, thu hồi. `SessionFilter` nhận `Authorization: Bearer`. Sửa ADR-002.
3. **Gửi lô.** `POST /intake/packages`, job xử lý từng mục, kết quả từng mục, `POST /intake/check`, `GET /intake/types`.
4. **Loại Đề.** Cài đặt trong `content`, gọi `TestDraftService` và `TestReviewService` có sẵn. Dạng dữ liệu là `SaveTestRequest` đang dùng cho nhập JSON.
5. **File đi kèm.** `POST /intake/uploads` cho audio và ảnh của đề.
6. **Máy kiểm miễn phí.** Cấu trúc, đáp án, audio, trùng trong lô và với đề đã đăng.
7. **Trang token** trong phần tài khoản, và trang "Lô đã gửi" của người gửi.
8. **`tools/intake/send.py`:** chỉ dùng thư viện chuẩn Python như `tools/voa-lessons/load.py`, đọc token từ biến môi trường, có `--check`. README kèm một đoạn hướng dẫn để dán cho Claude Code hoặc Codex.

## Đợt 2: duyệt theo lô (BAND-101)

1. **API duyệt:** danh sách lô, chi tiết, mẫu, đăng phần đạt, trả về nhiều mục, gỡ cả lô.
2. **Trang `/admin/intake`** và trang một lô, theo hình trong spec mục 6. Mở từng đề bằng trang duyệt đang có, có nút quay lại lô và sang mục sau.
3. **AI giải lại** khi người duyệt bấm: ước tính chi phí, chạy nền, kết quả thành phát hiện của mục.
4. **Thông báo** một lần cho mỗi lô.
5. **Báo lỗi của người học** hiện đề thuộc lô nào, bấm vào là tới lô.
6. **`/privacy`** nói về token và lô đã gửi.

## Dễ sai

- **Token bỏ quyền admin, nhưng giới hạn nháp dựa vào quyền admin** (`TestDraftService.limited`). Token nạp lớn phải truyền `limited = false`, và chỉ khi người tạo **đang** giữ role ADMIN. Lúc dùng token không có phiên 2FA, nên kiểm role trong database.
- **Người gửi là người dùng thường mà xin đăng:** đi đúng đường `submit` đang có, giữ giới hạn 100 đề chưa đăng.
- **`SessionFilter`:** token được miễn kiểm `Origin` và CSRF chỉ khi đúng đường dẫn **và** có header. Có header thì bỏ qua cookie. Token sai không được rơi xuống cách đăng nhập bằng cookie. Giữ cách trừ rồi trả lượt theo IP. Token gửi tới route khác thì 401.
- **Không ghi token vào log**, kể cả log lỗi. Database chỉ lưu SHA-256 của token; token là chuỗi ngẫu nhiên đủ dài nên không cần băm chậm.
- **Hai transaction:** module tạo đề và cổng ghi kết quả không chung transaction. Job chết ở giữa rồi chạy lại phải nhận ra đề đã tạo. Có test cho đúng tình huống đó.
- **Gửi trùng cùng lúc:** hai request cùng `senderRef` chỉ ra một lô. Cùng `senderRef` mà khác nội dung thì 409, không im lặng trả lô cũ.
- **Đăng cả lô** gửi kèm mã lần gửi duyệt mà người duyệt đã thấy, theo `SUBMISSION_OUTDATED` đang có. Đề bị rút, sửa, hoặc đăng lẻ trong lúc đó thì bỏ qua và nói rõ.
- **Không ai duyệt lô của mình, trừ admin.** Luật nằm ở `TestReviewService`, đừng chép lại ở cổng.
- **Mẫu do server chọn và ghi nhận**, tính cho từng người duyệt. Người chưa xem đủ mẫu mà gọi thẳng API đăng thì bị từ chối.
- **Thông báo:** đăng 40 đề đang phát 40 event, mỗi event một thông báo. Phải chặn phần lẻ khi đăng theo lô mà không làm hỏng đăng lẻ và các nơi khác đang nghe event này.
- **AI giải lại:** phần giải đang nằm trong `TestGenerationJob`, gắn với một lần sinh đề. Tách phần dùng chung, đừng chép. Chi phí phải được đếm vào mức 2 USD/ngày (`AiBudgetPolicy.FEATURES` lọc theo tên) và có trần riêng 1 USD. `running_ai_work` chỉ cho mỗi người một việc: chạy lần lượt trong một việc.
- **Chữ trong đề là nội dung không tin được** khi đưa cho AI: theo cách của BAND-81.
- **Kiểm trùng với kho lớn:** dùng băm có chỉ mục, không quét mọi đề. Đề đã có trước migration cũng phải được băm.
- **File tải lên mà không dùng** phải được dọn. Server không tải từ link người gửi đưa.
- **Dung lượng JSON:** lô 10 MB phải qua được Caddy, Spring và nginx trên VPS. Chưa biết nginx cho bao nhiêu thì ghi vào phần owner phải làm.

## Nghiệm thu

- Script gửi 40 đề **tự viết hoặc sinh bằng code** (repo public, không dùng đề trong sách): có đề đạt, đề nghi vấn, đề hỏng. Chạy lại không tạo trùng.
- Trên trình duyệt thật qua proxy: tạo token → gửi → xem kết quả → duyệt mục nghi vấn → đọc mẫu → đăng → người học thấy → gỡ cả lô → người học không thấy. Ba tài khoản: người gửi, người duyệt, người học.
- Test quyền cho token: thu hồi, hết hạn, tài khoản bị khoá, mất role ADMIN, route khác, có cả cookie lẫn token.
- `sh mvnw verify`; `bun run lint`, `check-types`, `test`, `build`, `test:smoke`; `pytest` nếu sửa `ai-service`; `bash deploy/check.sh` nếu sửa `deploy/`.
- Đủ `vi` và `en`, bàn phím, 390 px.
- Test chứng minh thêm được loại mới mà không sửa `intake`: một loại giả chỉ có trong code test.

## Owner phải làm trước khi lên production

Ghi vào `deploy/README.md` và đầu PR:

```sql
CREATE SCHEMA intake AUTHORIZATION bandup_app;
REVOKE ALL ON SCHEMA intake FROM public;
```

Chạy bằng tài khoản quản trị database **trước khi** merge PR release. Agent không đụng VPS.

## Ranh giới với PR đang mở

| | Của nhánh này |
|---|---|
| Migration | `intake` từ V1, `identity` V9, `content` từ V13, `engagement` V8 |
| ADR | 016, sửa 002 |
| Bruno `seq` | 620 đến 659 |

- #80 (blog), #81 (phòng nói), #83 (phòng học) đang mở và giữ `identity` V7, V8, `engagement` V6, V7. **PR này merge sau cả ba**, vì Flyway không nhận số nhỏ hơn đến sau. Trước khi mở PR: `git fetch`, gộp `main`, đổi số migration chưa merge của mình nếu cần.
- Khi gộp `main`: sinh lại `openapi.json` và `schema.d.ts`, không gộp tay.

## Luật chung

1. Đọc `AGENTS.md`, `backend/AGENTS.md`, `frontend/README.md`, `docs/architecture/modules.md` trước khi code.
2. Làm liền cả hai đợt, commit nhỏ theo từng bước, có mã `BAND-100` hoặc `BAND-101`. Chỉ dừng hỏi khi bước 0 không được, khi phải đổi điều owner đã chốt, hoặc khi việc tốn thêm tiền hay xoá dữ liệu.
3. Push nhánh lên `origin` và mở một PR tiếng Anh bằng `gh pr create --repo namdang-fdp/bandup --base main`. **Không merge, không push `main`, không push upstream, không tag.** Theo dõi CI tới khi xanh.
4. **Không in giá trị trong `.env`, `auth/.env`.** Cần cổng thì `grep -E '^[A-Z_]+_PORT=' .env`. Không `cat .env`, không `env`, không `docker compose config` thiếu `-q`, không `docker inspect` phần Env.
5. Giữ `AI_PROVIDER=fake`. Khoá payOS trong `.env` là khoá production: để trống ba biến `PAYOS_*` trong shell khi chạy stack. Không gửi email thật.
6. Việc nặng chạy qua `flock ~/.cache/bandup-heavy.lock <lệnh>`. Mã thoát 137 là hết RAM: chạy lại, không coi là đạt.
7. JPA, không SQL thô trong Java. SQL migration nhiều dòng, từ khoá viết hoa. Frontend dùng shadcn và token sẵn có. Không viết "sắp có".
8. Kaneo ("Dorriss MCP", project BAND): chuyển task sang In Progress khi bắt đầu, In Review kèm comment tóm tắt khi xong. Done là của owner. Không tạo task mới.
9. Trước khi báo xong: tắt container, volume, image do mình mở, xoá file tạm. Không đụng thứ của agent khác.
10. Báo trung thực phần chưa kiểm. Trả lời owner bằng tiếng Việt, ngắn, dễ hiểu.

**Xong khi:** PR xanh CI, có ảnh màn hình, danh sách điểm tự chốt, việc owner phải làm trên VPS, và phần chưa kiểm.
