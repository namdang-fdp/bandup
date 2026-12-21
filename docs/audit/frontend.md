# Audit frontend (Next.js) — BAND-2

- Ngày: 2026-12-21
- Phạm vi: `frontend/` (lần sửa cuối `305da147`, 2025-12-12); repo ở `2a4a77ec`.
- Cách làm: đọc code, đo bằng công cụ (`bun install`, `tsc`, `next lint`, `next build`, `bun audit`, `bun outdated`), và chạy thử bản build (`next start`, 6 request `curl`) để kiểm chứng những chỗ nghi lỗi. Đối chiếu với hợp đồng v2 trong `docs/architecture/modules.md`, `docs/architecture/database.md` và `docs/audit/backend.md`.
- Câu hỏi trung tâm (ghi chú owner 2026-12-20): frontend sẽ **đập gạch xây lại** theo bộ màn hình mới từ Claude Design. Nên audit trả lời "móng nào giữ, gạch nào đập", không liệt kê lỗi UI sẽ bị thay.
- Giới hạn: xem mục 9 ("Chưa kiểm chứng"). Quan trọng nhất: chưa chạy frontend với backend thật, chưa có link Claude Design, chưa đọc tài liệu của RoleCue (chỉ dựa vào ghi chú của owner).
- Đường dẫn viết tắt: `…/` = `frontend/src/`, `svc/` = `frontend/src/lib/service/`.

Mức độ: **🔴 Nghiêm trọng** (rủi ro bảo mật/dữ liệu) · **🟠 Cao** (chặn kiến trúc v2 hoặc lỗi chức năng đã kiểm chứng) · **🟡 Trung bình** (nợ kỹ thuật phải trả khi xây lại) · **⚪ Thấp** (dọn dẹp).

---

## 1. Tóm tắt

Frontend **build sạch** (type-check 0 lỗi, lint 0 lỗi, build 27 giây) nhưng **không có nền để xây tiếp**: 0 test, không i18n, auth tự viết chạy phía client, trạng thái làm bài nằm trong `localStorage`, dữ liệu giả lẫn trong màn hình thật. Kết luận: **đập phần giao diện, giữ lại một lõi nhỏ** (lớp gọi API kiểu "một cổng", hooks dữ liệu theo tính năng, schema zod, kiểu realtime, quy trình ghi âm/upload). Lõi đó vẫn phải sửa vì hợp đồng API v2 đổi (envelope, `/api/v1`, `question_group`, điểm trung tính, Better Auth).

Bảy việc quan trọng nhất:

1. 🔴 **XSS lưu trữ qua bài blog**: nội dung blog và đề bài được đổ thẳng bằng `dangerouslySetInnerHTML`, không sanitize ở frontend, backend cũng không (mục 3.1).
2. 🔴 **Không có chặn truy cập nào ở frontend**: không `middleware`, `AdminLayout` không kiểm tra vai trò. Đã kiểm chứng `/admin` trả 200 không cần đăng nhập (mục 3.2).
3. 🟠 **Trạng thái làm bài nằm ở `localStorage` và `useState`**: đồng hồ chỉ chạy ở client, hết giờ không tự nộp, tải lại trang là mất bài; trang kết quả có hai nơi tính band khác nhau, một nơi là công thức IELTS cứng ở client (mục 3.3). Đây là chỗ phải thiết kế lại cho phòng thi thử VSTEP.
4. 🟠 **Lớp gọi API sinh ra một Server Action cho mỗi request**: `fetchWrapper` gọi `getApiUrl()` (`'use server'`) trước mỗi `fetch` (mục 3.4).
5. 🟠 **Lỗi đã kiểm chứng**: `/flashcard/[id]` trả **500** khi render phía server; upload ảnh blog gọi sai URL; 2 ảnh landing không tồn tại; trang Tài khoản hiển thị người dùng giả (mục 3.5).
6. 🟠 **Không có i18n**: 84 chuỗi `toast` và 20 thông điệp zod nằm trong hooks và schema (`lib/service`), không chỉ trong component. Phải tách chữ khỏi hooks trước khi cắm next-intl (mục 3.7).
7. 🟠 **`next@15.5.7` dính 37 advisory** gồm 3 critical (RCE ở Image Optimization API và trên máy chủ Windows); app có dùng `next/image` + `remotePatterns`. Chưa xác minh khai thác được trong cấu hình này, nhưng không nên giữ bản này (mục 3.14).

Có thể giữ lại (mục 4): lớp `lib/service` theo module (16 module, 98 điểm gọi `fetchWrapper`), TanStack Query đã dùng đúng chỗ (43 `useQuery`, 44 `useMutation`), schema zod + react-hook-form, kiểu sự kiện phòng học, tiện ích upload có tiến độ, shadcn (`components.json`, 57 mục trong `components/ui`), `output: 'standalone'`, TypeScript `strict` đang sạch.

---

## 2. Số liệu đo được

| Hạng mục | Kết quả | Ghi chú |
|---|---|---|
| Quy mô | 300 file `.ts/.tsx` trong `src/`, 45.904 dòng, 40 `page.tsx` | Gồm `components/ui` và thư mục tiptap chép sẵn (`components/ui/minimal-tiptap`) |
| `bun install --frozen-lockfile` | ✅ 600 gói, 16 giây | Bun 1.4.5, Node 24.20 |
| `tsc --noemit` | ✅ 0 lỗi, 5,9 giây | `strict: true` (`tsconfig.json`) |
| `next lint` | ✅ 0 lỗi, **27 cảnh báo** (26 `no-unused-vars`, 1 directive thừa), 4 giây | `next lint` đã deprecated, bị gỡ ở Next 16 |
| `next build --turbopack` | ✅ 27 giây, 28 trang tĩnh | JS dùng chung 384 kB. Nặng nhất (First Load): `/test/[skill]/[id]` 569 kB, `/blog/[id]/edit` và `/blog/new` 563 kB, `/blog/[id]` 549 kB, `/room/[id]` 529 kB |
| Test | **0** | Không có file test, không Vitest/Playwright/Jest, không script `test` trong `package.json` |
| Server render thử (`next start`, port riêng) | `/` 200, `/admin` 200, `/admin/users` 200, `/auth/login` 200, `/test/result` 200, **`/flashcard/abc` 500** | `ReferenceError: localStorage is not defined`; lưu ý `next start` cảnh báo không hợp với `output: 'standalone'` (chỉ để thử) |
| `bun audit` | 139 lỗ hổng (7 critical, 84 high, 45 moderate, 3 low) | **Chưa tách runtime với dev-tooling.** Trực tiếp: **`next@15.5.7` có 37 advisory (3 critical, 14 high, 18 moderate, 2 low)**, advisory mới nhất ghi `<=15.5.28` nên cần bản > 15.5.28 (mục 3.14); `zod@4.1.9` (<4.6.6); `sockjs-client` kéo `websocket-driver@0.7.4` (2 critical, nhưng chỉ thuộc nhánh Node, mục 3.9) |
| `bun outdated` | Next 15.5.7 → 16.5.3; React 19.1.0 → 19.3.1; TanStack Query 5.89 → 5.108; eslint 9 → 10 | `next` đang ghim đúng 15.5.7 (`package.json`) |
| `public/` | **58,0 MiB**; 11 ảnh chiếm 55,9 MiB (8 nền phòng `room-bg-*.jpg` 2,2–7,2 MiB, `loginimg.jpg` 5,1 MiB, `registerimg.jpg` 5,0 MiB, `web-intro-room.png` 2,6 MiB) | Đều nằm trong image Docker (`Dockerfile`: `COPY … /app/public`) |
| `console.*` | 53 chỗ (ngoài `ui/`) | Một số in tiếng Việt |
| `any` / `@ts-ignore` / `eslint-disable` | 7 chỗ (ngoài `ui/`) | |
| Trang là Client Component | **37/40** `page.tsx` có `'use client'`; 159/300 file | Gần như không dùng RSC; mọi dữ liệu lấy ở client |
| `loading.tsx` / `error.tsx` / `not-found.tsx` | **0** | `metadata` chỉ có ở `layout.tsx` gốc (tiêu đề "BandUp" mọi trang) và 2 trang `payment/*` |

