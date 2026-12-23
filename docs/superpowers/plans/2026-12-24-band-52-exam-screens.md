# BAND-52 — Kế hoạch triển khai màn hình luyện đề

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Đã duyệt · 24/12/2026.** Q1–Q6 trong spec đã chốt theo đề xuất. Làm thẳng trong một phiên, review cả nhánh ở cuối. Phần B làm ở task và PR riêng.

**Goal:** Người học chọn đề, làm Nghe, Đọc, Viết, nộp, xem kết quả và lịch sử trên web mà không mất câu trả lời.

**Architecture:** Chỉ sửa frontend. TanStack Query giữ bản của server, `localStorage` chỉ giữ câu chưa gửi, màn hình hiện bản server có câu chưa gửi đè lên. Trang làm bài và trang xem lại dùng chung khung phần thi, ô trả lời và dải số câu.

**Tech Stack:** Next 16.5.3, React 19.3.1, Tailwind 4, shadcn/Radix, TanStack Query 5, `motion` 15, next-intl, Vitest. Không thêm thư viện.

**Spec:** [2026-12-24-band-52-exam-screens-design.md](../specs/2026-12-24-band-52-exam-screens-design.md)

## Global Constraints

- Theo [frontend/README.md](../../../frontend/README.md). Không sửa `backend/`, `openapi.json`, `schema.d.ts`.
- Nhánh `feature/band-52-exam-screens`, một PR tiếng Anh. Commit tiếng Anh có `(BAND-52)`. Chỉ push lên `origin` khi owner cho phép, không merge.
- Mọi chữ nằm trong `messages/{vi,en}.json`, nhóm mới `practice`, khoá giống nhau. Không hứa tính năng chưa chạy. Điểm quy đổi luôn kèm "ước tính".
- Control lấy từ shadcn, icon từ Lucide, icon động ở thanh bên từ lucide-animated. Mỗi màn một file. Không viết file CSS mới, chỉ dùng token trong `globals.css`.
- Chữ trong đề chỉ hiện qua `components/markdown.tsx`. Bài viết của người học là chữ thuần.
- Trang làm bài không bao giờ gọi `GET /attempts/{id}/result`. Trang kết quả và xem lại có gọi, bài chưa nộp thì API trả 409.
- Vùng chạm tối thiểu 44px. Chuyển động 150 đến 250 ms, chỉ khi đổi trạng thái, tắt khi `prefers-reduced-motion`.
- Chữ trong fixture và đề mẫu tự viết, không chép từ đề thật.
- **Bước giao diện** cho mọi task có màn hình (4 đến 11, 13, 14): đọc `impeccable/reference/craft-floor.md` trước khi sửa. Đối chiếu ảnh trong spec. Xong thì chạy một lần `impeccable detect --json --changed`, và xem trang thật ở 360 và 1440 px. Token và quy tắc trong `design/system` thắng khi trái với skill.
- **Bước kiểm** cuối mỗi task: `bun run lint && bun run check-types && bun run test`, PASS.

Trong plan: `F` = `frontend/src/features/practice`, `U` = `frontend/tests/unit/features/practice`, `C` = `frontend/src/features/content`, `W` = `frontend/src/app/(identity)/(workspace)`, `M` = `W/(menu)`.

## Review Focus

- Tab thứ hai vừa gửi xong và xoá khoá trên máy: tab này phải hiện câu mới, không quay về câu cũ trong cache (Task 3).
- `GET` của bài chạy trước nhưng về sau một lần `PUT`: câu vừa lưu không bị lùi lại (Task 3).
- Hết giờ đúng lúc mất mạng: không nộp âm thầm, không báo "đã nộp", người học biết câu nào không được tính (Task 8).
- Link audio hết hạn khi đang tạm dừng ở giữa bài: bấm phát lại vẫn đúng giây, không tự phát khi người học chưa bấm (Task 6).
- Câu nhiều đáp án chọn đủ rồi muốn đổi: bỏ được lựa chọn cũ, các lựa chọn khác mở lại (Task 7).

---

## Phần A — PR của BAND-52

### Task 1: Đưa phần dùng chung ra khỏi `features/content`

**Files:**
- Move: `C/utils/exam-structure.ts` → `src/lib/exam/exam-structure.ts`. `C/components/test-labels.tsx` → `src/components/exam/exam-labels.tsx`, trừ `StatusBadge`, `isReturned` và `about` ở lại `C/components/test-labels.tsx`. `C/components/open-test.tsx` → `src/components/open-page.tsx`, đổi tên `OpenPage`. `C/components/media-player.tsx` → `src/components/exam/media-player.tsx`
- Create: `src/components/list-filters.tsx`, tách từ `C/components/test-list.tsx`
- Modify: mọi nơi import các file trên, `C/utils/test-form.ts`
- Move test: `tests/unit/features/content/exam-structure.test.ts` → `tests/unit/lib/exam/exam-structure.test.ts`
- Test: `tests/unit/components/list-filters.test.tsx`

