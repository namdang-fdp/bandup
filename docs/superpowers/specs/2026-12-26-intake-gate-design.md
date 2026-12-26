# Cổng nạp dữ liệu

**Owner duyệt ngày 26/12/2026** · Kaneo BAND-100 đến 103 · [plan đợt 1 và 2](../plans/2026-12-26-band-100-intake-gate.md) · nối tiếp [Mọi loại nội dung đều có đường nạp](2026-12-26-content-intake-design.md)

## Mục đích

BandUp cạnh tranh bằng lượng nội dung. Cần một cổng để người, agent (qua MCP) và sau này là data pipeline cùng gửi nội dung vào, mỗi lần nhiều mục, và **không mục nào tới người học khi chưa có người duyệt**.

Xong thì:

- Agent của một người dùng tạo được bộ thẻ để người đó học ngay, hoặc đề nháp của người đó.
- Pipeline gửi được một lô đề. Máy kiểm trước, người duyệt xem chỗ nghi vấn và vài mẫu rồi đăng cả lô.
- Thêm một loại dữ liệu mới không phải sửa cổng, token, MCP hay khung trang duyệt.

**Không làm ở đây:** pipeline tách sách (epic riêng, chỉ chốt phần hợp đồng ở cuối), phòng thi, sinh nội dung bằng AI của BandUp.

## Các cách đã xét

| Cách | Được | Mất |
|---|---|---|
| **A. Cổng chung, mỗi loại tự khai báo (chọn)** | Dùng lại bản nháp, trình soạn và trang duyệt đang có. Thêm loại mới là viết một bộ xử lý | Phải làm khung trước |
| B. Giữ API riêng từng loại, thêm token | Nhanh nhất | Không có lô, mỗi loại tự làm phần duyệt |
| C. Một kho chờ chung, duyệt xong mới tạo | Thêm loại dễ nhất | Làm lại trình soạn, xem trước và so sánh của đề |

## Đường đi của một lô

```mermaid
flowchart TD
    S[Agent, pipeline, script] -->|token| P[Nhận lô, lưu nguyên bản]
    P --> K[Kiểm từng mục]
    K -->|hỏng| X[Báo lỗi cho người gửi]
    K -->|được| N[Tạo bản nháp trong module của nó]
    N -->|không xin đăng| M[Của riêng người gửi]
    N -->|xin đăng| D[Trang duyệt theo lô]
    D -->|người bấm| H[Người học]
```

## Thiết kế

### 1. Module `intake`

Module thứ mười, ở tầng Nền, chỉ gọi `identity`. Nó khai báo interface `IntakeHandler` trong `api/`; `content`, `vocabulary`, `community` cài đặt, nên phụ thuộc vẫn một chiều, như `identity.api.PageGuard`. Khác một điểm: `PageGuard` chỉ để hỏi, còn interface này có cả lệnh (tạo, đăng, gỡ). Mở rộng luật đó phải ghi vào ADR mới và `modules.md`.

Mỗi loại khai báo:

| Phần | Việc |
|---|---|
| Mã và kiểu dữ liệu | Ví dụ `TEST`. JSON Schema sinh từ kiểu này, dùng cho cả tài liệu và MCP |
| Kiểm | Trả danh sách phát hiện: chặn, hoặc cần xem, kèm vị trí |
| Tạo nháp | Nhận mã mục. Gọi lại với cùng mã thì trả bản đã tạo |
| Xin đăng, đăng, gỡ | Gọi service duyệt đang có của module, giữ nguyên luật ở đó |
| Quyền | Ai được gửi, và quyền nào được đăng, gỡ. Câu hỏi "Biến ý thành câu" cần `idea:manage`, nên người duyệt không đăng được |
| Trạng thái | Hỏi trực tiếp module, cổng không chép lại. Đăng lẻ ở trang cũ thì lô vẫn hiện đúng |

