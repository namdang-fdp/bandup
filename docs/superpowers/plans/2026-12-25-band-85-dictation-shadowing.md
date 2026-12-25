# BAND-85 — Kế hoạch triển khai nghe chép và nói theo

**Owner đã duyệt spec và cho mở đợt 1 · 25/12/2026.** Spec: [2026-12-25-band-85-dictation-shadowing-design.md](../specs/2026-12-25-band-85-dictation-shadowing-design.md).

**Cả hai đợt đã gộp ngày 25/12/2026.** Epic không có đợt 3. Còn lại các mục chưa đánh dấu ở [Lượt gộp](#lượt-gộp).

| Việc | Task | Nhánh | Được sửa |
|---|---|---|---|
| 1 · ai-service | BAND-86 | `feature/band-86-ai-listening` | `ai-service/**`, `compose.yml` |
| 2 · content | BAND-87 | `feature/band-87-lesson-library` | `modules/content/lesson/**` và test của nó |
| 3 · practice | BAND-88 | `feature/band-88-listening-practice` | `modules/practice/listening/**`, `modules/practice/policy/**` và test của chúng |
| 4 · nghe chép | BAND-89 | `feature/band-89-dictation-player` | `frontend/**` trừ `schema.d.ts` |
| 5 · nói theo | BAND-90 | `feature/band-90-shadowing-screen` | Xem [Việc 5](#việc-5) |
| 6 · kho bài | BAND-91 | `feature/band-91-lesson-screens` | Xem [Việc 6](#việc-6) |

## Luật chung cho mọi worktree

Mục này thay quy định "một task một PR" của `AGENTS.md`, vì owner muốn gom cả epic vào một PR.

- **Commit trên nhánh của mình rồi dừng.** Không push, không mở PR, không merge, không sửa Kaneo. Session ở worktree BAND-77 điều phối: đổi trạng thái task, review, gộp, mở PR.
- Commit nhỏ, tiếng Anh, có mã task của mình. Tài liệu trong `docs/` viết tiếng Việt.
- **Hợp đồng đã khoá:** đường dẫn, DTO, mã lỗi, `backend/openapi.json`, `schema.d.ts`, `bruno/`, migration V4 của content và V5 của practice, `listening.py` và `ai-service/tests/contract/`. Thấy sai hoặc thiếu thì dừng và báo owner, kèm đề xuất. Không tự sửa, vì worktree khác đang dựa vào nó.
- Ngoài cột "Được sửa", chỉ chạm file khác khi phần việc bên dưới có ghi.
- Phần dọn bảng mới trong hai lớp test dùng chung đã có sẵn.
- Theo [backend/AGENTS.md](../../../backend/AGENTS.md), [README frontend](../../../frontend/README.md), [README ai-service](../../../ai-service/README.md). JPA, không SQL thô trong code.
- **Việc nặng xếp hàng.** Máy có 14 GB RAM. Chạy `mvnw verify`, cả bộ `pytest`, `next build`, `docker compose build` qua `flock ~/.cache/bandup-heavy.lock <lệnh>`. Test lẻ thì chạy tự do.
- `.env` đã có sẵn cổng riêng (`30000 + 100 × số task`). `AI_PROVIDER=fake`. **Chỉ việc 1 được dùng khoá Azure thật**, vì gói F0 chỉ nhận một lượt cùng lúc. Đợt 2 không việc nào được dùng.
- Không dùng `git stash` trần. Trước khi báo xong: tắt container và server đã mở, xoá file nháp lớn.
- Báo cáo cuối gồm: commit, lệnh đã chạy và kết quả, điều chưa kiểm, điều cần owner quyết.

## Các chỗ hai bên phải hiểu giống nhau

| Chỗ nối | Quy ước |
|---|---|
| Từ là gì | `TextPolicy.words` của practice. Gạch nối tách từ. Mọi danh sách theo từ, ở API và ở ai-service, có đúng một phần tử cho mỗi từ, cùng thứ tự |
| Câu là gì | `SentencePolicy` của practice. ai-service nhận sẵn câu, không tự cắt |
| Từ cho sẵn | Server chọn, cố định theo đoạn và câu. `open` trả `givenOnEasy`, `givenOnMedium`. Lúc chấm server tính lại, không tin trình duyệt |
| Từ bấm mở | Trình duyệt gửi vị trí trong `revealed`. Server tính là sai |
| Không có mốc câu | `timed = false`, `startMs` và `endMs` trống. Vẫn nghe chép được bằng trình phát cả file. Đoạn có nhiều file luôn rơi vào trường hợp này |
| Lời câu chưa làm | `GET /listening/clips/{id}` chỉ trả `text` cho câu đã có kết quả. Muốn luyện thì gọi `open`, kể cả câu đã mở lần trước |
| Không nghe thấy gì | `heard = false`, HTTP 200, không lưu, không tính lượt thử |
| AI tắt | `speechScoring = false` trong chi tiết đoạn nghe. Gọi chấm thì nhận 503 `SPEECH_OFF`. Bận hoặc quá giờ là 503 `SPEECH_BUSY` |
| Link media cho ai-service | `ContentApi.clipMediaForAi`, host nội bộ, sống 10 phút. Link đổi ở mỗi lần thử lại nên không nằm trong fingerprint |
| Khuôn JSON với ai-service | `ai-service/tests/contract/*.json`. Test của **cả hai phía** đọc cùng file |

Thời gian chờ. SDK của Azure gửi audio chậm: 60 giây audio mất khoảng 30 tới 40 giây, nên đoạn 10 phút cần tới 400 giây.

| Lời gọi | ai-service bỏ cuộc | Backend chờ |
|---|---|---|
| `clip-preparations`, `transcript-drafts` | 540 giây, riêng bước chép lời tối đa 450 giây | 560 giây, trong job |
| `speech-assessments` | 10 giây, gồm tối đa 4 giây xếp hàng | 12 giây, trong request |

---

## Việc 1

**BAND-86 · ai-service: mốc từng câu, nháp lời, chấm câu nói.** Khuôn vào ra ở `ai-service/src/bandup_ai/listening.py`.

**Làm gì**
- **Tải media.** Chỉ nhận link có origin đúng bằng biến mới `AI_MEDIA_ORIGIN` (compose: `http://minio:9000`), không theo redirect, tối đa 100 MB, có giới hạn thời gian. Giải mã sang PCM 16 kHz, 16-bit, mono. Tối đa 10 phút. Dài hơn hoặc file hỏng thì từ chối hẳn bằng 422, trước khi gọi Azure, để backend không thử lại và tốn thêm phút miễn phí. Gói `av` (PyAV) cài được trên Python 3.14 và mang sẵn FFmpeg, thêm khoảng 100 MB vào image.
- **`POST /clip-preparations`.** Chép lời bằng Azure, khớp với `words` đã cho, trả mốc từng câu:
  - Từ đầu hoặc cuối câu không khớp thì lấy mốc từ từ nghe được liền trước hoặc liền sau.
  - Hai câu không được chồng nhau, `endMs > startMs`.
  - Dưới 80% số từ khớp thì `timed = false` và mọi mốc trống.
  - Dịch sang tiếng Việt bằng route `SMALL`, nhiều câu mỗi lượt. Dịch chỉ dùng thời gian còn lại. Dịch hỏng hay hết giờ thì trả `null`, không làm hỏng mốc câu.
  - Phiên âm tra từ CMUdict, đổi sang IPA. Đưa file dữ liệu và giấy phép BSD của nó vào repo. Kiểm giấy phép trước khi dùng gói Python bọc sẵn.
- **`POST /transcript-drafts`.** Chép lời, mỗi câu một dòng.
- **`POST /speech-assessments`.** Gọi REST của Azure với lời mẫu, độ chi tiết tới từng âm, IPA, 3 âm gần nhất, ngữ điệu:
  - Kiểm WAV thật: đúng định dạng, tối đa 20 giây. Header sai thì trả 400 ngay, vì Azure có thể treo 40 giây.
  - `heard` của một âm có giá trị khi Azure ghi lỗi từ, hoặc khi âm cần đọc dưới 20 điểm mà âm khác trên 80. Hai ngưỡng là hằng số có tên.
  - Mọi từ đều thiếu thì `heard = false`.
  - Từ của Azure phải khớp lại vị trí trong `words`.
- **Một lượt cùng lúc.** Mọi lời gọi Azure Speech đi qua một khoá chung. Chấm câu chờ tối đa 4 giây rồi trả 503.
- **Sổ chi phí.** Migration `004` thêm dòng giá cho lượt chấm phát âm (F0 giá 0) và provider giả. Ghi chú giá S0: 1 USD mỗi giờ cộng 0,3 cho ngữ điệu.
- Provider giả trả kết quả hợp lệ cho cả ba route, để backend và frontend chạy được khi không có khoá. Mốc câu giả rải đều theo số từ.
- Lời và bản chép là nội dung không tin được: đi qua `Untrusted`, thêm mẫu vào `SAMPLES`. Không log lời, link hay âm thanh. Âm thanh không nằm trong kết quả lưu lại.
- Cập nhật README và biến môi trường trong `compose.yml`.

**Nghiệm thu**
- `ruff`, `mypy`, cả bộ `pytest`, `sh tests/smoke.sh`.
- Test: origin lạ, redirect, file quá lớn, file hỏng, thiếu từ ở mép câu, dưới 80%, hai lượt chấm cùng lúc, im lặng, gọi lại với link mới nhận lại kết quả cũ.
- Một lần chạy Azure thật trên 3 đoạn: hai file trong `~/Downloads/band-52-audio` (lời ở `docs/samples/band-52`) và một video "English in a Minute" của VOA. Ghi tỉ lệ khớp, câu thiếu mốc, thời gian. Dùng tối đa 10 phút audio, vì cả tháng chỉ có 5 giờ miễn phí.

**Chưa ai đo:** giọng người Việt thật. Ghi rõ trong báo cáo, đừng suy ra từ giọng máy.

---

## Việc 2

**BAND-87 · content: kho bài ngắn và API quản lý.** Controller, DTO, mã lỗi đã có. Hai lớp `LessonServiceImpl` và `LessonClipServiceImpl` đang trống.

**Làm gì**
- Entity `Lesson` theo `V4__lesson.sql`, repository, mapper, hai service.
- **Upload.** Ba `UploadPolicy`: video `video/mp4` 100 MB, audio `audio/mpeg` hoặc `audio/mp4` 50 MB, ảnh 5 MB. `promote` chạy ngoài transaction. Lưu DB hỏng thì xoá bản đã copy, như `TestDraftServiceImpl`. `mediaKind` phải khớp loại file thật.
- **Trạng thái.**
  - Sửa được khi `DRAFT` hoặc `ARCHIVED`. Đang đăng thì `LESSON_PUBLISHED`.
  - Đang viết nháp thì mọi thao tác ghi trả `LESSON_DRAFTING`.
  - Đăng cần có lời, nếu không thì `LESSON_INCOMPLETE`. Người tạo tự đăng được, khác với đề thi.
  - Hai người bấm cùng lúc: khoá dòng khi đổi trạng thái.
- **Viết nháp lời.** Job gọi `/internal/v1/transcript-drafts`, theo mẫu `WritingGradingJob`: không giữ transaction khi gọi, chạy lại không ghi đè lời người đã sửa, hỏng thì `FAILED`. Phải có đường thoát khi job chết hẳn, để bài không kẹt mãi ở `DRAFTING`. AI chưa cấu hình thì `DRAFTING_UNAVAILABLE`.
- **`LessonClipService`.** Chỉ trả bài đang đăng. `id` của đoạn nghe là `id` của bài. `version` là `updatedAt`.

**Nghiệm thu**
- `sh mvnw verify` xanh.
- Test: chưa đăng nhập, người học, người duyệt, admin trên từng route. File của người khác. Sai loại, quá cỡ. Từng bước chuyển trạng thái. Job hỏng rồi chạy lại. Bài gỡ xuống biến khỏi `ContentApi` ngay.
- Test đọc `../ai-service/tests/contract/transcript-drafts.json`.

---

## Việc 3

**BAND-88 · practice: từng câu, tiến độ và API luyện.** Controller, DTO, mã lỗi đã có. `ListeningServiceImpl` đang trống.

**Làm gì**
- Entity theo `V5__listening.sql`, repository, mapper, service.
- **Đối chiếu mỗi 5 phút** bằng job lặp, khoảng cách nằm trong cấu hình `bandup.listening.reconcile-interval` để test tự gọi (`CatalogApiTestBase` đã đặt sẵn `P1D`):
  - So `ContentApi.listeningSources()` với `clip.source_version`, chỉ đọc lại nguồn mới hoặc đã đổi. Nguồn không còn mở thì `open = false`, giữ kết quả cũ.
  - Lưu câu ngay với mốc trống, để chép được khi chưa có AI.
  - Lời đổi thì thay câu, xoá kết quả của đoạn đó và cấp `preparation_id` mới. Lời không đổi thì không đụng.
  - Đoạn `WAITING` thì xếp job chuẩn bị, chỉ khi AI đã cấu hình. Chạy lại không sinh trùng dòng hay trùng job.
- **Job chuẩn bị** gọi `/internal/v1/clip-preparations`, ghi mốc, bản dịch, phiên âm. Không có link cho AI, bị từ chối hoặc `timed = false` thì `timing = NONE`. Lỗi tạm thì để JobRunr thử lại. Kết quả về sau khi lời đã đổi thì bỏ.
- **`SentencePolicy`** bỏ thêm dòng "Question N.", "Questions 1 to 5." và dạng tương tự. Đã có test cũ ở `DictationPolicyTest`, chuyển phần của `SentencePolicy` sang test riêng.
- **Từ cho sẵn** là một policy thuần: cố định theo đoạn và câu, Dễ khoảng nửa, Vừa khoảng một phần tư, luôn còn ít nhất một từ phải gõ.
- **Nghe chép.** So từng ô bằng `TextPolicy.normalize`. Số ô khác số từ thì 400. Điểm cao nhất không bao giờ giảm. Hai lần lưu cùng lúc không lỗi, như `DictationServiceImpl`.
- **Nói theo.**
  - Kiểm đoạn, câu và lượt trước. Đọc bản ghi có chặn cỡ, không tin `Content-Length`. Kiểm header WAV.
  - `RateLimit("practice-shadowing", 20, 150)`. ai-service bận thì trả lại lượt.
  - Gọi ai-service ngoài transaction, `requestId` mới mỗi lần, không thử lại. Không ghi bản ghi vào DB hay log.
  - `soundToFix`: chọn một âm có `heard`, ưu tiên các âm người Việt hay sai (âm cuối, /θ/, /ð/, /ʃ/, /iː/ và /ɪ/), rồi tới điểm thấp nhất. Là policy thuần, có test.
- Danh sách kho không gọi content cho từng dòng, chỉ một lần `clipPosters` mỗi trang.

**Không làm:** xoá `/dictations` và bảng `dictation_sentence`. Việc đó sửa hợp đồng nên làm ở lượt gộp.

**Nghiệm thu**
- `sh mvnw verify` xanh.
- Test: chạy đối chiếu hai lần, đổi lời, gỡ rồi đăng lại, người khác không thấy kết quả của mình, câu ngoài phạm vi, bản ghi quá dài, im lặng, AI tắt, AI bận, hết lượt.
- Test đọc `../ai-service/tests/contract/clip-preparations.json` và `speech-assessments.json`.

---

## Việc 4

**BAND-89 · frontend: bộ phát từng câu và màn nghe chép mới.** Hình mẫu và hành vi ở mục "Màn hình" của spec. Bám `design/` và component sẵn có.

**Làm gì**
- **Bộ phát từng câu**, để việc 5 dùng lại nguyên vẹn. Đặt ở `src/components/exam/` cạnh `audio-player.tsx`, gồm hook `useSentencePlayer` và phần hiển thị:
  - Video hoặc audio. Phát đúng một câu rồi dừng, nghe lại, 3 tốc độ, nhảy tới câu. Dừng đúng cả khi tốc độ khác 1.
  - Chừa một chút trước và sau câu để không lẹm chữ, nhưng không lấn sang câu bên cạnh.
  - Link hết hạn sau 1 giờ thì xin link mới và phát tiếp đúng chỗ, dùng `use-renewed-media.ts`.
  - Che phụ đề in sẵn khi `burnedInCaptions` và câu chưa xong.
  - `timed = false` thì dùng trình phát cả file của BAND-77.
- **Màn nghe chép** ở route mới `/listening/[clipId]`:
  - Gõ liền một mạch, phím cách sang từ kế, xoá lùi về từ trước. Từ đúng xanh, từ sai đỏ ngay khi gõ xong. Có dấu hiệu khác ngoài màu.
  - Dán cả câu vẫn chia đúng ô. Bộ gõ tiếng Việt đang bật không làm mất chữ.
  - Dễ, Vừa, Khó. Nhớ lựa chọn lần trước.
  - Xong câu thì hiện lời, bản dịch, phiên âm, rồi sang câu kế. Mở lại bài thì vào câu chưa làm đầu tiên.
  - Phím tắt không dùng Tab, không cướp phím của ô đang gõ.
  - Mất mạng lúc lưu thì giữ chữ đã gõ và cho thử lại.
- Trang danh sách của BAND-77 giữ nguyên, chỉ đổi link sang route mới. `clipId` của hai API trùng nhau. Xoá màn chép cũ và phần gọi API chỉ nó dùng.
- Không hiện nút "Nói theo". Việc 5 thêm khi nó chạy được.
- So chữ ở trình duyệt chỉ để tô màu. Điểm lấy từ server. Quy tắc bỏ dấu câu, hoa thường phải giống `TextPolicy.normalize`: viết test với cùng các ví dụ.
- Mọi câu chữ có ở `vi.json` và `en.json`.

**Nghiệm thu**
- `bun run lint`, `check-types`, `test`, `build`, `test:smoke`.
- Dùng được chỉ với bàn phím, ở 360 px, vi và en, bật giảm chuyển động. Có ảnh chụp.
- Backend của việc 3 chưa có lúc bắt đầu: làm với dữ liệu giả trong test. Khi việc 3 xong, gộp nhánh `feature/band-88-listening-practice` vào **một nhánh nháp** để thử trên trình duyệt. Không gộp nhánh đó vào nhánh của mình.
- `test` có thể đỏ oan khi máy đang chạy `mvnw verify`. Thấy đỏ thì chạy lại một mình trước khi kết luận, và ghi lại tên test.

---

## Việc 5

**BAND-90 · frontend: màn nói theo.** Hình mẫu và hành vi ở mục "Màn hình" của [spec](../specs/2026-12-25-band-85-dictation-shadowing-design.md). API chấm câu đã chạy được với provider giả.

**Được sửa:** `components/exam/`, `features/practice/components/dictation.tsx`, trang `listening/[clipId]`, `hooks/use-listening.ts`, `api/listening.ts`, file mới của màn này, test của chúng. Dữ liệu mẫu cho test đặt ở file mới, vì `tests/unit/features/practice/fixtures.ts` thuộc việc 6. Chữ mới trong `messages/*.json` nằm ở nhóm riêng `practice.shadowing`. **Không đụng** backend, ai-service, trang danh sách, thanh bên: việc 6 đang sửa.

**Làm gì**
- **Đổi giữa Nghe chép và Nói theo** ngay trên đầu trang `/listening/[clipId]`, giữ nguyên câu đang luyện. Chế độ nằm trên URL để tải lại không mất. Chữ đang gõ dở không mất khi đổi qua lại.
- **Dùng lại** `useSentencePlayer`, `SentenceControls`, `MediaScreen`, danh sách câu bên phải. Không viết bộ phát thứ hai. `timed = false` thì nghe bằng trình phát cả file, vẫn thu và chấm được.
- **Thu âm.** Gửi WAV 16 kHz, 16-bit, mono, tối đa 20 giây và 645.000 byte. Tự dừng khi im lặng. Trình duyệt thu ở tần số khác thì tự đổi về 16 kHz. Tắt micro ngay khi thu xong, khi đổi câu và khi rời trang. Đang thu thì không phát mẫu, đang phát mẫu thì không thu.
- **Kết quả.** Điểm luôn ghi "ước tính". Từng từ có màu và dấu hiệu khác ngoài màu. Chỉ nhấn **một** âm cần sửa, lấy từ `soundToFix`, kèm cách đặt miệng viết sẵn (âm cuối, /θ/, /ð/, /ʃ/, /iː/ và /ɪ/, và một câu chung cho âm còn lại).
- **So giọng.** Hai dải sóng mẫu và mình, nghe riêng từng từ của mình theo `startMs`, `endMs`. Giải mã cả file mẫu để vẽ sóng có thể nặng trên điện thoại: đo trước, nặng thì chỉ vẽ sóng của mình và ghi vào báo cáo.
- **Đường lùi.** Từ chối micro, không có micro, `speechScoring = false`, `SPEECH_OFF`, hết lượt (429 `RATE_LIMITED`): vẫn nghe mẫu, thu và nghe lại được, chỉ không có điểm, và nói rõ vì sao. Bản ghi khi đó không rời máy.
- **`SPEECH_BUSY` là chuyện thường**, vì gói miễn phí chỉ nhận một lượt cùng lúc. Giữ bản ghi và cho bấm chấm lại, không bắt nói lại.
- `heard = false` thì báo "chưa nghe thấy bạn nói", không hiện 0 điểm.

**Điều việc 1 đã thấy với Azure thật**
- Nói nhầm hẳn sang từ khác có thể về thành một từ `OMITTED` cộng một từ `INSERTED` (`index` trống), không có âm sai nào. Đừng hiện như hai lỗi rời rạc.
- Ký hiệu của Azure khác phiên âm trong từ điển: `ɹ` và `r`, `ɛ` và `e`, `i` và `iː`. Đổi về một kiểu trước khi hiện cạnh nhau.
- Chấm mất 0,4 tới 4,3 giây. Câu gần 20 giây có thể quá giờ, khi đó backend trả `SPEECH_BUSY`.

**Nghiệm thu**
- `bun run lint`, `check-types`, `test`, `build`, `test:smoke`.
- Thử trên Chrome qua proxy với `AI_PROVIDER=fake`, có micro giả (`--use-file-for-fake-audio-capture`): thu, chấm, nghe lại, từ chối micro, mất mạng, AI tắt.
- Chỉ dùng bàn phím, 360 px, vi và en, bật giảm chuyển động. Ảnh vào `design/evidence/band-90/`.
- Ghi rõ điều chưa thử được: Safari iOS trên máy thật, giọng người Việt thật.

---

## Việc 6

**BAND-91 · kho bài, màn quản lý, script tải VOA, và bỏ `/dictations`.** Hình mẫu "Kho bài" ở spec.

**Được sửa:** trang danh sách, `features/content/` cho màn quản lý, `workspace-sidebar.tsx` (chỉ các dòng cần cho hai trang này), `modules/practice/dictation/**`, `bruno/`, migration `V5` của practice, `openapi.json`, `schema.d.ts`, tài liệu bảng, thư mục mới `tools/voa-lessons/`. Chữ mới nằm ở nhóm riêng `practice.library` và `content.lessons`. Lời gọi `GET /listening/clips` và hook của nó đặt ở file mới (`api/library.ts`, `hooks/use-library.ts`). **Không đụng** `components/exam/`, `dictation.tsx`, trang `listening/[clipId]`, `api/listening.ts`, `hooks/use-listening.ts`: việc 5 đang sửa.

**Làm gì**
- **Kho bài ở `/listening`**, thay trang danh sách của BAND-77. `/dictation` chuyển hướng sang đó, giữ cả tham số.
  - Đọc `GET /listening/clips`, lọc nguồn, chủ đề, bậc, có phân trang. Bộ lọc nằm trên URL.
  - Mỗi bài có ảnh, tên, bậc, thời lượng, tiến độ của mình. Bài chưa có mốc câu vẫn mở được.
  - Tiến độ nói theo chỉ hiện khi đã có kết quả, vì màn nói theo làm ở việc 5.
  - Kho trống và lỗi mạng có lời báo riêng.
- **Bỏ `/dictations`** sau khi trang mới chạy: controller, service, entity, ba file Bruno, mảng con `dictation` trong `ArchitectureRulesTest`, `modules.md`, `backend/AGENTS.md`, phần frontend chỉ nó dùng, `ContentApi.clips` nếu không còn ai gọi. Bảng `dictation_sentence` xoá bằng `DROP TABLE` **trong `V5__listening.sql`**, vì nhánh này chưa phát hành và `V6` của practice đã dành cho lane BAND-78. Sửa số bảng: practice 11, tổng 71.
- **Màn quản lý ở `/admin/lessons`** cho người có quyền duyệt đề:
  - Danh sách theo trạng thái. Thêm bài: tải video hoặc MP3, ảnh, điền thông tin. Tiến độ tải lên nhìn thấy được.
  - Bấm viết nháp lời, đợi trong lúc `DRAFTING`, sửa lời bên cạnh trình phát, lưu, đăng, gỡ. Mỗi mã lỗi có câu báo riêng.
  - Câu dài quá 300 từ (thường do lời thiếu dấu chấm) thì báo trước khi đăng, vì người học không lưu được câu đó.
  - Nói rõ trước khi đăng: sửa lời làm đổi câu thì kết quả luyện của mọi người ở bài đó bị xoá.
- **Script `tools/voa-lessons/`**: danh sách bài trong repo (tên, chủ đề, bậc, link gốc, link file), và một script tải file, đăng nhập bằng tài khoản truyền qua biến môi trường, tạo bài rồi xin nháp lời. Chạy lại không tạo trùng. Không tự đăng: owner bấm đăng.
  - Danh sách đủ **40 bài**, chủ yếu "English in a Minute". Mỗi bài phải mở trang gốc để kiểm: của VOA, không có hình hay tiếng của AP, Reuters, AFP. Ghi link trang điều khoản của VOA.
  - File video không vào Git. Không gửi email hay tên owner trong `User-Agent`.

**Nghiệm thu**
- `sh mvnw verify` xanh. `bun run lint`, `check-types`, `test`, `build`, `test:smoke`.
- Chạy trọn luồng qua proxy với `AI_PROVIDER=fake`: script nạp 3 bài, sửa lời, đăng, bài hiện trong kho, mở ra chép được, gỡ xuống thì biến mất.
- Người học và khách không vào được `/admin/lessons`.
- Chỉ dùng bàn phím, 360 px, vi và en. Ảnh vào `design/evidence/band-91/`.

---

## Lượt gộp

Session ở worktree BAND-77 làm, review từng nhánh trước khi gộp.

**Đợt 1**
- [x] Gộp theo thứ tự 86, 87, 88, 89.
- [x] Sinh lại `openapi.json`. `schema.d.ts` không đổi.
- [x] Giữ mọi lần thử trong `practice.sentence_try` và phát `SentencePracticedEvent`, theo ADR-008 của lane BAND-78.
- [x] Chạy trọn luồng qua proxy với AI giả: viết nháp lời, đăng, có mốc câu, chép, nói theo, mở lại. Cả bài ngắn và đề VSTEP.
- [x] Mở đợt 2.

Bỏ `/dictations` dời sang việc 6, vì trang danh sách cũ còn đọc nó. Tới lúc đó, **tiến độ trên trang danh sách cũ đứng yên**: kết quả mới nằm ở `sentence_practice`.

**Đợt 2**
- [x] Gộp 90, rồi 91. Link quay lại trong `dictation.tsx` đổi từ `/dictation` sang `/listening`.
- [x] Chạy với Azure thật qua cả hệ thống: nháp lời, mốc câu, bản dịch, chấm nói. Người dẫn VOA đọc đúng câu được 95 điểm, đọc nhầm câu khác được 40.
- [x] Nạp 40 bài VOA trên máy dev bằng Azure thật, đối chiếu lời với phụ đề trong hình, để owner duyệt.
- [x] So lời trên web thử với `tools/voa-lessons/lessons.json` ngày 25/12/2026: owner không sửa chỗ nào, hai bên khớp cả 40 bài. Script nạp bài kèm lời, vì production chưa gọi AI tới BAND-84.
- [x] Theo góp ý của owner: chọn cách luyện ở ngoài kho bài, bộ lọc gọn, ẩn ba chủ đề chưa có bài.
- [x] Trọn luồng (IELTS và VSTEP chỉ qua API): một video VOA, một đề VSTEP, một đề IELTS, chép và nói theo.
- [x] Mở một PR cho cả epic.

**Trước khi deploy**
- [ ] Chưa ai nghe lại lời của 40 bài VOA. Script chỉ nạp bản nháp, nên owner nghe rồi mới bấm đăng từng bài.
- [ ] Trình duyệt đọc được file nghe từ kho production bằng `fetch` (CORS cho GET). Không được thì màn nói theo chỉ thiếu dải sóng mẫu.
- [ ] `practice.dictation_sentence` trên VPS còn trống.
- [ ] ADR-008 đã có trên `main` (đang ở lane BAND-78), vì code và tài liệu bảng nhắc tới nó.
- `/privacy` **không sửa trong epic này**. Owner quyết ngày 25/12/2026: phát hành trước, rồi sửa trang một lần cho mọi thay đổi. Lần sửa đó phải có việc giữ mọi lần thử nghe chép kèm chữ đã gõ. Việc gửi giọng nói tới Azure vẫn chờ BAND-84 bật AI.
- [ ] Cộng thời lượng các đề nghe đã đăng, so với 5 giờ miễn phí mỗi tháng, trước khi cho backend gọi ai-service. Xem [deploy/README.md](../../../deploy/README.md#ai-service).