**Interfaces:**
- Produces:
  - `exam-structure.ts` giữ các export cũ, kiểu lấy thẳng từ `schema.d.ts`. Thêm:
    - `choicesOf(type, own: OptionText[], shared: OptionText[]): OptionText[]` chuyển từ `test-form.ts`, `type OptionText = { key: string; text: string }`
    - `minutesOf(examCode, partCode): number`
    - `minWords(type: QuestionType): number | null`: `WRITING_LETTER` 120, `WRITING_ESSAY` 250, `WRITING_TASK1_ACADEMIC` và `WRITING_TASK1_GENERAL` 150, `WRITING_TASK2` 250
    - `slotsOf(type, points: number): number`: `MANY` là `Math.max(1, points)`, còn lại 1
  - `exam-labels.tsx`: `chip`, `skillLooks`, `kindLooks`, `IconTile`, `useExamText()` trả `{ part, date, time, scope }`
  - `OpenPage<Data>({ query, back, children })`
  - `list-filters.tsx`: `useListFilters()` trả `{ params, page, filter(changes: Record<string, string | undefined>), clear() }`, `SearchBar({ exam, allExams?: boolean })`, `Pager({ page, total, size })`

- [ ] **Step 1: Viết test.**
  - `exam-structure.test.ts` thêm: `slotsOf('MULTI_RESPONSE', 2) === 2`, `slotsOf('MCQ_SINGLE', 1) === 1`, `minutesOf('VSTEP', 'LISTENING_PART_2') === 13`, `minWords('MCQ_SINGLE') === null`, và bốn số từ ở trên.
  - `list-filters.test.tsx`: gõ tìm kiếm đổi URL sau 300 ms và xoá `page`. Đổi kỳ thi trong lúc đang chờ tìm kiếm thì giữ cả hai. `clear` xoá hết và làm trống ô tìm.
- [ ] **Step 2:** `bun run test exam-structure list-filters`. Expected: FAIL.
- [ ] **Step 3: Chuyển file.** Không đổi hành vi và khoá messages cũ.
- [ ] **Step 4:** Bước kiểm. Test cũ của `features/content` xanh, chỉ được sửa đường dẫn import. `grep -rn "features/content" src/components src/lib` không ra gì. Commit `refactor(frontend): share exam labels, structure and list filters (BAND-52)`.

### Task 2: Gọi API làm bài

**Files:**
- Create: `F/api/attempts.ts`, `F/hooks/use-attempts.ts`, `F/hooks/use-toast.ts`, `F/utils/scope.ts`
- Create: `U/fixtures.ts`, `U/render.tsx` (dùng lại `setup` của content, chuyển `setup` ra `tests/unit/render.tsx` và sửa import ở tám file test trong `tests/unit/features/content/`)
- Test: `U/scope.test.ts`, `U/attempts-api.test.ts`

**Interfaces:**
- Produces:
  - Kiểu từ `schema.d.ts`: `Attempt`, `AttemptSummary`, `AttemptStatus`, `Paper`, `PaperSection`, `PaperGroup`, `PaperQuestion`, `AttemptResult`, `ResultQuestion`, `Score`, `TestSummary`, `TestOverview`
  - `listTests(filter)`, `getTest(id)`, `startAttempt({ testId, sectionIds, timeLimitSeconds? })`, `listAttempts(filter)`, `getAttempt(id)`, `getPaper(id)`, `saveAnswers(id, answers: AnswerItem[])`, `submitAttempt(id)`, `getResult(id)`, `abandonAttempt(id)`
  - `serverNow(): number`: `Date.now()` cộng độ lệch lấy từ header `date` của `getAttempt` và `startAttempt`. Không có header thì độ lệch bằng 0
  - Khoá truy vấn: `['practice', 'tests', filter]`, `['practice', 'test', id]`, `['practice', 'attempts', filter]`, `attemptKey(id) = ['practice', 'attempt', id]`, `['practice', 'paper', id]`, `['practice', 'result', id]`
  - `usePaper(id)`: `staleTime: Infinity`, `refetchOnWindowFocus: false`, `refetchOnReconnect: false`, vì mỗi lần gọi lại đổi hết link audio
  - `useStart()`: tạo bài, đặt bài vào cache rồi chuyển tới `/attempts/{id}`
  - `scopeOf(examCode, partCodes: string[]): { skill: Skill; parts: string[]; whole: boolean }[]`, `whole` khi đủ phần theo `partsOf`

- [ ] **Step 1: Viết test.**
  - `scope.test.ts`: VSTEP bốn `READING_PASSAGE_*` ra `whole: true`. Chỉ `READING_PASSAGE_2` ra `whole: false`. Nghe đủ và Viết một bài ra hai phần tử theo thứ tự kỹ năng. Mã phần lạ không làm hỏng trang.
  - `attempts-api.test.ts`: header `date` sớm hơn máy 5 phút thì `serverNow()` lùi 5 phút, sai số dưới 1 giây. Thiếu header thì bằng `Date.now()`.