CI hiện tại (`.github/workflows/check.yaml:15-35`): job frontend chỉ `bun install` (không ghim phiên bản, `bun-version: latest`), `check-types`, `lint`. Không build, không test, không quét. Việc này thuộc BAND-3.

---

## 3. Phát hiện

### 3.1 🔴 XSS lưu trữ: HTML do người dùng nhập được render không lọc

- Nội dung bài blog: `…/app/blog/[id]/page.tsx:237` (`dangerouslySetInnerHTML={{ __html: blogPost?.content || '' }}`). Nội dung do editor tiptap tạo ở `…/app/blog/new/blog-form.tsx` và lưu nguyên HTML.
- Ba chỗ khác cùng kiểu: `…/components/reading-passage.tsx:181`, `…/components/audio-player.tsx:287` (và bản trùng `…/app/test/[skill]/[id]/do/audio-player.tsx:287`), `…/app/test/[skill]/[id]/do/writing-editor.tsx:94,260`. Các chỗ này render `metadata` của section (HTML do công cụ nhập đề/admin tạo).
- Không có thư viện sanitize trong `package.json` (grep `sanitize|dompurify` chỉ ra `sanitizeUrl` của tiptap). Backend khai báo `jsoup` (`backend/pom.xml:159`) nhưng chỉ dùng để phân tích HTML của công cụ crawl (`services/crawTest/CrawReadingTestService.java:17-20,222,513`); `BlogServiceImpl` lưu `content` nguyên văn (`services/blog/BlogServiceImpl.java:270-271`, không có bước làm sạch), và `0/152` endpoint có kiểm tra quyền (`docs/audit/backend.md` mục 3.2) nên ai cũng đăng được bài.
- Hậu quả: bất kỳ ai gửi bài blog chứa `<img onerror=…>` sẽ chạy script trong trình duyệt của mọi người mở bài đó, đọc được `localStorage` (có hồ sơ người dùng, `svc/auth/api.ts:150`) và gọi API bằng cookie của nạn nhân.
- Hướng xử lý: sanitize khi render (DOMPurify, danh sách thẻ cho phép khớp với extension tiptap đang dùng) **và** khi lưu ở backend (BAND-4). Nếu blog nằm trong module `community` "chưa phát triển", tối thiểu phải làm bước sanitize khi render trước khi mở cho người ngoài.

### 3.2 🔴 Không có chặn truy cập ở frontend

- Không có `middleware.ts`/`proxy.ts` (đã kiểm tra thư mục `frontend/` và `src/`).
- `…/app/admin/layout.tsx` chỉ dựng sidebar, không đọc người dùng, không kiểm tra vai trò. Đã kiểm chứng bằng bản build: `GET /admin`, `/admin/users` trả **200** không cookie.
- Phân luồng sau đăng nhập dựa vào chuỗi: `data.role === 'Member'` → `/`, ngược lại → `/admin` (`svc/auth/api.ts:152-156`). Header đoán đăng nhập bằng `user?.role === 'Member'` (`…/components/header.tsx:32`) rồi hiện nút "đăng nhập" khi `!isMember` (`:178`). Suy ra từ code (chưa chạy với backend): tài khoản `Admin` thấy header như chưa đăng nhập. Chuỗi `'Premium Member'` (`…/app/account/page.tsx:100`) không có trong enum `Role` của backend (`Member, Admin, Host, Guest`, `docs/audit/backend.md` 3.5).
- Hôm nay lớp bảo vệ thật sự bằng 0 vì backend `permitAll` (BAND-1 3.2). Khi backend có RBAC, frontend vẫn cần chặn route để UX đúng, không phải để bảo mật.
- Hướng xử lý: nhóm route `(admin)` với guard dựa trên phiên Better Auth + vai trò (`ADMIN`, `CONTENT_REVIEWER`, `USER` của v2), kiểm ở server component/`proxy.ts`; frontend chỉ ẩn/hiện, quyết định cuối ở backend.

### 3.3 🟠 Trang làm bài: trạng thái, đồng hồ, điểm — chỗ phải thiết kế lại

Luồng hiện tại (IELTS): bấm thẻ đề → tạo attempt → lưu `attemptId` vào `localStorage` → trang `do` → làm bài trong `useState` → nộp → kết quả lưu `localStorage` → trang kết quả đọc lại.

| Vấn đề | Bằng chứng |
|---|---|
| Bấm thẻ đề trong danh sách **tạo ngay một attempt** (duyệt đề cũng sinh bài làm), `startAt` chốt lúc thẻ được dựng, không phải lúc bắt đầu làm | `…/app/test/test-card.tsx:59` (`useState(new Date().toISOString())`), `:70` (`localStorage.setItem('currentAttemptId')`) |
| Đồng hồ là `setInterval` ở client; hết giờ chỉ dừng đếm, **không tự nộp**, không khoá nhập | `…/app/test/[skill]/[id]/do/reading-test.tsx:62-75`; cùng khuôn ở `listening-test.tsx:68`, `writing-test.tsx:89`, `speaking-test.tsx:147,164` |
| Đáp án nằm trong `useState`; tải lại trang **mất bài**; `attemptId` lấy lại từ `localStorage` nên mở hai tab đè nhau | `reading-test.tsx:40-47` (answers), `:100-103` (đọc `currentAttemptId`) |
| Nút "Start Test"/"End Test" và hộp tiến độ nằm trong header lúc làm bài; thí sinh tự dừng/bắt đầu đồng hồ | `reading-test.tsx:209-224`, `listening-test.tsx:215-228` |
| Kết quả đi qua `localStorage` (`latestTestResult`, `speaking_results_*`, `submitted_answers`, khoá `Part N`, khoá theo `answerId`) | `…/app/test/result/page.tsx:82`, `…/app/speaking-result/[ids]/page.tsx:55-121`, `…/app/writing-result/[id]/page.tsx:96`, `svc/attempt/api.ts:380-381` |
| Số thứ tự section lưu bằng biến toàn cục của module (`sectionCounter`) rồi khoá `question-N` | `svc/attempt/api.ts:56,92-93` |
| **Hai nơi tính band trên cùng một trang kết quả**: tab Kết quả hiện `testData.bandScore` do server trả; tab Chứng chỉ tính lại ở client bằng `Math.round(percentage / 11.11)` (xấp xỉ IELTS cứng) nên hai số có thể lệch nhau. Server cũng dùng bảng cố định (BAND-1 3.4). (`* 11.11` trong màn hình Nói chỉ đổi band sang thang thanh tiến độ, không phải điểm) | `…/app/test/result/result-tab.tsx:58` (server), `…/app/test/result/page.tsx:20,67` (client); `…/app/speaking-result/[ids]/speaking-result-display.tsx:208,240` |
| Hai bản sao giống hệt `audio-player.tsx` (297 dòng); `reading-test` và `listening-test` gần như một file (khác 162 dòng sau khi đổi tên Reading↔Listening, ~310–340 dòng mỗi file) | `diff -q` (giống hệt); `…/components/audio-player.tsx`, `…/app/test/[skill]/[id]/do/audio-player.tsx` |
| Audio Nghe cho **tạm dừng và phát lại từ đầu** (nút restart đặt `currentTime = 0`); VSTEP/thi thật yêu cầu phát một lần. Không thấy chỗ tua (`currentTime` chỉ gán ở `:97,126`); `:243` là thanh âm lượng | `…/components/audio-player.tsx:93-126,243` |
| Trang `do` đọc cấu hình bằng query string (`?mode=&section=a-1-2`) và tự mở rộng dải; kỹ năng chọn bằng `switch` trên 4 chuỗi | `…/app/test/[skill]/[id]/do/page.tsx:15-42` |
| Chữ hướng dẫn thi và dạng câu hỏi cứng cho IELTS | `…/app/test/[skill]/[id]/page.tsx:53-76` (`testInstructions`), `svc/test/question/type.ts:7-25` (`ReadingQuestionType`, `ListeningQuestionType`) |
| **Đề bài không có dạng dữ liệu có cấu trúc**: `content` của câu hỏi chỉ chứa `type`, `correctAnswer`, `questionNumber`. Đoạn văn và **toàn bộ phần câu hỏi** là một khối HTML trong `metadata.htmlContent` của section (`.questions-content`), tách bằng `DOMParser` rồi `dangerouslySetInnerHTML`. `question-panel.tsx` chỉ vẽ **ô trả lời** theo dạng (radio với tập lựa chọn cố định cho MC/TF/YN, ô nhập cho dạng còn lại), không vẽ câu hỏi hay lựa chọn | `…/components/reading-passage.tsx:16-40,181`, `…/components/question-panel.tsx:34-133` |
| Mỗi section lấy bằng 2 request (section + câu hỏi), N section = 2N request | `svc/test/question/api.ts:15-50` (lặp lại ở listening/writing/speaking) |