Câu hỏi "Biến ý thành câu" không có bản nháp cho người gửi, nên chỉ gửi được khi xin đăng. Câu chờ duyệt nằm trong bảng câu hỏi với trạng thái `IN_REVIEW`, không nằm trong cổng (đổi khi làm BAND-102, để mọi loại đi cùng một đường).

Bảng: `intake.package` (người gửi, token, loại, tên, nguồn, mã riêng của người gửi), `intake.item` (nội dung JSON, băm, trạng thái, mã bản đã tạo, phát hiện), `intake.package_action` (ai đăng, gỡ, lúc nào, kết quả). Nội dung JSON bị xoá 30 ngày sau khi tạo nháp xong.

Mỗi mục là một transaction trong job nền. Mục 7 hỏng thì 39 mục còn lại vẫn vào. Gửi lại cùng `senderRef` thì nhận lại lô cũ, không tạo trùng.

### 2. API

| Route | Việc |
|---|---|
| `GET /intake/types`, `GET /intake/types/{code}` | Loại nào gửi được, dạng JSON, ví dụ |
| `POST /intake/check` | Kiểm thử, không lưu gì |
| `POST /intake/packages` | Gửi lô, trả 202 và mã lô |
| `GET /intake/packages`, `GET /intake/packages/{id}` | Lô của mình, kết quả từng mục |
| `POST /intake/uploads` | Xin chỗ tải audio, ảnh. Server không tự tải từ đường link người gửi đưa |
| `GET /admin/intake/packages…`, `POST …/publish`, `POST …/retract`, `POST …/solve` | Trang duyệt |

```json
{
  "type": "DECK",
  "title": "Từ vựng chương 1-5",
  "senderRef": "book-x-ch1-5",
  "source": {"kind": "BOOK", "name": "…", "url": null},
  "submit": true,
  "items": [{"ref": "ch1", "data": {"title": "…", "items": []}}]
}
```

`submit: false` là mặc định: tạo cho riêng mình. `submit: true` là xin đăng cho mọi người.

### 3. Token

- Bảng `identity.api_token`: chỉ lưu băm, tên, hạn dùng (mặc định 90 ngày, tối đa 1 năm), lần dùng cuối, ngày thu hồi. Token chỉ hiện một lần. Tạo và thu hồi ở trang tài khoản.
- Gửi bằng header `Authorization: Bearer`. Chỉ mở được route `/intake/**` và MCP. Mọi route khác trả 401.
- Token **không mang quyền nào của người tạo**, nên không đọc bài làm, không duyệt, không đăng. Tài khoản bị khoá thì token hết tác dụng ngay.
- Hai mức. **Thường**: ai cũng tạo được. **Nạp lớn**: chỉ admin tạo, trong phiên đã qua 2FA. Admin mất quyền thì token mức này hết tác dụng, kiểm ở mỗi request. Mức này cần có vì token bỏ quyền admin, nên pipeline của owner sẽ vướng giới hạn số bản nháp của người thường.
- `SessionFilter` hiện chặn mọi lệnh ghi không có `Origin` của web, và CSRF cũng vậy. Token được miễn cả hai, chỉ khi request vừa đúng đường dẫn vừa có header đó, và khi ấy cookie bị bỏ qua.
- Giới hạn tần suất giữ như phiên đăng nhập: trừ lượt theo IP trước, trả lại khi token đúng, rồi tính theo người dùng.

| | Thường | Nạp lớn |
|---|---|---|
| Số mục mỗi lô | 20 | 200 |
| Số lô mỗi ngày | 20 | 500 |
| Dung lượng JSON mỗi lô | 2 MB | 10 MB |
| Giới hạn bản nháp, bộ thẻ | Như trên web | Không |

### 4. Các loại