- [ ] **Step 2:** `bun run test practice`. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** Mỗi route một hàm, `client.method(...).then(unwrap)` như `C/api/tests.ts`.
- [ ] **Step 4:** Bước kiểm. Commit `feat(frontend): call the practice API (BAND-52)`.

### Task 3: Giữ và gửi câu trả lời *(Q3, Q4)*

**Files:**
- Create: `F/utils/pending-answers.ts`, `F/hooks/use-answers.ts`
- Test: `U/pending-answers.test.ts`, `U/use-answers.test.tsx`

**Interfaces:**
- Consumes: `saveAnswers`, `attemptKey`, `Attempt`
- Produces:
  - `type Answer = { choices: string[]; text: string; markedForReview: boolean }`
  - `pendingAnswers(userId: string, attemptId: string)` trả `{ durable: boolean; read(): Map<string, string>; write(questionId, answer: Answer): void; settle(sent: Map<string, string>): void; clear(): void; subscribe(listener: (change?: { questionId: string; removed: Answer }) => void): () => void }`. Khoá là `bandup.answer.<userId>.<attemptId>.<questionId>`, giá trị trong `read` là chuỗi JSON thô
  - `useAnswers(attempt: Attempt)` trả `{ answers: Map<string, Answer>; change(questionId, patch: Partial<Answer>): void; state: 'saved' | 'waiting' | 'saving' | 'offline' | 'failed' | 'expired' | 'closed'; savedAt: Date | null; unsent: string[]; error: unknown; flush(): Promise<boolean> }`. `flush` trả `true` khi không còn câu nào chưa gửi

- [ ] **Step 1: Viết test kho trên máy.**
  - `settle` chỉ xoá câu có chuỗi bằng đúng chuỗi đã gửi. Câu đổi trong lúc gửi còn nguyên.
  - `clear` chỉ xoá khoá của đúng người dùng và đúng bài.
  - `localStorage.setItem` ném lỗi: `durable` là `false`, `read` vẫn trả câu vừa ghi.
  - JSON hỏng trong khoá: bỏ qua câu đó, không ném lỗi.
- [ ] **Step 2: Viết test hook** với đồng hồ giả:
  - Đổi ba câu trong 1 giây gửi một lần, đúng ba câu, 1 giây sau lần đổi cuối.
  - Mở bài khi máy còn một câu chưa gửi: hiện câu trên máy, tự gửi câu đó.
  - Đổi câu trong lúc đang gửi: chữ mới còn nguyên, lượt sau gửi chữ mới.
  - Một `getAttempt` chạy trước `PUT` nhưng về sau: câu vừa lưu không bị lùi.
  - Sự kiện `storage` có giá trị mới: hiện câu của tab kia. Sự kiện xoá khoá: `oldValue` được ghi vào cache, câu không quay về bản cũ.
  - Lỗi mạng: `offline`, không gửi lặp dồn dập. Sự kiện `online` gửi ngay, không có sự kiện thì 15 giây thử lại. 503 cũng vậy, `state` là `failed`.
  - 429 có `retryAfter` 7: gửi lại sau 7 giây.
  - 401: câu còn trên máy. 400 và 403: `failed`, không tự gửi lại cho tới khi câu đó đổi.
  - 409 `ATTEMPT_EXPIRED`: `expired`, `unsent` có đúng các câu chưa gửi. 409 `ATTEMPT_CLOSED`: `closed`, xoá khoá, đọc lại bài.
  - 101 câu: hai lượt, 100 và 1.
  - `durable: false` và còn câu chưa gửi: `beforeunload` bị chặn. `durable: true`: không chặn. Rời trang thì gửi nốt.
- [ ] **Step 3:** `bun run test pending-answers use-answers`. Expected: FAIL.
- [ ] **Step 4: Cài đặt.** Đọc kho bằng `useSyncExternalStore`. Mỗi lượt gửi nằm trong `navigator.locks.request('bandup.attempt.<id>', …)`, và đọc kho **sau khi** có khoá để không gửi câu cũ. Trình duyệt không có `locks` thì gọi thẳng. Trước khi ghi phản hồi vào cache thì `cancelQueries(attemptKey(id))`. Ghi cache trước, `settle` sau. Gửi bằng `useMutation` để 401 kết thúc phiên như mọi nơi khác.
- [ ] **Step 5:** Bước kiểm. Commit `feat(frontend): keep answers until the server has them (BAND-52)`.

### Task 4: Danh sách đề và thanh bên

