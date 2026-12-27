# BAND-76 — Phòng nói 3D với giám khảo AI

**Đã duyệt hướng làm · 26/12/2026** · Kaneo BAND-76 · Dựa trên nhánh của PR #78 · [Kế hoạch triển khai](../plans/2026-12-26-band-76-speaking-room.md) · [Tài liệu tích hợp cho thi thử](../../integration/speaking-room.md)

## Task này làm gì

Người học vào một phòng 3D, nói bằng mic với giám khảo AI theo đúng ba phần của bài thi Nói VSTEP hoặc IELTS. Xong buổi, họ nghe lại từng câu, đọc bản chép lời, thấy từ phát âm sai và điểm theo tiêu chí.

Không nằm trong task: hẻm 3D và Tom (BAND-72 đến 74), ghép vào thi thử (làm sau, theo tài liệu tích hợp).

## Owner đã chốt (26/12/2026)

| # | Việc | Quyết định |
|---|---|---|
| 1 | Công tắc | Không thêm công tắc nào. Phòng nói bật và tắt cùng toàn bộ AI bằng `AI_SERVICE_URL` như hiện nay |
| 2 | Vé vào phòng (ADR-002, D7) | Duyệt: dùng một lần, hết hạn sau 30 giây, gửi ở frame đầu, kiểm lại phiên mỗi 60 giây |
| 3 | Tiêu chí chấm Nói (ADR-004) | Duyệt VSTEP 5 tiêu chí, IELTS 4 tiêu chí, bật luôn. Bản mô tả nằm ở mục "Chấm điểm" |
| 4 | Database của ai-service (ADR-010) | Role riêng, chỉ thấy schema `ai_cost` |
| 5 | Giám khảo 3D | Ba avatar mặc vest của owner, dựng từ chính khuôn mặt owner. File nằm trong kho riêng, không vào repo |
| 6 | Tự tạo avatar | Có, nhúng Avaturn (`bandup.avaturn.dev`), chuyển đổi bằng Blender trên VPS |
| 7 | Giữ bản ghi âm | 30 ngày, người học xoá được bất cứ lúc nào |
| 8 | Azure Speech | Dùng gói miễn phí trước |
| 9 | Thời lượng | Một buổi tối đa 15 phút (trước là 12) |
| 10 | Chuyển động | Không dùng Mixamo. Tự dựng bằng code |
| 11 | Mã lấy từ RoleCue | Owner là chủ RoleCue, không cần giữ dòng bản quyền của RoleCue. Phần RoleCue lấy từ dự án khác vẫn ghi nguồn |

> [!WARNING]
> Merge PR là phòng nói mở cho mọi tài khoản trên production, vì AI thật đang chạy ở đó. Gói Azure miễn phí chỉ nhận một phòng một lúc, người thứ hai thấy báo bận.

## Hai đường vào phòng