**Chỗ cắm VSTEP và phòng thi thử** (đề xuất, owner chốt):

- Thêm lớp "hồ sơ kỳ thi" ở frontend (`features/exam-runner`) lấy từ `test.exam_type` của backend: danh sách phần, dạng câu hỏi được phép, luật đồng hồ, cách hiện điểm. `ReadingQuestionType`/`ListeningQuestionType` chuyển thành bảng đăng ký renderer theo kỳ thi, không còn union cứng trong type. Vì đề IELTS hiện là HTML crawl, **gần như không có logic hiển thị câu hỏi để tái dùng**; VSTEP cần dữ liệu có cấu trúc (`question_group` + `question`, `docs/architecture/database.md:42`) và renderer viết mới theo dạng câu hỏi (trắc nghiệm A–D cho Nghe/Đọc VSTEP, điền từ, bài viết, nói). Đề IELTS crawl cũ vẫn hiển thị bằng renderer "HTML" riêng cho đến khi được nhập lại có cấu trúc (công cụ nhập đề E2).
- Một **bộ máy làm bài dùng chung** (state machine: `idle → running(section) → review → submitted`) thay cho 4 file `*-test.tsx`. Đồng hồ **do server làm chuẩn** (nhận `deadline` từ attempt/mock-exam run; client chỉ hiển thị và tự nộp khi chạm hạn). Đáp án tự lưu (debounce) lên API; tải lại trang khôi phục từ server, `sessionStorage` chỉ là bộ đệm.
- Phòng thi chế độ "không có nút nào khác" (spec dòng 140): dùng route group `(exam)` không header/footer, thay cho `hideLayout` dựa vào `pathname.includes('/do')`… (`…/app/client-layout.tsx:24-35`).
- Điểm hiển thị lấy từ trường trung tính của backend (`raw_score`, `max_score`, `scaled_score`, `scale`, `level`, `docs/architecture/database.md:45`), không tính ở client.
- Audio phát một lần: component audio mới có chế độ `playOnce` (không tạm dừng/restart), dùng cho Nghe VSTEP; chế độ luyện cho phép phát lại.
- 🟠 **Đáp án đúng bị gửi xuống trình duyệt**: `GET /sections/{id}/questions` trả `Question.content` nguyên vẹn gồm `correctAnswer` (`backend/…/services/question/QuestionServiceImpl.java:102-113`, `dtos/question/QuestionResponse.java:18`, `QuestionContent.java:11-12`), frontend khai báo luôn trường này (`svc/test/question/type.ts:140-149`). Ai mở DevTools thấy đáp án trước khi nộp. Chấp nhận được cho tự học hai người, **không chấp nhận được cho "phòng thi thử"**. Cần backend có DTO không chứa đáp án khi làm bài và chỉ trả đáp án sau khi nộp (đưa vào BAND-4).

### 3.4 🟠 Lớp gọi API: một cổng tốt, nhưng cài đặt sai chỗ

Tích cực: **mọi** lời gọi API đi qua `fetchWrapper` (98 điểm gọi, chỉ 1 `fetch` trần cho API là upload presign), kèm `deserialize`, `throwIfError`, `buildParams` (`svc/index.ts`). Đây chính là "một chỗ để đổi" khi áp envelope v2.

Vấn đề:

- 🟠 **Mỗi request kèm một Server Action.** `svc/api-url.ts:1` khai báo `'use server'`; `fetchWrapper` `await getApiUrl()` trước mỗi `fetch` (`svc/index.ts:30-39`), và `getWsApi` tương tự (`:26-28`). Bản build đăng ký hai action trong `.next/server/server-reference-manifest.json` (`getApiUrl`, `getWebSocketUrl`). Suy ra từ code: mỗi lần gọi API từ trình duyệt tốn thêm một POST tới Next. **Chưa đo độ trễ thực tế.** Lý do thiết kế là đọc `API_URL` lúc chạy (cùng một image cho nhiều môi trường) nhưng có cách rẻ hơn: gọi đường dẫn tương đối `/api/v1` qua reverse proxy (nginx đã đứng trước theo thiết kế deploy, đồng thời bỏ `SameSite=None` của cookie, BAND-1 3.2), WebSocket `/ws` tương tự. Để BAND-3/BAND-4 chốt.
- 🟡 `throwIfError` ném **object JSON thô** ép kiểu `ApiError` (`svc/index.ts:3-17`), không phải `Error`; `await response.json()` nổ `SyntaxError` nếu lỗi 500 không phải JSON; **không xử lý 401** (không chuyển về đăng nhập, không làm mới phiên). Hook dùng `toast.error(error.message)` nên chỉ hiện chữ khi body có `message`. Sẽ phải viết lại theo envelope `{success:false, error:{code,message,details}}`.
- 🟡 `parseBoolean` (`svc/index.ts:57-69`) tồn tại vì backend trả `true/false/"true"` lộn xộn; mất đi cùng envelope.
- 🟡 Kiểu dữ liệu viết tay ở 16 file `type.ts` (1.343 dòng) phản chiếu DTO backend, không sinh từ OpenAPI; một số lệch thực tế (`BandScoreResponse`, `Attempt.attemptSections: string[]` hay `AttemptSection[]` tuỳ endpoint ở `svc/attempt/type.ts:10,63`; `User` có cả `isActive` và `active`, `svc/account/type.ts:26-27`). Spec OpenAPI từ springdoc đã có (BAND-1 quyết định giữ). Đề xuất: sinh kiểu bằng `openapi-typescript` rồi giữ hooks viết tay; owner chốt công cụ.
- 🟡 Truy vấn N+1: lịch sử làm bài lấy `attempts/by-user` rồi `GET /tests/{id}` cho từng đề (`svc/attempt/api.ts:149-163`), kèm `staleTime: Infinity` (`:135,189`) nên danh sách không tự mới. Cần endpoint gộp hoặc lấy tiêu đề đề theo lô (theo `modules.md` mục 3.7, màn hình tổng hợp do frontend gọi nhiều API hoặc read model).
- 🟡 `QueryClient` mặc định, không `defaultOptions` (không `staleTime`, không `retry` thống nhất) (`…/app/query-provider.tsx:8-10`). Khoá query là chuỗi tự đặt (`['user']`, `['history', id]`, `['room', id]`…), không có nơi tập trung.
- 🟠 **Đường dẫn presign sai**: `usePresignUpload(endpoint = 'media/presign')` không có dấu `/` đầu (`svc/s3-upload/api.ts:44,146`); `fetchWrapper` ghép `${base}${url}` (`svc/index.ts:35`) thành `…/apimedia/presign`; backend là `/api/media/presign` (`MediaController.java:28,57`). `blog-form.tsx:140` gọi `usePresignUpload()` không truyền endpoint nên **upload ảnh blog gọi sai URL** (suy ra từ code, chưa chạy). Chỉ trang avatar truyền `/profile/avatar/presign` (`…/app/account/page.tsx:130`).