**Files:**
- Create: `M/practice/page.tsx`, `F/components/practice.tsx`, `F/components/abandon-button.tsx`, `src/components/ui/{book-text,history}.tsx` (lucide-animated, cùng kiểu handle với `user.tsx`, thiếu thì lấy icon gần nghĩa nhất)
- Modify: `features/identity/components/workspace-sidebar.tsx`, `frontend/tests/smoke.ts`, `messages/{vi,en}.json`, `frontend/README.md` (danh sách icon động)
- Test: `U/practice.test.tsx`, `workspace-sidebar.test.tsx`

**Interfaces:**
- Consumes: `useListFilters`, `SearchBar`, `Pager`, `listTests`, `listAttempts`
- Produces: `AbandonButton({ attempt: { id: string; testTitle: string } })`, hỏi lại rồi gọi `abandonAttempt`, xoá câu trên máy, làm mới `['practice', 'attempts']`

- [ ] **Step 1: Viết test.**
  - Kỳ thi lấy từ `profile.targetExam`. URL có `exam` thì theo URL. `exam=ALL` thì không lọc.
  - Tab Nghe gọi API với `skill=LISTENING`, link vào đề mang `?skill=LISTENING`.
  - Bài dở gần nhất hiện trên cùng với "Làm tiếp". Không có bài dở thì không có khối đó. Khối này lỗi thì danh sách đề vẫn hiện.
  - Bỏ bài cần xác nhận rồi mới gọi API.
  - Chưa có đề nào khác với không khớp bộ lọc. Lỗi 503 có nút thử lại.
  - Thanh bên: "Luyện đề", "Lịch sử làm bài" đứng đầu. Ở `/practice/x` mục "Luyện đề" có `aria-current`.
- [ ] **Step 2:** `bun run test practice workspace-sidebar`. Expected: FAIL.
- [ ] **Step 3: Cài đặt** theo ảnh 1. Smoke: `/practice` và `/attempts` cũng trả 307 khi chưa đăng nhập.
- [ ] **Step 4:** Bước giao diện, bước kiểm. Commit `feat(frontend): list published tests to practise (BAND-52)`.

### Task 5: Chọn phần và bắt đầu *(Q2)*

**Files:**
- Create: `M/practice/[testId]/page.tsx`, `F/components/practice-test.tsx`
- Test: `U/practice-test.test.tsx`

**Interfaces:**
- Consumes: `OpenPage`, `useStart`, `scopeOf`, `minutesOf`, `AbandonButton`

- [ ] **Step 1: Viết test.**
  - `?skill=READING` chọn sẵn mọi phần Đọc. Không có thì chọn kỹ năng đầu tiên. Phần Nói không hiện. Đề chỉ có Nói: không có nút bắt đầu, có câu giải thích.
  - Bỏ hết lựa chọn thì nút bắt đầu bị khoá và nói lý do.
  - Tính giờ tắt: request không có `timeLimitSeconds`. Bật: bằng tổng `durationSeconds` của phần đã chọn, phần thiếu thì `minutesOf × 60`.
  - Câu "có điểm quy đổi" chỉ hiện khi đề không phải `PART` và có một kỹ năng chọn đủ phần.
  - Bấm đúp chỉ tạo một bài. 409 `TEST_NOT_OPEN` hiện lý do và link về danh sách. 429 hiện số giây.
  - Có bài dở của đề này: "Làm tiếp" đứng trước. Các lần đã nộp có điểm và link kết quả.
- [ ] **Step 2:** `bun run test practice-test`. Expected: FAIL.
- [ ] **Step 3: Cài đặt** theo ảnh 2. Trên điện thoại, nút bắt đầu dính dưới đáy.
- [ ] **Step 4:** Bước giao diện, bước kiểm. Commit `feat(frontend): choose parts and start an attempt (BAND-52)`.

### Task 6: Trình phát audio

**Files:**
- Create: `src/components/exam/audio-player.tsx`
- Modify: `src/components/exam/media-player.tsx` (chuyển phần lấy link mới thành `useRenewedMedia` dùng chung)
- Test: `tests/unit/components/exam/audio-player.test.tsx`

**Interfaces:**
- Produces: `AudioPlayer({ url, label, renew, startAt?, onLeave? }: { url: string; label: string; renew: () => void; startAt?: number; onLeave?: (seconds: number) => void })`. `onLeave` nhận giây đang nghe khi trình phát bị gỡ khỏi trang. Dùng cho làm bài, xem lại và nghe chép

- [ ] **Step 1: Viết test** với `HTMLMediaElement` giả:
  - Phát, dừng, lùi 5 giây (không xuống dưới 0), kéo thanh tới giây 30, tốc độ 0,75, 1, 1,25.
  - Lỗi ở giây 72 khi đang phát: gọi `renew` một lần. `url` mới tới thì về giây 72, giữ tốc độ và phát tiếp.
  - Lỗi khi đang dừng: về đúng giây, không tự phát.
  - Lỗi lần hai trong 60 giây: hiện báo lỗi và nút thử lại, không gọi `renew` lặp.
  - Phát trình này thì trình khác đang phát bị dừng.
  - Nút và thanh kéo có nhãn, thời gian đọc được dạng "1 phút 12 giây".
  - Gỡ khỏi trang ở giây 40 gọi `onLeave(40)`. Mở lại với `startAt={40}` thì đứng ở giây 40, chưa phát.