| Loại | Ai gửi | Bản nháp | Đợt |
|---|---|---|---|
| Đề, part | Ai cũng được | Có sẵn | 1 |
| Bộ thẻ (từ nằm trong bộ thẻ) | Ai cũng được | Bộ cá nhân | 3 |
| Câu hỏi "Biến ý thành câu" | Token nạp lớn | Không có; chờ duyệt ngay, chỉ admin đăng | 3 |
| Bài nghe cho chép và nhại | Token nạp lớn | Có sẵn | 3 |
| Blog, viết bằng Markdown, không có ảnh | Ai cũng được | Có sẵn | 4 |

Trên web, câu hỏi "Biến ý thành câu" chỉ còn admin thêm và xoá, không cần duyệt: thêm quyền `idea:manage` cho ADMIN, bỏ `content:publish` ở ba chỗ đang dùng (thêm, xoá, nút trên màn hình).

### 5. Máy kiểm

**Miễn phí, chạy với mọi mục:**

- Cấu trúc theo luật kỳ thi, thiếu đáp án, đáp án không nằm trong lựa chọn, thiếu audio.
- Trùng: băm chữ đã chuẩn hoá của từng câu hỏi (với bộ thẻ là từng từ), so trong lô và với nội dung đã đăng. Báo "18/40 câu đã có ở đề Y". Câu bị viết lại khác chữ thì cách này không bắt được.

**Tốn tiền, chỉ khi người duyệt bấm:** AI giải lại mà không thấy đáp án, dùng lại phần của BAND-57. Hiện chi phí ước tính trước. Nằm trong mức 2 USD/ngày đang có, nhưng chỉ được dùng tối đa 1 USD, để một lô lớn không làm mọi người hết lượt nhập đề (Q5).

Máy chỉ xếp mục vào nhóm **đạt** hoặc **cần xem**. Máy không đăng gì.

### 6. Trang duyệt theo lô

```text
Sách X, chương 1-5 · 40 đề · nguồn: Sách · gửi bằng token "pipeline"

  31 đạt     7 cần xem     2 hỏng

  Cần xem
  Đề 12   Câu 7: AI giải ra B, đáp án ghi C          [Mở]
  Đề 18   18/40 câu đã có ở "Đề Y"                   [Mở]

  Mẫu cần đọc: 2/4 đã xem                            [Mở mẫu tiếp theo]

  [AI giải lại 31 đề · khoảng … USD]   [Đăng 31 đề đạt] (mở khi xem đủ mẫu)
```

- Server chọn mẫu ngẫu nhiên: 10% số mục đạt, ít nhất 3, nhiều nhất 10. Server ghi mẫu nào đã mở, nên không lách được nút đăng.
- Mục **cần xem** không đi theo nút đăng cả lô. Mở từng mục, sửa hoặc đăng riêng.
- Phím tắt sang mục sau, đăng, trả về. Trả về nhiều mục với cùng một lý do.
- Đăng chạy nền, từng mục một. Mục nào bị sửa sau khi người duyệt tải trang thì bị bỏ lại và nói rõ.
- **Gỡ cả lô:** gỡ mọi mục đã đăng của lô, kèm lý do. Bài đã làm và bộ thẻ đã lưu về vẫn còn.
- Luật cũ giữ nguyên: không ai duyệt nội dung của mình, trừ admin. Một lô gửi một thông báo, không phải 40.

### 7. Chia sẻ bộ thẻ có duyệt

- Bấm "Chia sẻ" là gửi duyệt, ai cũng dùng được. Người duyệt đăng hoặc trả về kèm lý do.
- Người học thấy **bản chụp lúc gửi duyệt**, đúng bản người duyệt đã đọc. Chủ bộ sửa thì bản chung chưa đổi, muốn đổi thì gửi lại.
- Admin chia sẻ bộ của mình: vẫn gửi, rồi tự duyệt được, như với đề.
- Bộ đang chia sẻ trên production được chuyển thành bản đã duyệt, không biến mất.
- Người học báo lỗi được bộ chung. Chưa hiện tên người đăng, như hiện nay.