### 3.5 🟠 Lỗi đã kiểm chứng và dữ liệu giả trong màn hình thật

- 🟠 **`/flashcard/[id]` trả 500**. `localStorage.getItem(...)` chạy ngay trong thân component `'use client'` (`…/app/flashcard/[id]/page.tsx:32`), nên lỗi khi render phía server: log ghi `ReferenceError: localStorage is not defined`; `curl` trả 500. Cùng khuôn ở `…/app/flashcard/[id]/edit/page.tsx:10`, `learn/page.tsx:12`, `memorize/page.tsx:24`, `test/page.tsx:12` (chưa chạy từng trang, nhưng cùng lỗi). Gốc rễ: bộ bài được "chuyền" giữa trang bằng `localStorage` (`deck:${id}`, ghi ở `create-flashcard-dialog.tsx:153`) và bị xoá định kỳ (`…/lib/utils-client.ts:15-17`: `setInterval` 5 giờ khởi động ở `client-layout.tsx:37`, không bao giờ clear). Mở trực tiếp link bộ bài từ máy khác thì không có dữ liệu; không có đường lui sang API.
- 🟠 Trang **Tài khoản hiển thị người dùng giả**: `…/app/account/page.tsx:7` import `user` từ `constants/sample-data` và dùng `user?.name`, `user?.email`, `user?.phone`… (`:100-222`); không dùng `useUser`.
- 🟡 Dữ liệu giả khác lẫn trong màn hình thật (`constants/sample-data.ts`, 816 dòng): bình luận mẫu ở trang đề (`…/app/test/[skill]/[id]/page.tsx:13,444`), blog của tài khoản (`…/app/account/account-blog-section.tsx:4,29`), bảng xếp hạng phòng (`…/app/room/[id]/leaderboard.tsx:12`), bình luận blog (`…/app/blog/[id]/page.tsx:4`). Trang dictation rơi về `mockDictationQuestion` khi không có dữ liệu (`…/app/dictation/[testId]/[sectionId]/[questionId]/page.tsx:66,94`).
- 🟡 Landing: 9 lời chứng thực với ảnh `randomuser.me` và điểm "9.0 IELTS" bịa (`…/app/page.data.tsx:151-201`); mô tả tính năng nhắc tới đăng nhập Facebook, gói Premium chưa có (`:17`). Bỏ khi xây lại.
- ⚪ Hai ảnh tham chiếu **không tồn tại**: `/web-intro-room.jpg` và `/web-intro-blog.jpg` (`…/app/page.data.tsx:96,116`), trong `public/` chỉ có `.png`. `registerimg.jpg` (5,0 MiB) **không được dùng ở đâu**.
- ⚪ Payload chấm Nói gửi `session_id` và `user_id` là **UUID mẫu của Swagger** (`3fa85f64-5717-4562-b3fc-2c963f66afa6`) (`…/app/speaking-result/[ids]/page.tsx:90-91`), cùng trường snake_case (`task_type`, `audio_url`) đi thẳng tới ai-service. Sẽ biến mất khi chấm Nói chuyển qua backend + ai-service gộp (BAND-3/4).

### 3.6 🟠 Auth hiện tại: phần nào bỏ khi lên Better Auth

Cơ chế hôm nay: backend đặt cookie (`credentials: 'include'`, `svc/index.ts:39`); frontend lưu hồ sơ người dùng vào cache React Query **và** `localStorage` (`svc/auth/api.ts:149-150`), `useUser` đọc cache rồi khôi phục từ `localStorage` (`svc/account/api.ts:23-47`, query `queryFn` chỉ đọc cache, không gọi API), và làm mới token bằng `useQuery` lặp 10 phút (`svc/auth/api.ts:345-356`, gắn vào toàn app ở `client-layout.tsx:10-12,42`).

Hệ quả: không có nguồn sự thật về phiên (hồ sơ có thể cũ so với cookie hết hạn; đăng xuất ở tab khác không lan sang); vai trò so sánh bằng chuỗi; OTP/đăng ký/quên mật khẩu là 9 endpoint tự viết (`svc/auth/api.ts`, 356 dòng + `type.ts`).

Khi Better Auth vào:

| Thành phần | Xử lý |
|---|---|
| `svc/auth/api.ts` (login, register, OTP, quên/đặt lại mật khẩu, refresh, logout) | **Thay** bằng `authClient` của Better Auth + `useSession`; xoá `useRefreshToken`, `AutoRefeshToken` |
| `useUser` + `localStorage['user']` | **Thay** bằng `useSession` + hook `useMe` gọi `GET /me` (người dùng nghiệp vụ: `user_account` + `learner_profile`) |
| Form đăng nhập/đăng ký/OTP (`…/app/auth/**`) | **Đập** phần giao diện; **giữ** schema zod (`svc/auth/type.ts`: mật khẩu ≥6 ký tự, hoa/thường/số/ký tự đặc biệt) sau khi chuyển thông điệp sang khoá i18n |
| `useRegisterProfile` (ngày sinh `dd-MM-yyyy`, địa chỉ, SĐT, giới tính) | **Đập**: `learner_profile` v2 là `target_exam`, `target_level`, `exam_date`, `ui_locale`, `explanation_locale`, `timezone` (mô hình DB v2) |
| `User` (`svc/account/type.ts`) | **Thay**: avatar theo `avatar_key` (không còn `cloudFrontUrl`), không `role: string` |

### 3.7 🟠 Không có i18n, và chữ nằm sai chỗ