- [ ] **Step 2:** `bun run test audio-player`. Expected: FAIL.
- [ ] **Step 3: Cài đặt** bằng thẻ `audio` ẩn, `Slider`, `Button`, `ToggleGroup`. Màn hẹp thì hai hàng như ảnh điện thoại thứ tư.
- [ ] **Step 4:** Bước giao diện, bước kiểm. Commit `feat(frontend): play exam audio and survive expired links (BAND-52)`.

### Task 7: Trang làm bài

**Files:**
- Create: `W/attempts/[id]/page.tsx`, `F/components/attempt.tsx`, `F/components/paper-section.tsx`, `F/components/answer-field.tsx`, `F/components/question-bar.tsx`, `F/utils/questions.ts`
- Test: `U/questions.test.ts`, `U/answer-field.test.tsx`, `U/attempt.test.tsx`

**Interfaces:**
- Consumes: `useAnswers`, `usePaper`, `AudioPlayer`, `MediaPlayer`, `Markdown`
- Produces:
  - `questionsOf(section: PaperSection): { id: string; label: string; numbers: number[]; group: PaperGroup; question: PaperQuestion }[]`, `label` là "12" hoặc "21–22"
  - `isAnswered(answer?: Answer): boolean`, `countWords(text: string): number`
  - `PaperSection({ section, renew, renderQuestion, header? })`: hai cột cho Đọc và Viết, một cột cho Nghe, hai tab trên điện thoại cho Đọc
  - `AnswerField({ group, question, value, onChange, disabled })`
  - `QuestionBar({ sections, current, looks, flagged?, onOpen, children? })`, `looks: Map<string, 'answered' | 'blank' | 'right' | 'wrong' | 'partly'>` và `flagged?: Set<string>`. Task 10 dùng lại

- [ ] **Step 1: Viết test hàm thuần.** Câu `MULTI_RESPONSE` 2 điểm số 21 ra nhãn "21–22". `countWords("It's a well-known  fact.\n")` là 4. Chỉ có khoảng trắng thì chưa trả lời.
- [ ] **Step 2: Viết test ô trả lời.**
  - Một đáp án: `radiogroup` có nhãn là câu hỏi, chọn B ra `choices: ['B']`, "Bỏ chọn" ra `[]`. Đúng/sai/không có ra `TRUE`, `FALSE`, `NOT_GIVEN`.
  - Nhiều đáp án 2 điểm: chọn đủ hai thì các ô còn lại `disabled`. Bỏ một thì mở lại.
  - Nối, và điền có ngân hàng từ: danh sách chọn, ra `choices` chứa **mã** lựa chọn (`B`), không phải chữ của nó. Điền không có ngân hàng từ: ô chữ, ra `text`.
  - Viết: tối đa 20.000 ký tự, đếm từ, nhắc số từ tối thiểu mà không chặn.
  - Lựa chọn và câu hỏi chứa `<img onerror>` và link `javascript:` không tạo phần tử nguy hiểm.
- [ ] **Step 3: Viết test trang.**
  - Chỉ phần đang mở nằm trong DOM. `?part=` giữ phần sau khi tải lại, giá trị lạ thì về phần đầu.
  - Đổi phần rồi quay lại: câu trả lời và chỗ đang nghe còn nguyên.
  - Bấm số câu ở phần khác: mở phần đó và đưa tiêu điểm vào câu.
  - Trạng thái lưu hiện đúng cho `saved`, `saving`, `offline` (kèm số câu), `failed`, trong vùng `aria-live="polite"`.
  - Nộp: hộp xác nhận ghi số câu trống và đã đánh dấu. `flush` trước, `submit` sau. `flush` trả `false` thì không gọi `submit`. Bấm đúp chỉ nộp một lần. Nộp xong xoá khoá trên máy và sang `/result`.
  - Bài `GRADED` hoặc `SUBMITTED` chuyển sang kết quả. `ABANDONED` hiện giải thích và nút làm lại. 404 hiện trang không tìm thấy.
  - Không có lời gọi `getResult` nào trong mọi trường hợp trên.
- [ ] **Step 4:** `bun run test questions answer-field attempt`. Expected: FAIL.
- [ ] **Step 5: Cài đặt** theo ảnh 3, 4, 5 và ba ảnh điện thoại sau. Đặt `scroll-padding` bằng chiều cao thanh trên và dải số câu. Đổi phần bằng cách ẩn phần cũ thì audio mất chỗ, nên trang giữ giây đang nghe theo mã file, qua `onLeave` và `startAt`. Nút nộp là `MorphButton`.
- [ ] **Step 6:** Bước giao diện, bước kiểm. Commit `feat(frontend): show a paper and its answer fields (BAND-52)` và `feat(frontend): take and submit an attempt (BAND-52)`.