1. **Luyện nói riêng** (task này): bốn bước, xem mục [Màn hình](#màn-hình). Mỗi buổi trừ một lượt.
2. **Từ thi thử** (task sau): module thi thử gọi `SpeakingService.open(...)` với phần Nói của bài đang thi. Cách nối ở [tài liệu tích hợp](../../integration/speaking-room.md).

| Gói | Lượt | Buổi dài tối đa |
|---|---|---|
| Free | `AI_SPEAKING_TRIAL`, 1 lần mỗi tài khoản | Một phần, 4 phút |
| Pro Lite, Pro, Pro Max, Lifetime | `AI_SPEAKING_LIVE`, 5, 7, 10, 40 mỗi tháng | 15 phút |

## Các mảnh và ranh giới

```mermaid
flowchart LR
    B[Trình duyệt] -- REST --> S[Spring<br/>practice.speaking]
    B -- "WSS /ws/speaking" --> A[ai-service<br/>phòng nói]
    A -- "/internal/v1/speaking" --> S
    S -- "/internal/v1/speaking-gradings" --> A
    A --> Z[Azure Speech, LLM]
    A -- PUT đã ký --> M[(MinIO)]
    S -- chuyển đổi --> V[avatar-service<br/>Blender]
    V -- GET, PUT đã ký --> M
```

- **Spring** giữ quyền, lượt, buổi nói, câu trả lời, điểm, avatar. Không giữ transaction khi chờ mạng.
- **ai-service** giữ đồng hồ và máy phiên của phòng đang mở, trong bộ nhớ. Không biết người học là ai ngoài một ID, không chạm bảng nghiệp vụ.
- **avatar-service** là container mới, chỉ chạy Blender, không có khoá của bên thứ ba nào.
- **Trình duyệt** chỉ vẽ và báo hai việc: đã nghe xong, đã nói xong.

## Vé và phiên

1. `POST /speaking/sessions` tạo buổi nói và giữ một lượt trong cùng transaction.
2. `POST /speaking/sessions/{id}/ticket` trả vé 32 byte ngẫu nhiên. Dòng của buổi nói giữ băm SHA-256 của vé, hạn 30 giây và ID phiên đăng nhập. Vé mới thay vé cũ.
3. Trình duyệt mở `wss://…/ws/speaking`, subprotocol `bandup.speaking.v1`. ai-service kiểm Origin rồi chờ frame `join` tối đa 5 giây.
4. ai-service đổi vé với Spring. Spring xoá băm bằng một câu `UPDATE` có điều kiện, nên hai lần đổi cùng lúc chỉ một lần được.
5. Mỗi 60 giây ai-service hỏi lại Spring. Spring hỏi auth xem phiên đăng nhập còn sống, tài khoản không bị khoá, gói còn tính năng. Mất quyền thì đóng ngay. Không hỏi được hai lần liền thì đóng và trả lượt.

Vé không nằm trong URL và không vào log. Chưa đổi vé thì mọi frame khác, kể cả audio, làm đóng kết nối. Cookie của người học không rời Spring: database chỉ giữ ID phiên, và xoá khi buổi nói kết thúc.

**Khác với ADR-002:** ADR ghi vé nằm trong Redis. Backend trên production chưa nối Redis, nên dùng Redis sẽ thêm một dịch vụ và một mật khẩu chỉ để giữ một dòng 30 giây. Postgres cho cùng bảo đảm dùng một lần.

## Giao thức `bandup.speaking.v1`

Frame chữ là JSON. Frame nhị phân là audio: 4 byte số lượt (big-endian), rồi PCM 16 kHz, 16 bit, mono.

| Trình duyệt gửi | Khi nào |
|---|---|
| `join {ticket}` | Frame đầu tiên |
| `ready` | Đã tải xong phòng. Đồng hồ bắt đầu chạy từ đây |
| `played {turn}` | Đã phát xong lời giám khảo |
| `begin {turn}` | Muốn nói sớm, bỏ thời gian chuẩn bị còn lại |
| `done {turn}` | Nói xong |
| `repeat {turn}` | Nghe lại câu hỏi. Khi thi, đồng hồ của câu trả lời vẫn chạy |
| `explain {turn}` | Hỏi lại bằng lời dễ hơn. Chỉ khi luyện |
| `hold {on}` | Dừng đồng hồ của câu trả lời, chỉ khi luyện, tối đa 3 phút mỗi buổi |
| `leave` | Rời phòng |
| `ping` | Giữ kết nối qua Cloudflare, mỗi 20 giây |

| Máy chủ gửi | Nội dung |
|---|---|
| `sync` | Toàn bộ trạng thái, là tin đầu tiên sau mỗi lần vào |
| `part` | Sang phần mới: số phần, thẻ đề, thời gian còn lại |
| `say` | Lời giám khảo: chữ, audio MP3, khẩu hình, mốc từng từ. `take` tăng khi cùng một câu được đọc lại hoặc giải thích |
| `think` | Đang tìm cách nói dễ hơn |
| `held` | Đồng hồ vừa dừng hoặc chạy lại |
| `prepare` | Bắt đầu chuẩn bị, còn bao nhiêu giây |
| `listen` | Tới lượt người học, tối đa bao nhiêu giây |
| `heard` | Chữ vừa nghe được, chỉ có ở chế độ luyện |
| `silence` | Im lặng lâu, sắp sang câu sau. Không có số giây là đã nói lại |
| `over` | Hết lượt nói, tắt mic |
| `end` | Kết thúc và lý do |
| `error` | Mã lỗi ngắn |

Mỗi tin có `seq` tăng dần. `sync` là trạng thái đầy đủ nên nối lại không cần phát lại tin cũ.

| Mã đóng | Nghĩa |
|---|---|
| 1000 | Kết thúc bình thường |
| 4000 | Sai giao thức |
| 4001 | Mở ở tab khác, tab mới thắng |
| 4003 | Vé sai, hết hạn, đã dùng, hoặc sai Origin |
| 4004 | Mất quyền giữa buổi |
| 4009 | Phòng đang bận |
| 4011 | Lỗi hệ thống, lượt đã trả |

## Máy phiên

```mermaid
stateDiagram-v2
    [*] --> WAITING: join
    WAITING --> SAYING: ready
    SAYING --> PREPARING: played, câu cần chuẩn bị
    SAYING --> LISTENING: played
    SAYING --> SAYING: played, lời dẫn
    PREPARING --> LISTENING: hết giờ hoặc begin
    LISTENING --> THINKING: done, hết giờ, im lặng
    THINKING --> SAYING: câu sau
    THINKING --> ENDED: hết đề hoặc hết giờ
    ENDED --> [*]
```

- **Kịch bản do Spring dựng** từ đề đã xuất bản, thành danh sách phẳng các lượt. ai-service không biết cấu trúc đề. Đổi đề hay thêm kỳ thi thì không sửa ai-service.
- **Thi (`EXAM`)**: chỉ đọc kịch bản. Mỗi phần có cửa sổ thời gian. Hết cửa sổ thì giám khảo cảm ơn và sang phần sau, kể cả khi đang nói.
- **Luyện (`PRACTICE`)**: không giới hạn từng phần, chỉ có trần cả buổi. Sau mỗi câu trả lời AI có thể hỏi thêm, tối đa 2 câu mỗi lượt và 8 câu mỗi buổi. AI lỗi thì sang câu tiếp theo của đề, người học không thấy lỗi.
- **Kết thúc lượt nói** bằng nút, bằng giờ, hoặc im lặng: 10 giây chưa nói gì, hoặc 6 giây sau khi đã nói. Trước đó 3 giây có báo, nói tiếp thì huỷ. Không dùng nhận biết hết lời của nhà cung cấp: [số đo của RoleCue](https://github.com/cog-forge/rolecue/blob/main/docs/benchmarks/voice/2026-12-14-japaneast-01/report.md) cho thấy nó cắt lời khi người nói ngừng 1,5 giây.
- **Nói trong lúc giám khảo nói thì không được nghe.** Mic chỉ gửi khi tới lượt, nên tiếng loa không lọt vào bài nói. Người học bấm "Bỏ qua" được khi đã đọc xong câu hỏi.
- **Nghe lại và giải thích nằm trong cùng một câu trả lời.** Phần đã nói được giữ, nhận giọng dừng trong lúc giám khảo nói rồi mở lại, vì gói Azure miễn phí chỉ làm một việc một lúc.

### Thời gian

| Kỳ thi | Phần 1 | Phần 2 | Phần 3 |
|---|---|---|---|
| VSTEP | 3 phút | 4 phút, có 1 phút chuẩn bị | 5 phút, có 1 phút chuẩn bị |
| IELTS | 5 phút | 4 phút, có 1 phút chuẩn bị, nói tối đa 2 phút | 5 phút |

- VSTEP dài [12 phút, 3 phần](https://vstep.vnu.edu.vn/test-format/). ULIS không công bố thời gian từng phần. Cách chia 3, 4, 5 phút và 1 phút chuẩn bị lấy từ [tài liệu của ĐH Duy Tân](https://ktienganh.duytan.edu.vn/goc-hoc-tap/an-introduction-to-english-language-proficien-56enc).
- IELTS dài 11–14 phút, theo [British Council](https://takeielts.britishcouncil.org/what-is-ielts/how-it-works/test-format/speaking).
- Đồng hồ nằm ở ai-service. Trình duyệt chỉ nhận số giây còn lại. Trần cả buổi là 15 phút tính từ `ready`, dùng thử là 4 phút.

### Rớt mạng và đóng phòng

| Chuyện gì | Kết quả | Lượt |
|---|---|---|
| Rớt mạng, vào lại trong 60 giây | Tiếp tục đúng chỗ, đồng hồ vẫn chạy. Lời giám khảo được đọc lại, phần đã nói được giữ | Không trừ thêm |
| Không vào lại | Kết thúc, vẫn chấm nếu đã nói ít nhất một câu | Trừ nếu đã nói |
| Rời phòng, hết giờ, hết đề | Kết thúc, chấm | Trừ nếu đã nói |
| Chưa nói câu nào | Không chấm | Trả |
| Lỗi hệ thống, ai-service khởi động lại, không xác minh được phiên | Không chấm, giữ những gì đã nói | Trả |
| Tạo buổi nói rồi không vào trong 30 phút | Tự đóng | Trả |

Một job mỗi phút dọn buổi nói quá giờ, phòng khi ai-service chết mà không kịp báo.

## Nghe, đọc và chi phí

- **Nghe:** gửi audio lên Azure ngay trong lúc nói, vì SDK giới hạn tốc độ gửi (BAND-39). Nếu đường này đứt, gửi lại cả câu một lần khi nói xong.
- **Đọc:** Azure qua SDK để có khẩu hình và mốc từng từ. SDK lỗi thì đọc qua REST, khi đó miệng chạy theo âm lượng. Lời có sẵn trong kịch bản được đọc trước lúc rảnh, nên giám khảo trả lời gần như ngay.
- **Hỏi thêm:** Foundry, lỗi thì Cloudflare. Không dùng Groq vì trang riêng tư chưa nhắc tới.
- Mọi lời gọi đi qua sổ `ai_cost`, mỗi lượt một operation với ID suy ra từ buổi nói và số lượt.

| Mỗi buổi 15 phút | Trần | Gói miễn phí | Gói S0 |
|---|---|---|---|
| Nhận giọng và chấm phát âm | 15 phút | 0 | 0,25 USD |
| Đọc giọng | 6.000 ký tự | 0 | 0,09 USD |
| Hỏi thêm | 8 lần | 0,02 USD | 0,02 USD |
| Lọc và chấm | 6 lần gọi | 0,05 USD | 0,05 USD |
| **Tổng ước tính** | | **0,07 USD** | **0,41 USD** |

Gói miễn phí có 5 giờ nhận giọng mỗi tháng, dùng chung với luyện nói theo và soạn bài nghe. Chỉ tiếng người học được gửi đi, khoảng 8–9 phút một buổi, nên đủ chừng 30 buổi. Hết thì phòng báo bận.

## Chấm điểm

Chấm tự chạy khi buổi nói kết thúc, bằng một job, và không tốn thêm lượt. Mọi điểm ghi là ước tính.

| VSTEP (thang 10, bước 0,5) | IELTS (band 9, bước 1) |
|---|---|
| Ngữ pháp | Fluency and coherence |
| Từ vựng | Lexical resource |
| Phát âm | Grammatical range and accuracy |
| Độ trôi chảy | Pronunciation |
| Nội dung và tổ chức ý | |

- Các tiêu chí tính bằng nhau, làm tròn một lần tới 0,5. IELTS [chia đều 25%](https://takeielts.britishcouncil.org/what-is-ielts/how-it-works/test-format/speaking). ULIS nêu 5 tiêu chí nhưng không công bố trọng số.
- **Phát âm do máy đo, không do AI ngôn ngữ đoán.** Điểm chính xác của Azure, tính theo từng từ, đổi sang thang của kỳ thi bằng một bảng cố định trong Spring. Bảng này do BandUp đặt, chưa so với giám khảo thật.
- **Độ trôi chảy** do AI chấm, có kèm số đo: từ mỗi phút, số lần ngừng quá 1 giây, số tiếng ậm ừ.
- Lời người nói chỉ đi qua `Untrusted`, và lọc một lần bằng `screening.screen` trước khi chấm (ADR-005).
- Buổi luyện chỉ một hoặc hai phần: vẫn chấm, ghi rõ là điểm của phần đã nói.
- Bậc VSTEP không xét từ riêng kỹ năng Nói (đã chốt ở BAND-22).

Mô tả từng mức điểm do BandUp tự viết, nằm ở [bản tiêu chí](2026-12-26-band-76-speaking-rubric.md).

## Avatar giám khảo

1. Người học mở Avaturn trong khung nhúng, tạo avatar kiểu T2 (kiểu có mặt cử động được) và bấm xuất.
2. Trình duyệt kiểm file, tải lên kho tạm bằng form đã ký, rồi gọi `POST /speaking/examiners`.
3. Một job gọi avatar-service. Blender gắn xương và khẩu hình theo chuẩn VRM 1.0, rồi nén ảnh. Bộ chuyển đổi lấy từ RoleCue.
4. Xong thì avatar dùng được. Lỗi thì báo lý do và xoá file.
5. Một job khác chụp ảnh chân dung nền trong suốt để chọn giám khảo không phải tải 3D. Lỗi thì thử lại, tối đa ba lần, và hiện hình thay thế.

- Mỗi người tối đa 5 avatar, 10 lần chuyển đổi mỗi ngày. Mỗi lúc chỉ chuyển một file, quá 3 phút thì dừng.
- Người có quyền `content:publish` đặt được avatar của mình thành giám khảo chung. Ba giám khảo của owner vào hệ thống bằng đường này, nên không cần thao tác tay trên MinIO.
- Chưa có giám khảo chung nào thì phòng dùng giao diện tĩnh.
- File của người khác trả 404. Chỉ chủ và người đang dùng giám khảo chung nhận được link đã ký.

> [!NOTE]
> Tài liệu của Avaturn ghi nhúng vào app miễn phí và không giới hạn số avatar. Gói miễn phí hiện trang đăng nhập của Avaturn. Tôi chưa tìm thấy câu nào nói về dùng thương mại, owner cần hỏi lại trước khi mở bán.

## Phòng 3D

- **Phòng** dựng bằng Python và Blender, không cần mở Blender bằng tay. Ánh sáng gián tiếp nướng sẵn vào lightmap bằng Cycles, nên đẹp hơn RoleCue mà nhẹ hơn. Vật liệu lấy từ Poly Haven (CC0). Có khuôn để thêm phòng mới.
- **Nhân vật** ngồi sau bàn. Chuyển động viết bằng code và chạy bằng IK, nên tay chạm đúng mặt bàn với mọi vóc người: thở, đổi tư thế, gật, mở tay khi nói, ghi chép, chống cằm khi nghĩ, vẫy chào. Mắt chớp và nhìn người học.
- **Miệng** theo khẩu hình của Azure. Không có thì theo âm thanh.
- Không có cảnh mở cửa đi vào như RoleCue, vì đoạn đó dùng Mixamo.
- `three` chỉ tải ở trang phòng nói. Không có WebGL, máy quá yếu hoặc tải 3D lỗi thì dùng giao diện tĩnh, buổi nói không đổi.
- Bật giảm chuyển động thì tắt cử chỉ và chuyển máy quay, giữ miệng và chớp mắt.

- Có ba phòng: phòng thi, thư viện buổi tối, quán cà phê.

## Màn hình

Owner xem bản đầu và yêu cầu làm lại (26/12/2026): ít chữ, mỗi màn hình một việc, chuẩn bị theo từng bước như RoleCue. Lời giải thích nằm sau dấu `?`, rê chuột hoặc bấm để đọc.

| Màn hình | Người học thấy gì |
|---|---|
| `/speaking` | Nút bắt đầu và các buổi trước |
| `/speaking/new` | Bốn bước: chủ đề, giám khảo, giọng, phòng và micro. Bước nằm trong địa chỉ nên nút Back của trình duyệt lùi đúng một bước. Giám khảo, giọng, phòng và micro được nhớ cho lần sau |
| `/speaking/examiners` | Ảnh chân dung, nghe thử giọng, đổi tên và giọng, tạo mới |
| `/speaking/{id}/room` | Phòng nói. Thanh điều khiển có tắt micro, camera, lời thoại, cài đặt, nghe lại, giải thích, bỏ qua |
| `/speaking/{id}` | Điểm và lý do, rồi ba tab: cần sửa, nghe lại, cụm từ nên học |

**Cho xem gì của đề?** Chỉ chủ đề và điểm cao nhất đã đạt. Không hiện câu hỏi: người thi thật không biết trước, và câu hỏi hiện từng câu trong phòng.

**Chức năng lấy từ phòng phỏng vấn RoleCue:** nghe lại câu hỏi, xin giải thích, tạm dừng, bỏ qua lời giám khảo, xem lời thoại, camera của mình, chọn micro, góc nhìn gần hoặc xa, phím tắt.

| Chức năng | Luyện | Thi thử |
|---|---|---|
| Nghe lại câu hỏi | Có, đồng hồ dừng | Có, đồng hồ vẫn chạy |
| Giải thích, tạm dừng, lời thoại | Có | Không |
| Tắt micro, camera, bỏ qua, góc nhìn | Có | Có |

Không làm ô gõ câu trả lời như RoleCue, vì bài Nói chấm cả phát âm. Hình camera chỉ hiện trên máy người học, không gửi đi và không lưu.

**Kết quả:** cụm từ nên học lưu được từng cụm hoặc tất cả vào bộ thẻ có sẵn hoặc bộ mới. "Tải PDF" mở hộp thoại in của trình duyệt với bản in riêng, nên chữ trong file chọn và tìm được.

## API

| Route `/api/v1/speaking` | Nội dung |
|---|---|
| `POST /sessions` | Tạo buổi nói, giữ lượt |
| `GET /sessions`, `GET /sessions/{id}` | Lịch sử, kết quả một buổi |
| `POST /sessions/{id}/ticket` | Lấy vé vào phòng |
| `DELETE /sessions/{id}/recordings` | Xoá bản ghi của một buổi |
| `GET /voices` | Mọi giọng tiếng Anh của Azure. Danh sách lấy lại mỗi ngày |
| `GET /voices/{voice}/sample` | Link nghe câu mẫu của một giọng |
| `GET /examiners` | Giám khảo chung và avatar của mình |
| `POST /examiners/uploads`, `POST /examiners` | Tải file lên, bắt đầu chuyển đổi |
| `PATCH /examiners/{id}`, `DELETE /examiners/{id}` | Đổi tên và giọng, xoá |
| `PUT /examiners/{id}/shared` | Đặt làm giám khảo chung, cần `content:publish` |

| Route nội bộ `/internal/v1/speaking` | ai-service gọi khi |
|---|---|
| `POST /tickets/exchange` | Có người vào phòng |
| `POST /sessions/{id}/check` | Mỗi 60 giây |
| `POST /sessions/{id}/answers` | Xong một câu trả lời |
| `POST /sessions/{id}/end` | Phòng đóng |

Route nội bộ dùng `AI_SERVICE_KEY`, chung khoá với chiều ngược lại. Proxy vẫn trả 404 cho `/internal/*`.

| Mã lỗi | HTTP | Khi nào |
|---|---|---|
| `SPEAKING_UNAVAILABLE` | 503 | AI đang tắt |
| `NO_SPEAKING_PART` | 409 | Đề không có phần Nói đã chọn |
| `SESSION_OVER` | 409 | Xin vé cho buổi đã kết thúc |
| `EXAMINER_NOT_READY` | 409 | Chọn avatar chưa chuyển đổi xong |
| `EXAMINER_LIMIT` | 409 | Đã đủ 5 avatar |
| Các mã của billing | như BAND-23 | Hết lượt, chưa nhận lượt miễn phí |

## Dữ liệu

| File | Nội dung |
|---|---|
| `practice/V7` | `speaking_session` thêm đề, phần, giám khảo, tính năng billing, lý do kết thúc. Bảng `speaking_answer`: mỗi câu trả lời một dòng, gồm câu hỏi, bản chép lời, số đo, key audio, hạn xoá |
| `practice/V8` | `ai_grading` cho Nói: mỗi buổi một lần chấm chưa lỗi |
| `practice/V9` | Bảng `examiner`: avatar và trạng thái chuyển đổi |
| `practice/V10` | Phòng của buổi nói, ảnh chân dung của giám khảo, bảng `voice_sample` |

ai-service và billing không cần migration mới. Khẩu hình và nghe trực tiếp cùng giá với đọc và nghe đã có trong sổ. Trong billing, mã tính năng và hạn mức đã có, chỉ đổi thời lượng từ 12 lên 15 phút trong mã và chữ.

**Riêng tư:** audio, lời nói và vé không vào log. Trang `/privacy` nói tới bản ghi, avatar và Avaturn trong cùng PR. Màn thử mic nhắc việc lưu bản ghi trước khi thu. Job mỗi ngày xoá bản ghi quá 30 ngày.

## Triển khai

Owner làm một lần, các bước ghi trong [deploy/README.md](../../../deploy/README.md):

1. Tạo role `bandup_ai` và đổi `AI_DATABASE_URL`.
2. Thêm route `/ws/speaking` vào nginx, bật upgrade.
3. Sau lần phát hành đầu, thêm service `bandup-avatar` với digest vừa có.

Chưa làm bước 2 thì phòng nói báo không kết nối được và trả lượt. Chưa làm bước 3 thì không tạo được avatar mới, phần còn lại vẫn chạy.

## Kiểm thử

- **ai-service**, provider giả: vé dùng lại, hết hạn, sai Origin, audio trước khi vào, hai tab, rớt mạng rồi vào lại, im lặng, nói quá giờ, provider lỗi từng khâu, mất quyền giữa buổi, phòng bận.
- **Backend**, Postgres thật: hai lần đổi vé cùng lúc, buổi của người khác trả 404, giữ và trả lượt trong từng cách kết thúc, chấm lặp, xoá bản ghi.
- **Avatar:** chuyển đổi một file GLB tổng hợp, từ chối file sai xương, file hỏng, file quá lớn.
- **Trình duyệt thật** với mic giả của Chrome: trọn một buổi VSTEP và một buổi IELTS, chỉ dùng bàn phím, và khi không có WebGL.
- **Đo và ghi vào PR:** RAM của ai-service với một và vài phòng, RAM của Blender, dung lượng tải trang, số tam giác.

**Owner tự thử:** mic thật, độ trễ và chất lượng với AI thật, độ mượt trên máy và điện thoại thật.

## Kết quả (26/12/2026)

![Chọn chủ đề, chọn giọng, chọn phòng, trong phòng, kết quả, và phòng thư viện](2026-12-26-band-76-screens.jpg)

![Trên điện thoại](2026-12-26-band-76-phone.jpg)

Ảnh dùng AI giả. Ảnh cuối là phòng dựng bằng Blender, chưa có giám khảo: avatar là khuôn mặt thật nên không đưa vào repo công khai. Ngoại lệ duy nhất là ảnh trang Phòng nói (`frontend/public/speaking/examiner.webp`), owner đồng ý ngày 27/12/2026.

| Đo | Kết quả |
|---|---|
| RAM ai-service, SDK Azure thật nối máy chủ giả | 114 MiB lúc rảnh, 131 với 1 phòng, 149 với 3, 179 với 6 |
| RAM avatar-service | 40 MiB lúc rảnh, 510 MiB trong khoảng 6 giây để đổi một avatar, 725 MiB trong khoảng 13 giây để chụp chân dung |
| Trang phòng nói, lần tải đầu | JavaScript 663 kB, phòng 3,0 MB, avatar 10,2 MB. Không có avatar thì không tải mã 3D |
| Trang khác | Không trang nào tải mã 3D của phòng nói, `test:smoke` kiểm việc này |
| Phòng thi, thư viện, quán cà phê | 35.700, 58.900, 39.600 tam giác. 4,0, 6,0, 4,8 MB. Tính ánh sáng mất 8 đến 17 phút mỗi phòng trên 4 nhân CPU |
| Tính chuyển động và khẩu hình | 0,06 ms mỗi khung hình |
| Số khung hình mỗi giây | **Chưa đo được**: máy dựng không có card đồ hoạ |

**Đổi so với bản duyệt**, sau khi thử trong trình duyệt:

- Micro không mở được thì buổi nói chưa bắt đầu, thay vì bắt đầu rồi mới báo.
- Rời phòng trước khi bắt đầu thì phiên đóng ngay và trả lượt, không phải chờ một phút.
- Tải lại trang trong lúc kết quả đang được lưu không còn làm hỏng buổi nói.
- Độ dài câu trả lời là độ dài bản ghi, không tính lúc tạm dừng.
- Nhận xét của AI không còn lẫn tên trường kỹ thuật, và tối đa 6 lỗi mỗi buổi để người học tập trung.