- Không có thư viện i18n; `<html lang="en">` cố định (`…/app/layout.tsx:30`); metadata "BandUp Ielts Learning App" cứng (`:8-11`).
- Chữ không chỉ ở component: `toast` **84 lần trong `lib/service`** (attempt 16, auth 18, room 16, dictation 8, flashcard 8, blog 7, task 6, s3-upload 4, payment 1) và 23 lần trong `app`/`components`; thông điệp zod **20** trong `lib/service` (18 ở `svc/auth/type.ts`, 1 ở `s3-upload/type.ts:28`, 1 ở `dictation/type.ts:26`). Nhiều `toast` trong hooks đã bị comment lại (vd. `svc/attempt/api.ts:44-47,86-89`).
- Hooks đang gộp ba việc: gọi API, thông báo UI, điều hướng (`router.push` ~20 chỗ, `useForm` 16 chỗ, `localStorage` 9 chỗ trong `lib/service`). Hệ quả: không dịch được, không test được, khó dùng lại cho màn hình mới.
- Hướng xử lý (khớp spec dòng 79: tiếng Việt mặc định, tiếng Anh qua dropdown, lưu theo tài khoản):
  1. **Hooks trả dữ liệu/mã lỗi, không tự `toast`/`router.push`**; component quyết định thông báo và điều hướng.
  2. next-intl **không đưa ngôn ngữ vào URL** (cookie `NEXT_LOCALE`, mặc định `vi`, đồng bộ `learner_profile.ui_locale` khi đã đăng nhập). Phù hợp ứng dụng sau đăng nhập, không cần SEO đa ngôn ngữ.
  3. Lỗi API dịch theo `error.code` (`errors.<CODE>` trong `messages/vi.json`, `messages/en.json`). Chuỗi mới từ giờ đều qua i18n.
  4. Thêm test kiểm `vi.json` và `en.json` cùng tập khoá, và lint cấm chuỗi chữ cứng trong JSX (quy tắc eslint tuỳ chỉnh hoặc `eslint-plugin-i18next`).
- Có 49 dòng comment/log tiếng Việt lẫn trong code; thống nhất tiếng Anh cho code khi xây lại.

### 3.8 🟠 Phụ thuộc AWS/CloudFront

- Tên miền CloudFront ghi cứng trong `next.config.ts:29,32` (`remotePatterns` và `domains`, `domains` đã deprecated); thêm 5 host ảnh ngoài (`randomuser.me`, `images.unsplash.com`, `picsum.photos`, `i.pravatar.cc`, `ieltstrainingonline.com`) phục vụ dữ liệu giả.
- Tên trường API mang nhãn nhà cung cấp và URL đã ký sẵn: `cloudFrontUrl`/`cloudfrontUrl` (`svc/account/type.ts:35`, `svc/attempt/type.ts:95`, `svc/dictation/type.ts:68`, `svc/room/type.ts:16`, `svc/s3-upload/type.ts:6`, `svc/test/question/type.ts:118`), `s3Key` (`svc/attempt/api.ts:316,380`, `create-flashcard-dialog.tsx`). Dùng ở ~12 file (avatar, audio, ảnh câu hỏi, nền phòng).
- Tên module/hàm gắn S3: `svc/s3-upload`, `putFileToS3WithProgress`, `useS3Upload`, `s3-file-uploader.tsx`.
- `buildspec-frontend.yml` còn mã tài khoản AWS và ECR (BAND-3).
- Hướng xử lý: backend trả **một trường chung** (URL đọc đã ký hoặc cặp `key` + URL đọc) theo cổng `StorageService`/MinIO; frontend đổi tên thành `mediaUrl`/`useUpload`, bỏ mọi chữ S3/CloudFront, thay `remotePatterns` bằng host MinIO của v2. `putFileToS3WithProgress` (XHR PUT có tiến độ và huỷ, `svc/s3-upload/api.ts:67-120`) **giữ nguyên logic**, vì presign PUT giống nhau với MinIO.

### 3.9 🟠 Phòng học realtime: giữ đông cứng, không đầu tư

Module `room` và `community` là "chưa phát triển" (`docs/architecture/modules.md` mục 2): refactor đúng cấu trúc rồi để đó. Vì vậy phần này chỉ ghi nhận hiện trạng và rủi ro.

- **WebSocket**: STOMP trên SockJS, hai client riêng: phòng (`…/app/room/[id]/chatting-room.tsx:118-290`, đăng ký `/topic/room/{id}`, `/topic/room/{id}/events`, gửi `/app/chat.addUser`) và danh sách phòng (`…/app/room/room-list-page.tsx:58-64`, `/topic/rooms/public`). Kiểu sự kiện đã định nghĩa tốt: `MEMBER_JOINED`, `MEMBER_LEFT`, `MEMBER_KICKED`, `HOST_CHANGED`, `ROOM_DELETED` (`chatting-room.tsx:46-53`). Giữ phần kiểu này.
- Rủi ro đã thấy trong code: **danh tính người gửi do client khai** trong payload (`sender: {id, name, avatarUrl}`, `chatting-room.tsx:258-262,350-354`), không gửi token khi `CONNECT` — nối với BAND-1 3.2 (STOMP không xác thực), tức giả mạo người gửi; `id` tin nhắn là `Date.now()` (trùng khi gửi nhanh); khi chưa kết nối vẫn **hiện tin nhắn tại chỗ** như đã gửi (`:309-345`) nên có tin ma; `ROOM_DELETED` chỉ hiện toast, còn `// TODO: điều hướng` (`:239-244`); biến `WS_URL` khai báo mà không dùng, đọc `process.env.WS_URL` trong client component (luôn `undefined` ở trình duyệt) (`:76`, cảnh báo lint).
- **WebRTC thực tế không có**: không có `RTCPeerConnection` ở đâu trong `src/`. `meeting-room.tsx` là **mô phỏng**: danh sách người tham gia cứng ("Nam Dang", "John Doe", "Jane Smith") (`…/app/room/[id]/meeting-room.tsx:15-38`), chỉ gọi `getUserMedia` cho camera cục bộ (`:92`). Backend có `WebRTCSignalingController` (`/webrtc.signal`) nhưng frontend không gọi. Tức tính năng video phòng học **chưa từng chạy**.
- `bun audit` báo `websocket-driver@0.7.4` (2 critical) qua `sockjs-client > faye-websocket`, nhưng trường `browser` của `sockjs-client` thay transport Node bằng transport trình duyệt (`node_modules/sockjs-client/package.json`: `browser`), nên đây **không phải lý do chạy thật** để bỏ SockJS (chưa kiểm tra nội dung bundle). Lý do khác để bỏ: thêm một lớp giao thức, `@stomp/stompjs` chạy được trên WebSocket gốc nếu backend mở endpoint thuần; việc đi cùng BAND-4.
- Phòng nói live của v2 (trình duyệt nối WebSocket tới ai-service bằng token ngắn hạn, spec dòng 210) là **tính năng mới**, không nâng cấp từ STOMP này. Cái dùng lại được: mẫu `useEffect` + `Client.deactivate()` cleanup, kiểu sự kiện có `type` + `payload`. Nên viết `useRoomSocket` có kiểu, tách khỏi component.
- Quy ước ghi âm đã có ở `…/components/voice-input.tsx` (`MediaRecorder`, `:26,52-55`) và `speaking-test.tsx` (ghi theo từng phần, upload qua presign, `svc/attempt/api.ts:273-395`). **Giữ** làm "chế độ Nói cũ" cho IELTS; không dùng cho giám khảo AI live.

### 3.10 🟡 Trạng thái và cấu trúc