### Task 8: Đồng hồ và hết giờ *(Q2, Q3)*

**Files:**
- Create: `F/hooks/use-countdown.ts`
- Modify: `F/components/attempt.tsx`
- Test: `U/use-countdown.test.tsx`, `U/attempt.test.tsx`

**Interfaces:**
- Consumes: `serverNow`, `useAnswers`
- Produces: `useCountdown(deadlineAt: string | null): { left: number | null; expired: boolean }`, `left` tính bằng giây

- [ ] **Step 1: Viết test.**
  - Đếm theo `serverNow()`. Tab ngủ 10 phút rồi mở lại thì hiện đúng giờ còn lại. `deadlineAt` null thì không có đồng hồ.
  - Còn 5 phút và 1 phút: mỗi mốc báo một lần. Mở bài khi còn 3 phút thì không báo mốc 5 phút.
  - Về 0 khi đang mở: khoá ô trả lời, `flush`, `submit` một lần, sang kết quả kèm toast "Hết giờ, bài đã được nộp".
  - Về 0 khi mất mạng: không gọi `submit`, hiện số câu chưa gửi. Có mạng trong 30 giây thì gửi rồi nộp. Quá 30 giây thì ghi các câu không được tính, nút "Nộp phần đã lưu" nộp được dù còn câu chưa gửi. Bài Viết chưa gửi có nút sao chép.
  - Mở bài đã quá hạn: không tự nộp, có số câu đã lưu và nút nộp.
- [ ] **Step 2:** `bun run test use-countdown attempt`. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** Đồng hồ là chữ số `font-mono tabular-nums`, không nằm trong `aria-live`. Chỉ hai mốc báo mới được đọc.
- [ ] **Step 4:** Bước giao diện, bước kiểm. Commit `feat(frontend): time an attempt and submit it when time is up (BAND-52)`.

### Task 9: Kết quả

**Files:**
- Create: `M/attempts/[id]/result/page.tsx`, `F/components/attempt-result.tsx`, `F/utils/marks.ts`
- Test: `U/marks.test.ts`, `U/attempt-result.test.tsx`

**Interfaces:**
- Consumes: `getResult`, `usePaper`, `questionsOf`, `useStart`
- Produces: `marksOf(paper, result): Map<string, 'right' | 'wrong' | 'partly' | 'blank' | 'ungraded'>`, `formatScore(score: Score, locale): string` ("7.0/10", band IELTS "6.5")

- [ ] **Step 1: Viết test.**
  - `marksOf`: bỏ trống và sai là hai loại khác nhau. `MULTI_RESPONSE` được 1 trên 2 là `partly`. Viết là `ungraded`.
  - `scaledScore` null: chỉ hiện "7/10 câu", không có chữ "ước tính". Có thì luôn kèm "ước tính". Không có chữ B1, B2, C1.
  - Chỉ có bài Viết: ghi "được lưu lại, chưa chấm điểm", không hiện 0 điểm.
  - "Làm lại" gửi đúng `sectionIds` cũ, và `timeLimitSeconds` bằng `deadlineAt - startedAt` khi bài cũ có giờ. 409 `TEST_NOT_OPEN` hiện lý do.
  - 409 `ATTEMPT_NOT_SUBMITTED` chuyển về trang làm bài. Đúng hết thì nút chính là "Xem lại bài".
- [ ] **Step 2:** `bun run test marks attempt-result`. Expected: FAIL.
- [ ] **Step 3: Cài đặt** theo ảnh 6. Tên đề lấy từ `paper.title`. Ô số câu là link sang `/review?part=…#câu`, tên đọc được gồm số và kết quả.
- [ ] **Step 4:** Bước giao diện, bước kiểm. Commit `feat(frontend): show the result of an attempt (BAND-52)`.

### Task 10: Xem lại từng câu

**Files:**
- Create: `W/attempts/[id]/review/page.tsx`, `F/components/attempt-review.tsx`, `F/components/answer-review.tsx`
- Test: `U/attempt-review.test.tsx`

**Interfaces:**
- Consumes: `PaperSection`, `QuestionBar`, `marksOf`, `choicesOf`
- Produces: `AnswerReview({ group, question, result, locale })`