### 8. MCP

Đặt ở `/api/v1/mcp` trong backend, để không phải thêm service hay đổi proxy. Năm công cụ chung: xem loại, xem dạng dữ liệu, kiểm thử, gửi lô, xem kết quả. Thêm loại mới thì MCP tự có.

Đăng nhập bằng token ở mục 3. Dùng [Spring AI MCP](https://docs.spring.io/spring-ai/reference/mcp/server/stateless.html), bản 2.x làm cho [Spring Boot 4](https://spring.io/blog/2026/06/12/spring-ai-2-0-0-GA-available-now/). Theo tài liệu của [Claude](https://support.claude.com/en/articles/11175166-getting-started-with-custom-connectors) và [OpenAI](https://help.openai.com/en/articles/12584461-developer-mode-and-full-mcp-connectors-in-chatgpt), chưa thử:

| AI | Dùng được không |
|---|---|
| Claude Code và agent cho đặt header | Được |
| Claude trên web | Được, đặt token ở header. Gói miễn phí thêm được một kết nối (hai trang của hãng nói khác nhau, phải thử) |
| ChatGPT | Chỉ gói Business, Enterprise, Edu cho ghi dữ liệu |

Người không dùng được MCP vẫn chép câu lệnh rồi dán như hiện nay. Đăng nhập kiểu OAuth để sau, khi có người cần.

## Hợp đồng cho pipeline sau này

Pipeline chạy ngoài BandUp, trên máy của owner, và chỉ biết API ở mục 2. Các bước: đọc file → tách chương và đề → thành JSON → tự kiểm → gửi lô. Mỗi bước lưu kết quả ra đĩa để chạy lại từ bước hỏng. Sách gốc không vào repo, không lên server. Dùng `senderRef` và `ref` để gửi lại an toàn.

## Kế hoạch

| Đợt | Việc | Xong khi | PR |
|---|---|---|---|
| **1. Xương sống** | Module `intake`, token và trang quản lý token, API gửi lô, loại Đề, máy kiểm miễn phí | Một script gửi 40 đề bằng token, thấy kết quả từng đề; gửi lại không trùng | A |
| **2. Trang duyệt theo lô** | Mẫu, đăng, trả về, gỡ cả lô, AI giải lại | Duyệt xong 40 đề trên trình duyệt thật, gỡ lại được | A |
| **3. Các loại còn lại** | Bộ thẻ kèm chia sẻ có duyệt, câu hỏi, bài nghe | Mỗi loại đi trọn đường gửi → duyệt → người học thấy | B |
| **4. MCP và blog** | Máy chủ MCP, trang hướng dẫn nối, loại Blog | Claude Code tạo được một bộ thẻ và một đề nháp | B |

Đợt 1 bắt đầu bằng việc thử nhanh ba chỗ rủi ro nhất:

- `IntakeHandler` qua được kiểm tra ranh giới module.
- Spring AI MCP chạy được dưới `/api/v1` với Spring Boot 4.2.
- Schema `intake` tạo được trên database đã có dữ liệu. Ở máy, `auth/provision.sql` liệt kê tên từng schema nên phải thêm. Trên VPS, quản trị database phải tạo schema **trước khi** merge PR release, như `ai_cost` đã làm trong `deploy/README.md`.

Đợt 1 cũng sửa các test đếm module và đếm bảng, `modules.md`, ADR-002 (thêm token) và viết ADR-016. Số 014, 015 đã thuộc #83 và #80.

**Thứ tự với PR đang mở:** #80, #81 cùng sửa `SecurityConfiguration`, #81 sửa ADR-002, #80 và #83 thêm migration `identity` V7, V8. Nhánh này dùng V9 trở đi và phải merge sau hai PR đó, vì Flyway không nhận số nhỏ hơn đến sau.

## Kết quả bước 0 (26/12/2026)

Thử trên bản sao tạm của backend, không giữ code. Cả ba chỗ đều được.

| Chỗ thử | Kết quả |
|---|---|
| `IntakeHandler` và ranh giới module | Được, với một chỉnh sửa: `intake` phải đứng **trên** `identity` một bậc. `ArchitectureRulesTest` chỉ cho gọi API của tầng thấp hơn hẳn, nên để cùng tầng Nền như mục 1 thì `intake` không gọi được `identity` |
| Schema `intake` trên database đã có dữ liệu | Được. Ở máy, chạy lại `provision.sql` mới là đủ. Trên server, thiếu schema thì migration dừng với `permission denied`; chạy hai lệnh SQL của quản trị rồi chạy lại thì xong, dữ liệu cũ còn nguyên |
| Spring AI MCP dưới `/api/v1/mcp` | Được, với `spring-ai-starter-mcp-server-webmvc` 2.1.1 trên Spring Boot 4.2.1. Đặt `spring.ai.mcp.server.protocol=STATELESS` và `spring.ai.mcp.server.streamable-http.mcp-endpoint=/api/v1/mcp`. Công cụ đọc được người gọi từ `SecurityContext`. Mới thử `initialize`, `tools/list`, `tools/call` bằng HTTP, chưa nối bằng Claude Code |

Hai điều phát hiện thêm:

- Lớp CSRF chạy trước `SessionFilter`, nên token gửi tới route ghi khác nhận 403 chứ không phải 401. Token cần một filter riêng đứng trước lớp CSRF; đã thử, nhận đúng 401. Filter này phải tự làm phần trừ rồi trả lượt theo IP.
- Gọi MCP không kèm token nhận 403. BAND-103 cần xem AI có cần 401 để hỏi đăng nhập không.

[Plan từng bước](../plans/2026-12-26-band-100-101-implementation.md).

## Rủi ro

- **Lộ token:** chỉ tạo được nháp, có hạn, thu hồi được, có giới hạn mỗi ngày.
- **Nội dung gửi vào có câu lệnh nhắm vào AI giải lại:** dùng cách chặn của BAND-81, và AI không có quyền làm gì ngoài trả lời.
- **Bản quyền:** tách sách hàng loạt để đăng công khai rủi ro hơn vài đề lẻ. Lô phải ghi nguồn, trang duyệt hiện nguồn rõ, gỡ cả lô được. Việc này giảm thiệt hại chứ không làm cho hợp lệ.
- **Người duyệt đọc lướt:** mẫu bắt buộc, và báo lỗi của người học dẫn về lô để xem các đề cùng lô.
- **Riêng tư:** `/privacy` nói thêm về token và lô đã gửi. Xoá tài khoản thì xoá token.

## Owner đã chốt

| # | Câu hỏi | Quyết định |
|---|---|---|
| Q1 | Cách làm | A: cổng chung, mỗi loại tự khai báo |
| Q2 | Chia sẻ bộ thẻ | Có duyệt, và người học cũng chia sẻ được. Người học thấy bản đã duyệt |
| Q3 | Ai tạo được token | Mọi người, mức thường. Mức nạp lớn chỉ admin |
| Q4 | Số mẫu phải đọc trước khi đăng cả lô | 10%, từ 3 đến 10 |
| Q5 | Trần tiền cho AI giải lại | Tối đa 1 USD trong mức 2 USD/ngày |
| Q6 | Gộp hay tách PR | Hai PR: A là xương sống và trang duyệt, B là các loại còn lại và MCP |

## Task Kaneo

| Đợt | Task | PR |
|---|---|---|
| 1 | BAND-100: cổng nạp dữ liệu và token cho máy | A |
| 2 | BAND-101: duyệt nội dung theo lô | A |
| 3 | BAND-102: nạp và duyệt bộ thẻ, câu hỏi, bài nghe, gồm phần còn lại của BAND-69 | B |
| 4 | BAND-103: MCP cho agent, và nạp blog | B |