- **State**: không Zustand/Redux/Context riêng (Context chỉ có trong shadcn). Dữ liệu máy chủ dùng TanStack Query đúng chỗ; trạng thái giữa các trang dùng `localStorage` (mục 3.3, 3.5). Chuyển: TanStack Query cho dữ liệu máy chủ, **Zustand** cho trạng thái phiên làm bài và tuỳ chọn UI (đúng cấu trúc đích RoleCue).
- **Cấu trúc theo loại kỹ thuật**: `app/` (UI + logic trang, lẫn `*.data.ts`), `components/` (32 file dùng chung + `ui/`), `lib/service/` (API), `hooks/` (2 file), `constants/` nằm **ngoài `src/`** (`frontend/constants/sample-data.ts`). Trang quá to: `room/[id]/page.tsx` 1.023 dòng, `speaking-test.tsx` 888, `create-dictation-dialog.tsx` 680, `chatting-room.tsx` 587.
- **Bố cục chọn bằng pathname**: `hideLayout` là chuỗi điều kiện `pathname.includes('/do')…` (`…/app/client-layout.tsx:24-35`); sẽ thay bằng route group.
- **Không dùng RSC**: 37/40 trang `'use client'`, dữ liệu lấy sau hydrate; không `loading/error/not-found`, một tiêu đề trang cho cả app (mục 2).
- **Đặt tên**: tính năng "Dictation" bị dùng làm tên cho cả danh sách đề (`useGetDictationTests` ở `…/app/test/page.tsx:40,52`, `Dictation` là kiểu đề) trong khi dictation là một tính năng riêng; sẽ lẫn khi thêm VSTEP.
- **Trùng lặp**: `clearDecksFromLocalStorage` ở cả `lib/utils.ts:27` và `lib/utils-client.ts:7`; `audio-player.tsx` x2; `reading-test` ≈ `listening-test`.

### 3.11 🟡 Thành phần giao diện và phụ thuộc

- **shadcn có thật**: `components.json` (style `new-york`, Tailwind 4, base `zinc`, icon `lucide`), 57 mục trong `components/ui`. Cần phân loại lại: thuần shadcn (button, dialog, form, select, table, sonner…) **giữ** làm `components/ui`; nhóm marketing tự thêm (`pricing-section`, `testimonials-columns-1`, `container-scroll-animation`, `resizable-navbar`, `vertical-cut-reveal`, `layout-text-flip`, `pointer-highlight`, `timeline-animation`, `liquid-loader`…) **đập** theo màn hình mới; `file-upload.tsx` (1.458 dòng) và thư mục `minimal-tiptap` (~40 file chép sẵn) chỉ giữ nếu bản thiết kế còn cần upload/trình soạn thảo.
- **Thư viện trùng chức năng**: `framer-motion` (23 file) + `motion` (3 file); 4 bộ icon (`lucide-react` 111 file, `@radix-ui/react-icons` 11, `react-icons` 2, `@tabler/icons-react` 1); `tailwindcss-animate` + `tw-animate-css`; `html-to-image` (1 file) và `html2canvas` (0 file).
- **Không dùng**: `html2canvas`, `qss`, `@radix-ui/react-hover-card` (không có `import` nào trong `src/`).
- **Hai file khoá** cùng được commit: `bun.lock` và `package-lock.json`. `Dockerfile` cài bằng `bun 1.1.26`, build bằng `npm` trên Node 20 (BAND-3, nhắc chéo).
- **Cập nhật**: Next 15.5.7 đang ghim cứng và có 37 advisory (mục 3.14); lên Next 16 thì giải quyết luôn (mục 5).

### 3.12 🟡 Test, lint, accessibility

- **Test**: 0 test; `package.json` không có script `test`, không Vitest/Playwright. Hầu hết logic đáng test lại nằm ở những chỗ sẽ viết lại (bộ máy làm bài, lớp API, i18n) — nên test được viết **cùng** các phần mới thay vì viết cho code cũ.
- **Lint**: `eslint.config.mjs` chỉ `next/core-web-vitals` + `next/typescript`; `next lint` bị gỡ ở Next 16 (chính output lint cũng nhắc: `npx @next/codemod@canary next-lint-to-eslint-cli .`). 27 cảnh báo, chủ yếu biến/`toast` import thừa trong `svc/attempt/api.ts` và `svc/room/api.ts` (do comment `toast`).
- **Accessibility** (**chưa chạy axe/Lighthouse**, chỉ đọc code, đây là các ví dụ cụ thể chứ không phải thống kê): thẻ đề là `<div onClick>` bọc `Card` không `role`, không `tabIndex`, không bàn phím (`…/app/test/test-card.tsx:83`); `<html lang="en">` cố định (`layout.tsx:30`) sẽ sai khi chuyển tiếng Việt; ảnh bên phải form đăng nhập `alt="Image"` (`…/app/auth/login/login-form.tsx:190`, ảnh trang trí nên `alt=""`); đồng hồ làm bài không `role="timer"`/`aria-live` (grep `aria-live|role="timer"|role="status"` ngoài `ui/`: 0 kết quả). Ngược lại, 40 chỗ dùng `next/image` và 0 thẻ `<img>` trần.
- **Hiệu năng ảnh**: nền phòng là `background-image` CSS (`…/app/room/room-list-page.tsx:152`, `room-resume-card.tsx:20`, `BACKGROUND_IMAGES` ở `room/[id]/page.data.ts:3-12`) nên **không qua tối ưu ảnh của Next**; client tải nguyên file 2,2–7,2 MiB. `loginimg.jpg` 5,1 MiB qua `next/image` (có tối ưu, nhưng file gốc vẫn nằm trong image Docker). Tổng `public/` 58,0 MiB.
- **Bundle**: `/test/[skill]/[id]` 569 kB và `/blog/*` ~550–563 kB First Load (tiptap/recharts/framer-motion). Số đo, chưa phân tích nguyên nhân từng gói.

### 3.13 ⚪ Khác

- `README.md` là bản mẫu của `create-next-app`.
- Trang chỉ định `lib/utils.ts` và `lib/utils-client.ts` làm hai nơi cho cùng một việc.
- Quy ước file `page.data.ts(x)` cạnh `page.tsx` (hằng số trang) — không xấu, nhưng không có chuẩn chung.
- `next dev --turbopack` và `next build --turbopack` đã dùng Turbopack: chuyển Next 16 (mặc định Turbopack) ít việc hơn.

### 3.14 🟠 `next@15.5.7`: 37 advisory, đang ghim cứng

- `bun audit`: **37 advisory cho `next@15.5.7`**: 3 critical, 14 high, 18 moderate, 2 low (đếm từ khối `next@15.5.7` của kết quả `bun audit`). Ba critical: RCE không cần xác thực trên máy chủ Windows (`<15.5.24`), RCE trong Image Optimization API khi dùng file AVIF (`<15.5.24`) và khi dùng SVG (`<=15.5.27`). Các nhóm high/moderate khác gồm bypass middleware/proxy (`<15.5.16`, `<15.5.18`), SSRF trong Server Actions và rewrites (`<15.5.21`), DoS Server Components/Server Actions (tới `<15.5.21`, một advisory `<=15.5.27`), cache poisoning. Advisory mới nhất ghi `<=15.5.28`, tức cần bản **> 15.5.28** (không xác định được số vá chính xác từ đầu ra này).
- `package.json` ghim `"next": "15.5.7"` (không có `^`), nên `bun audit fix` trong dải phiên bản không tự nâng.
- Bối cảnh phơi bày: app dùng `next/image` với `remotePatterns` (`next.config.ts:5-32`) nên Image Optimization API có mặt; chạy Linux trong Docker (`Dockerfile`), nên advisory Windows không áp dụng. **Chưa xác minh** advisory nào khai thác được trong cấu hình thực tế (cần xem điều kiện từng advisory), vì vậy xếp 🟠 chứ không 🔴.
- Hướng xử lý: nâng lên Next 16.x (mục 5 bước 2); nếu việc dựng khung bị trì hoãn thì nâng lên bản 15.5 mới nhất (> 15.5.28) trước. Thêm `bun audit` (hoặc Trivy) vào CI — BAND-3.