- [ ] **Step 1: Viết test.**
  - Lựa chọn sai có chữ "Bạn chọn", đáp án có chữ "Đáp án đúng", không chỉ có màu. Câu điền hiện mọi cách viết được chấp nhận. Bỏ trống ghi "Bạn bỏ trống câu này".
  - Lời giải theo `profile.explanationLocale`, đổi được, thiếu bản này hiện bản kia, thiếu cả hai thì không có khung lời giải.
  - "Chưa đúng" bỏ câu đúng, giữ `partly` và bỏ trống. Phần không còn câu nào ghi rõ. Câu trước, câu sau đi qua các phần theo bộ lọc.
  - Transcript của phần và của nhóm gập sẵn. Bài Viết hiện chữ thuần: `<b>` là chữ.
  - Link audio hết hạn thì lấy link mới bằng `getPaper`.
- [ ] **Step 2:** `bun run test attempt-review`. Expected: FAIL.
- [ ] **Step 3: Cài đặt** theo ảnh 7.
- [ ] **Step 4:** Bước giao diện, bước kiểm. Commit `feat(frontend): review answers after submitting (BAND-52)`.

### Task 11: Lịch sử

**Files:**
- Create: `M/attempts/page.tsx`, `F/components/attempt-history.tsx`
- Test: `U/attempt-history.test.tsx`

**Interfaces:**
- Consumes: `useListFilters`, `Pager`, `scopeOf`, `formatScore`, `AbandonButton`

- [ ] **Step 1: Viết test.** Nhóm hôm nay, tuần này (từ thứ Hai), rồi từng tháng, tính theo giờ của trình duyệt. Trạng thái gửi `IN_PROGRESS`, `GRADED`, `SUBMITTED`. Bài đã bỏ có nhãn, không có nút xem lại. Đủ phần ghi "Đọc", lẻ phần ghi "Đọc, Bài 2". Chưa có bài nào thì có link sang danh sách đề, khác với không khớp bộ lọc. Phân trang 20.
- [ ] **Step 2:** `bun run test attempt-history`. Expected: FAIL.
- [ ] **Step 3: Cài đặt** theo ảnh 8. Bài đang làm mở `/attempts/{id}`, bài đã nộp mở `/result`.
- [ ] **Step 4:** Bước giao diện, bước kiểm. Commit `feat(frontend): list past attempts (BAND-52)`.

### Task 12: Đề mẫu, nghiệm thu và tài liệu *(Q5)*

**Files:**
- Create: `docs/samples/band-52/{vstep-listening-1,vstep-reading-1,vstep-writing-1,ielts-listening-1,ielts-reading-1}.json`, `docs/samples/band-52/README.md` (tác giả, cách nhập, cách tạo audio)
- Create: `frontend/tests/unit/features/content/samples.test.ts`, `design/evidence/band-52/*.png`
- Modify: `frontend/README.md` (mục "Taking a test", cây thư mục chung), `design/coverage.md`, `docs/adr/011-web.md` (cách giữ câu trả lời)

- [ ] **Step 1: Viết đề và test.** `samples.test.ts`: năm file qua `importSchema`, đủ số câu tính theo số thứ tự (8, 10, 1, 10, 13), đề IELTS Đọc có ít nhất năm dạng câu gồm `MULTI_RESPONSE`, nối và điền. Câu Nghe và Đọc nào cũng có lời giải tiếng Việt, đề Nghe có transcript. Audio của hai đề Nghe tạo từ transcript bằng `synthesize` trong `ai-service/src/bandup_ai/azure_speech.py`, một lần. Owner đã đồng ý gọi dịch vụ có phí này. Không commit file âm thanh.
- [ ] **Step 2: Dựng stack** ở cổng 35200–35208 bằng `.env` có sẵn, `ADMIN_MFA_REQUIRED=false` chỉ trong môi trường local. Tạo bốn tài khoản qua màn đăng ký và Mailpit: người đăng, người duyệt, hai người học. Nhập năm đề mẫu, một đề chứa payload độc hại, hai đề `SKILL` (Đọc VSTEP 40 câu, Nghe IELTS 40 câu) với câu giả. Audio local tạo bằng `ffmpeg`.
- [ ] **Step 3: Luồng chính** trên Chrome qua proxy: chọn, làm, tải lại, làm tiếp, nộp, kết quả, xem lại, lịch sử. Một lượt VSTEP tiếng Việt, một lượt IELTS tiếng Anh. Kiểm header `Date` có tới trình duyệt không, ghi kết quả vào PR.
- [ ] **Step 4: Kiểm lộ đáp án.** Lưu mọi phản hồi XHR và HTML trước khi nộp. Dò `answers"`, `explanation`, `transcript`, `correct` và một câu lời giải có thật. `answers` của người học được phép có, đáp án thì không. Người học thứ hai mở ba đường dẫn của bài: 404. Đề độc hại: không có request ra ngoài, không lỗi console.
- [ ] **Step 5: Kiểm mất câu.** Ngắt mạng, trả lời ba câu, đóng tab, có mạng, mở lại: server có đủ ba câu. Hai tab trả lời hai câu khác nhau và cùng một câu. Xoá cookie phiên giữa bài, đăng nhập lại, làm tiếp từ `/practice`. Hết giờ khi có mạng, và khi mất mạng quá 30 giây. Sửa hỏng URL audio đang phát rồi tua.
- [ ] **Step 6: Bàn phím và kích thước.** Làm và nộp một bài chỉ bằng bàn phím. Chụp ở 360 và 1440 px. Chạy `design-taste-frontend/scripts/inspect.mjs --app` trên sáu màn, sửa lỗi không trái với `design/system`. Đo độ trễ gõ với đề 40 câu khi CPU chậm 4 lần.
- [ ] **Step 7:** `bun run lint && bun run check-types && bun run test && bun run build && bun run test:smoke`. Tất cả PASS.
- [ ] **Step 8:** Cập nhật tài liệu, kiểm link. Commit `docs(practice): record the exam screens and sample tests (BAND-52)`. Dừng stack, xoá volume, image và profile Chrome tạo cho việc thử.
- [ ] **Step 9:** Khi owner cho phép: push lên `origin`, mở PR tiếng Anh, chuyển Kaneo sang In Review kèm tóm tắt.

---

## Phần B — Nghe chép, task và PR riêng *(Q1)*

Làm sau khi Phần A merge, trên nhánh và task Kaneo mới. Owner chọn làm chung thì hai task này chen vào trước Task 12.

### Task 13: Danh sách nghe chép

**Files:**
- Create: `M/dictation/page.tsx`, `F/components/dictation-list.tsx`, `F/api/dictations.ts`, `src/components/ui/ear.tsx`
- Modify: `workspace-sidebar.tsx`, `tests/smoke.ts`
- Test: `U/dictation-list.test.tsx`

**Interfaces:**
- Consumes: `useListFilters`, `SearchBar`, `listTests({ skill: 'LISTENING' })`
- Produces: `listClips(testId)`, `getClip(testId, clipId)`, `checkSentence(testId, clipId, index, text)`

- [ ] **Step 1: Viết test.** Mở một đề mới gọi `listClips`. Hai đoạn cùng phần ghi "Phần 1, đoạn 1", "Phần 1, đoạn 2". Nút là "Bắt đầu", "Chép tiếp", "Chép lại" theo `triedCount`. Đề không có đoạn nào ghi rõ. `TEST_NOT_OPEN` hiện lý do ngay trong dòng.
- [ ] **Step 2:** `bun run test dictation-list`. Expected: FAIL.
- [ ] **Step 3: Cài đặt** theo ảnh nghe chép bên trái, dùng `Accordion`.
- [ ] **Step 4:** Bước giao diện, bước kiểm. Commit `feat(frontend): list dictation clips`.

### Task 14: Chép từng câu

**Files:**
- Create: `W/dictation/[testId]/[clipId]/page.tsx`, `F/components/dictation.tsx`
- Test: `U/dictation.test.tsx`

**Interfaces:**
- Consumes: `AudioPlayer`, `getClip`, `checkSentence`

- [ ] **Step 1: Viết test.** Mở vào câu chưa chép đầu tiên, chép hết thì vào câu 1 kèm tổng kết. Enter kiểm, Shift+Enter không xuống dòng. `CORRECT`, `WRONG`, `MISSING`, `EXTRA` khác nhau bằng chữ gạch, nền và nhãn đọc được. "Xem đáp án" gửi chữ trống sau khi xác nhận. Lỗi mạng giữ chữ đang gõ. Đổi câu không dừng audio. Đoạn có hai file audio thì có hai trình phát. Link hết hạn thì gọi lại `getClip`.
- [ ] **Step 2:** `bun run test dictation`. Expected: FAIL.
- [ ] **Step 3: Cài đặt** theo ảnh nghe chép bên phải.
- [ ] **Step 4:** Bước giao diện, bước kiểm. Chạy thật trên trình duyệt: chép hai câu, tải lại, còn nguyên tiến độ. Commit `feat(frontend): practise dictation sentence by sentence`.

---

## Tiêu chí Kaneo và nơi chứng minh

| Tiêu chí | Task |
|---|---|
| Danh sách, chi tiết, chọn phần, bắt đầu, làm tiếp, bỏ | 4, 5 |
| Làm Nghe, Đọc, Viết, tự lưu, tải lại không mất | 3, 6, 7, 8 |
| Nộp, kết quả, xem lại, lịch sử | 7, 9, 10, 11 |
| Nghe chép | 13, 14 |
| Mất mạng, hai tab, link hết hạn | 3, 6, 8, 12 |
| Luồng đủ hai kỳ thi, vi và en | 12 (bước 3) |
| Không lộ đáp án, không mở được bài người khác | 7, 12 (bước 4) |
| Payload độc hại | 7, 10, 12 (bước 4) |
| Trạng thái 401, 403, 404, 409, 422, 429, 503 | 3, 4, 5, 7, 9, 12 |
| Bàn phím, điện thoại | 6, 7, 12 (bước 6) |