---

## 4. Móng nào giữ (so với hợp đồng v2)

Quy ước: **Giữ** = dùng nguyên, **Sửa** = giữ logic và hình dạng, đổi hợp đồng/tên, **Thay** = viết lại. Cột cuối nói rõ vì sao hợp đồng v2 ảnh hưởng.

| Phần (`svc/`) | Dòng | Quyết định | Lý do / ảnh hưởng của v2 |
|---|---|---|---|
| `index.ts` (`fetchWrapper`, `deserialize`, `throwIfError`, `buildParams`, `Pagination`) | 69 | **Sửa** (giữ vai trò cổng duy nhất) | Envelope `{success,data,meta}`/`{success:false,error:{code,…}}`; `Pagination` → `meta`; xử lý 401; ném `ApiError extends Error` có `code`; bỏ `parseBoolean` |
| `api-url.ts` | 9 | **Thay** | Bỏ Server Action; đường dẫn tương đối `/api/v1` hoặc biến `NEXT_PUBLIC_*` (mục 3.4) |
| `auth/` | 433 | **Thay** | Better Auth (mục 3.6). Chỉ giữ ý tưởng schema mật khẩu |
| `account/` | 121 | **Sửa** | `GET /me` (`user_account` + `learner_profile`); avatar theo `avatar_key`; bỏ cache `localStorage` |
| `attempt/` | 741 | **Sửa (giữ logic)** | Luồng create attempt → section → submit → chấm giữ; điểm chuyển sang trường trung tính; bỏ `toast`/`router`/`localStorage`; sửa N+1; chấm AI chạy theo job (frontend theo dõi trạng thái, backend BAND-1 3.3) |
| `test/` + `test/question/` + `test/section/` | 68+386+31 | **Sửa** | Mô hình đề v2 có tầng `question_group` (`test → section → question_group → question`); kiểu theo `exam_type`; bỏ `correctAnswer` khỏi kiểu câu hỏi khi làm bài |
| `dictation/` | 464 | **Sửa** | Tách tên khỏi "danh sách đề"; chạy trên audio VSTEP Nghe (spec dòng 126) |
| `s3-upload/` | 320 | **Sửa** | Đổi tên `upload`; key-based; sửa đường dẫn mặc định; giữ `putFileToS3WithProgress` |
| `flashcard/`, `admin/flashcard/` | 362 + 0 | **Thay** | Module `vocabulary` v2 là kho từ cá nhân + ôn lặp lại ngắt quãng (mô hình `Deck/Card` cũ không đủ, BAND-1 3.10) |
| `room/`, `task/` | 738+154 | **Giữ đông cứng** | Module `room` chưa phát triển; chỉ chuyển qua lớp API mới (envelope/auth) |
| `blog/`, `comment/`, `tag/` | 282+15+32 | **Giữ đông cứng** (sau khi sanitize, mục 3.1) | Module `community` chưa phát triển |
| `payment/` | 52 | **Giữ** | v2 chưa thu phí; PayOS giữ |
| `stats.ts` | — | **Sửa** | `analytics` v2 |
| 16 file `type.ts` | 1.343 | **Sinh lại** từ OpenAPI | Hợp đồng đổi gần như toàn bộ; viết tay sẽ lệch lần nữa |
| Schema zod + `react-hook-form` | — | **Giữ** | Chỉ đổi thông điệp sang khoá i18n |
| Kiểu sự kiện phòng (`RoomEvent`, `RoomEventType`) | — | **Giữ** | |
| Quy trình ghi âm/upload Nói (`voice-input.tsx`, `speaking-test.tsx`, `svc/attempt/api.ts:273-395`) | ~1.000 | **Giữ làm chế độ cũ**, tách thành hook | |
| Bộ máy làm bài (4 `*-test.tsx`, `writing-editor.tsx`, `question-panel.tsx`, `reading-passage.tsx`, `progress-dialog.tsx`, `test-start-dialog.tsx`) | 3.117 | **Thay** bằng bộ máy dùng chung. Chỉ lấy lại ý tưởng: tô sáng đoạn văn, phóng to ảnh, hộp xác nhận tiến độ | Mục 3.3; đề là HTML crawl nên ít logic tái dùng |
| `quiz-interface.tsx`, `test-interface.tsx` | 874 | **Thay** cùng module từ vựng | Đây là UI học/kiểm tra **flashcard** (`flashcard/[id]/learn`, `flashcard/[id]/test`), không phải phòng làm bài |
| Trang `app/**` + `client-layout`, `header`, `footer`, `hero`, `app-sidebar`, các `*-card`, `*-table` | — | **Đập** | Thay bằng màn hình Claude Design |
| `components/ui` thuần shadcn + `components.json` + Tailwind 4 + `next-themes` + `sonner` | — | **Giữ** | Khớp RoleCue (`src/components/ui`) |
| `components/ui` kiểu marketing, `file-upload`, `minimal-tiptap` | — | **Đập** / **giữ có điều kiện** | Theo thiết kế mới |
| `meeting-room.tsx`, `constants/sample-data.ts`, `page.data.tsx` (lời chứng thực), nhóm `registerimg.jpg` và ảnh nền lớn | — | **Đập/xoá** | Mô phỏng hoặc dữ liệu giả |
| `next.config.ts` (`standalone`), `Dockerfile` đa tầng | — | **Giữ** (chỉnh ở BAND-3) | |

> `svc/admin/flashcard/{api,index,type}.ts`, `svc/comment/api.ts` và `svc/test/api.ts` là **file rỗng (0 dòng)**: module bỏ dở, xoá được.

---

## 5. Cấu trúc đích và thứ tự làm

Cấu trúc đích theo ghi chú của owner (RoleCue; **chưa đọc `UI-RULES.md`/`AGENTS.md` của RoleCue**, nên đây là đề xuất để đối chiếu):

```
frontend/src/
  app/
    (marketing)/        trang giới thiệu (nếu giữ)
    (auth)/             đăng nhập, đăng ký (Better Auth)
    (app)/              có header/sidebar: luyện tập, từ vựng, hồ sơ, lịch sử
    (exam)/             toàn màn hình, không header/footer: làm bài, phòng thi thử
    (admin)/            guard vai trò: duyệt đề, nhập đề
  features/
    exam-runner/  practice/  content/  vocabulary/  speaking/
    room/  community/  billing/  identity/  admin/
      {api, hooks, components, schemas, types}
  components/
    ui/                 shadcn
    reui/               ReUI
    amicro/             amicro.dev
    common/
  lib/  api/ (fetch + envelope + ApiError)  query/ (QueryClient, key factory)  utils
  i18n/   request.ts, messages/vi.json, messages/en.json
  stores/ Zustand (phiên làm bài, tuỳ chọn UI)
  tests/  Vitest (unit) + Playwright (e2e)
```

Mỗi feature khớp một module backend (`modules.md` mục 2); `features/exam-runner` ghép `practice` + `content`.

Thứ tự đề xuất (chi tiết để BAND sau chốt):

1. **Việc không chờ gì**: sanitize HTML khi render (3.1), sửa đường dẫn presign (3.4), nâng Next khỏi 15.5.7 (3.14; nhảy thẳng lên 16 ở bước 2 là đủ).
2. **Nâng Next 16 trước khi chuyển cấu trúc**. Rủi ro thấp ở đây: không có `middleware` để đổi tên thành `proxy.ts`, đã dùng Turbopack, trang `do` đã `await searchParams` (`…/do/page.tsx:17`) và trang đề dùng `React.use(params)`. Việc thật: `next lint` → ESLint CLI (codemod có sẵn, `bun outdated` cho thấy `eslint-config-next` 16.5.3), kiểm lại `next/image` (`domains`).
3. **Dựng khung mới song song**: route group, `lib/api` (envelope, `ApiError`, 401), QueryClient có `defaultOptions`, i18n vi/en, Zustand, Vitest + Playwright, gỡ `localStorage` làm kênh truyền dữ liệu.
4. **Better Auth** (`(auth)` + guard) cùng lúc backend đổi xác minh phiên.
5. **Bộ máy làm bài** (mục 3.3) rồi chuyển IELTS sang đó trước (đảm bảo "không đập IELTS"), sau đó thêm hồ sơ VSTEP, rồi phòng thi thử.
6. **Màn hình Claude Design**, theo từng feature, mỗi màn hình dùng lớp mới; xoá dần `app/**` cũ.
7. Xoá: `sample-data`, ảnh thừa (giảm ~50 MiB), thư viện trùng, 2 file khoá còn 1.

Test tối thiểu viết cùng bước 3–5: Vitest cho `lib/api` (envelope, 401, lỗi không phải JSON), reducer/đồng hồ làm bài (hết giờ tự nộp, khôi phục sau tải lại), schema zod, kiểm `vi.json`/`en.json` cùng khoá; Playwright cho: đăng nhập → làm một đề Đọc → xem kết quả; tải lại giữa chừng không mất bài.

---

## 6. Phụ thuộc chéo với audit/BAND khác

| Với | Nội dung |
|---|---|
| BAND-1 / BAND-4 (backend) | `correctAnswer` bị gửi xuống (3.3); sanitize HTML khi lưu (3.1); envelope + `/api/v1` + mã lỗi (3.4); trường media trung tính (3.8); endpoint làm bài trả `deadline`, lưu nháp, lịch sử gộp (3.3, 3.4); xác thực STOMP (3.9); `GET /me` (3.6) |
| BAND-3 (CI/CD/hạ tầng) | Job frontend chỉ `check-types` + `lint`, thiếu build/test/Trivy/gitleaks (`check.yaml:15-35`); `Dockerfile` (bun 1.1.26 cài, Node 20 build, hai file khoá); `buildspec-frontend.yml` (AWS); reverse proxy `/api` + `/ws` cùng domain (3.4); xử lý `public/` 58 MiB trong image |
| Spec v2 | i18n (spec dòng 79), phòng thi thử (dòng 140), Better Auth (dòng 78) |

---

## 7. Cần owner quyết

1. **i18n không có locale trong URL** (cookie + `ui_locale`) có chấp nhận không? Thay thế: `/vi/...`, `/en/...`.
2. **Nâng Next 16 ngay** (trước khi dựng khung) hay sau? Đề xuất: ngay (mục 5, bước 2).
3. **Kiểu dữ liệu**: sinh từ OpenAPI (`openapi-typescript`) hay giữ viết tay? Đề xuất sinh, hooks vẫn viết tay.
4. **Gọi API**: đường dẫn tương đối qua reverse proxy (đề xuất) hay `NEXT_PUBLIC_API_URL`?
5. **Phòng học và blog**: giữ chức năng (đông cứng, giao diện theo thiết kế mới) hay ẩn khỏi menu cho đến khi phát triển? `meeting-room` là mô phỏng.
6. **Dictation**: giữ như tính năng độc lập chạy trên audio VSTEP (theo spec) — xác nhận.
7. **Link Claude Design** còn thiếu: cần để chốt danh sách màn hình, qua đó chốt phần `components/ui` nào giữ.
8. **Cổng chặn cho giai đoạn chuyển**: có cần bật sanitize + chặn `/admin` bằng guard tạm trước khi Better Auth xong không (3.1, 3.2)?

---

## 8. Cách tái lập số đo

```bash
cd frontend
bun install --frozen-lockfile
bunx tsc --noemit
bunx next lint
bun run build
bun audit
bun outdated
du -sb public && ls -lS public | head
grep -rn "dangerouslySetInnerHTML" src | grep -v "components/ui/minimal-tiptap"
```

---

## 9. Chưa kiểm chứng

- **Chưa chạy frontend với backend thật**: mọi nhận định về hành vi gọi API (đường dẫn presign sai, header "đăng nhập" với vai trò `Admin`, thiếu xử lý 401, thông điệp lỗi) suy ra từ đọc code, không phải từ lần chạy. Chỉ có hai điều đã kiểm chứng bằng bản build chạy được: `/flashcard/abc` → 500 `localStorage is not defined`; `/admin`, `/admin/users` trả 200 không cookie.
- **Chưa đo độ trễ** của Server Action trong `fetchWrapper`, chưa đo Core Web Vitals, chưa chạy Lighthouse/axe (không có kết luận accessibility tổng thể).
- **`bun audit` chưa tách runtime với dev-tooling**: 139 lỗ hổng là tổng, nhiều dòng thuộc gói công cụ (vd. `tar`). Chỉ các gói trực tiếp (`next`, `zod`, `sockjs-client`) đã được đối chiếu.
- **Chưa có link Claude Design** nên chưa biết bộ màn hình mới thay những gì; mục 4 giả định thay toàn bộ `app/**` và các component marketing.
- **Chưa đọc tài liệu RoleCue** (`UI-RULES.md`, `AGENTS.md`, `docs/interview-ws-protocol.md`); cấu trúc đích mục 5 dựa vào ghi chú của owner.
- **Chưa kiểm chứng sự thật backend ngoài các điểm đã trích**: ví dụ chưa chạy backend để thấy `correctAnswer` trong response (chỉ đọc `QuestionServiceImpl`/DTO), chưa chạy thử để xác nhận backend lưu và trả lại HTML blog nguyên văn (chỉ đọc `BlogServiceImpl` và grep `org.jsoup|Jsoup.` toàn `backend/src/main/java`: chỉ có ở `crawTest`).
- **Không build image Docker** (docker không thuộc phạm vi), không kiểm tra `buildspec`/deploy.
- Không đọc hết 300 file; đọc kỹ: layout gốc, `client-layout`, `lib/service` (auth, account, attempt, test/question, s3-upload, room phần đầu), 4 màn hình làm bài (reading đầy đủ, các file còn lại bằng so sánh và grep), trang kết quả, phòng chat. Trang admin, blog editor, dictation tạo đề, tiptap chỉ khảo sát bằng grep.
- Không chạy `next dev` hay thử giao diện trong trình duyệt.
