# BAND-64 — Kế hoạch triển khai màn hình bộ thẻ

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Owner đã duyệt spec và cho làm · 24/12/2026.** Làm thẳng trong một phiên, review cả nhánh một lần ở cuối.

**Goal:** Người học tạo bộ thẻ, thêm thẻ và ôn bằng bốn cách trên trình duyệt; không câu trả lời nào bị mất hay tính hai lần.

**Architecture:** Backend thêm mã riêng cho từng câu trả lời để gửi lại an toàn. Frontend thêm `features/vocabulary/`: mỗi màn một component, chung một hook cho lượt học và một hàng chờ gửi nằm trong `localStorage`. Mọi luật (xếp thẻ, đáp án nhiễu, so chữ gõ) là hàm thuần trong `utils/`.

**Tech Stack:** Java 25, Spring Boot 4, JPA, Flyway. Next.js 16, TanStack Query, React Hook Form, Zod, next-intl, motion, Vitest. Không thêm thư viện.

**Spec:** [2026-12-24-band-64-vocabulary-screens-design.md](../specs/2026-12-24-band-64-vocabulary-screens-design.md)

## Global Constraints

- Theo [backend/AGENTS.md](../../../backend/AGENTS.md) và [README frontend](../../../frontend/README.md). JPA, không native query. SQL nhiều dòng, từ khoá viết hoa. Không sửa V1, V2.
- Chữ thẻ chỉ hiện bằng văn bản của React. Mọi câu chữ có trong `vi.json` và `en.json`. Không file CSS mới.
- Giới hạn: 500 thẻ mỗi bộ, 100 câu mỗi gói, lượt 20 thẻ, `term` và chữ gõ 200 ký tự, `meaningVi` 1.000. Gửi sau 10 giây.
- Bước hợp đồng: `sh mvnw test -Dtest=OpenApiSpecTest -Dopenapi.write=true` trong `backend/`, `bun run api:types` trong `frontend/`, sửa Bruno, thêm mã lỗi vào `errors` của hai file ngôn ngữ, rồi `sh mvnw test -Dtest='ApiContractTest,OpenApiSpecTest'`.
- Mỗi commit backend chạy `sh mvnw spotless:apply` trước. Mỗi commit frontend qua `bun run lint`, `check-types`, `test`.

`V` là `backend/src/main/java/com/bandup/modules/vocabulary`, `T` là thư mục test tương ứng, `F` là `frontend/src/features/vocabulary`, `U` là `frontend/tests/unit/features/vocabulary`.

## Review Focus

- Server đã ghi nhưng phản hồi mất, trang gửi lại: chỉ tính một lần (Task 1, 3).
- Người khác đăng nhập trên cùng máy: không thấy, không gửi câu của người trước (Task 3).
- `CARDS_GONE` nhưng không kèm mã nào khớp: không được lặp vô hạn (Task 3).
- Thẻ bị xoá đúng lúc đang hỏi thẻ đó: lượt học đi tiếp, không trắng trang (Task 5).
- Lưu 500 thẻ, mất phản hồi, bấm lưu lần nữa: không ra 1.000 thẻ hay lỗi `DECK_FULL` (Task 4).

---

### Task 1: Gửi lại không tính hai lần

**Files:**
- Create: `backend/src/main/resources/db/migration/vocabulary/V3__answer_id.sql`
- Modify: `V/dto/request/ReviewItemsRequest.java`, `V/entity/ReviewLog.java`, `V/repository/ReviewLogRepository.java`, `V/exception/VocabularyError.java`, `V/service/impl/DeckServiceImpl.java`, `V/controller/DeckController.java`, `backend/src/test/java/com/bandup/database/BaselineSchemaTest.java`
- Test: `T/ReviewTest.java`

**Interfaces — Produces:** `ReviewRequest.answerId: UUID` bắt buộc. `409 CARDS_GONE` với `details.itemIds: UUID[]`.

- [ ] **Step 1: Test.** `countsAnAnswerOnce`: cùng gói gửi hai lần, và một mã lặp trong một gói, `reps` là 1, log một dòng, phản hồi vẫn có thẻ. `parallelResendsCountOnce`: 8 request cùng gói, `reps` là 1. `namesTheCardsThatAreGone`: gói có một thẻ đã xoá, một thẻ nhầm đã xoá và một thẻ của bộ khác, nhận 409 đúng ba mã, không ghi gì. `refusesABadBatch`: thiếu `answerId` nhận 400; các ca thẻ lạ chuyển sang test trên.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest=ReviewTest`, FAIL.**
- [ ] **Step 3: Migration và code.** Kiểm `makesSense` trước, thẻ thiếu sau. Câu đã ghi tra một lần cho cả gói dưới khoá dòng `deck`.

```sql
ALTER TABLE vocabulary.review_log
  ADD COLUMN answer_id uuid,
  ADD CONSTRAINT uq_review_log_review_state_id_answer_id UNIQUE (review_state_id, answer_id);
```

- [ ] **Step 4: Bước hợp đồng. Chạy lại test, PASS. Commit** `feat(vocabulary): count a resent answer once (BAND-64)`

### Task 2: Từ trên bìa và chữ được chuẩn hoá

**Files:**
- Create: `V/entity/DeckCover.java`
- Modify: `V/repository/VocabItemRepository.java`, `V/mapper/DeckMapper.java`, `V/dto/response/DeckSummaryResponse.java`, `V/dto/request/{VocabItemRequest,ListDecksRequest}.java`, `DeckServiceImpl`
- Test: `T/DeckTest.java`

**Interfaces — Produces:** `DeckSummaryResponse.coverTerm: string | null`.

- [ ] **Step 1: Test.** `showsTheFirstWord`: từ đầu tiên, xoá thẻ đầu thì sang từ kế, bộ trống `null`. `storesTextInOneForm`: tên bộ, từ, nghĩa ở dạng tách dấu có `U+200B` đọc lại ra dạng gộp, sạch; tìm bằng cả hai dạng đều thấy; emoji ghép bằng `U+200D` còn nguyên; từ chỉ gồm ký tự vô hình nhận 400.
- [ ] **Step 2: Viết code** trong `VocabItemRequest.strip()`, là chỗ mọi request đi qua. Bìa lấy bằng một truy vấn cho cả trang.
- [ ] **Step 3: Bước hợp đồng, `sh mvnw verify`, PASS. Commit** `feat(vocabulary): cover word and clean text for decks (BAND-64)`

### Task 3: Luật học và hàng chờ gửi

**Files:**
- Create trong `F/`: `api/decks.ts`, `utils/{text,progress,choices,round,answer-store}.ts`, `hooks/{use-decks,use-toast,use-answer-queue}.ts`
- Test: `U/{text,progress,choices,round,answer-store}.test.ts`, `U/use-answer-queue.test.tsx`

**Interfaces — Produces:**
- `plain(text): string`; `judge(typed, card, cards): 'right' | 'other' | 'wrong'`
- `statusOf(card, direction, pending): { status: 'new' | 'known' | 'forgotten'; at: string | null }`; `isKnown(card, pending)`
- `optionsFor(card, cards, direction, random?): Card[] | null` (bốn thẻ đã trộn, `null` khi không đủ); `askable(cards, direction): Card[]`
- `pickRound(cards, direction, pending, size = 20): Card[]`
- `answerStore(userId)`: `read(): PendingAnswer[]`, `add(deckId, answers)`, `replace`, `remove(keys)`, `subscribe`, `durable`. Một kho cho mỗi người trong cả tab, để chế độ chặn lưu trữ còn giữ được khi chuyển trang.
- `useAnswerQueue(): { pending, state: 'saved' | 'waiting' | 'saving' | 'offline' | 'failed' | 'refused', error, durable, add(deckId, answers), flush(), retry() }`

- [ ] **Step 1: Test cho từng hàm thuần** theo các bảng Q3, Q4, Q7 và mục "đáp án nhiễu" của spec.
- [ ] **Step 2: Test hàng chờ.** Gửi sau 10 giây; gói 100 câu, đúng thứ tự; mất mạng giữ rồi gửi khi `online`; 429 chờ đúng `retryAfter`; 401 giữ; 400 và 403 ngừng, `retry` gửi lại; 404 bỏ câu của bộ đó và báo một lần, bộ khác vẫn gửi; `CARDS_GONE` bỏ thẻ, bỏ thẻ nhầm, gửi phần còn lại; `CARDS_GONE` không khớp mã nào thì dừng; mở trang gửi câu còn sót của mọi bộ; câu của người khác không đụng; kho bị chặn thì chặn đóng tab.
- [ ] **Step 3: Viết code**, theo mẫu `practice/hooks/use-answers.ts` và `utils/pending-answers.ts`. **PASS. Commit** `feat(vocabulary): study rules and a queue that keeps answers (BAND-64)`

### Task 4: Danh sách bộ, trang bộ, thêm thẻ

**Files:**
- Create trong `F/`: `schemas/deck.ts`, `utils/paste.ts`, `components/{decks,deck-cover,deck-dialog,delete-dialog,deck-page,flip-card,mode-tiles,card-dialog,add-cards,leave-guard}.tsx`; `frontend/src/components/ui/layers.tsx`; ba trang trong `src/app/(identity)/(workspace)/(menu)/decks/`
- Modify: `workspace-sidebar.tsx`, `messages/{vi,en}.json`, `tests/smoke.ts`; chuyển `practice/components/list-state.tsx` sang `src/components/`
- Test: `U/{decks,deck-page,add-cards}.test.tsx`, `U/paste.test.ts`, `workspace-sidebar.test.tsx`

**Interfaces — Produces:** `FlipCard({ card, direction, flipped, onFlip })`; `useDirection()` đọc và ghi `?direction=` (`en-vi` mặc định, `vi-en`).

- [ ] **Step 1: Test.** Rỗng khác không khớp; tạo bộ xong sang trang thêm; sửa tên vẫn gửi mô tả; xoá phải hỏi, ghi số thẻ; sửa thẻ gửi đủ bảy trường; trạng thái có chữ; bộ trống không có cách học; bộ ba thẻ khoá trắc nghiệm kèm lý do; `<img onerror>` hiện thành chữ; dán hai cột; dòng thiếu báo đúng ô; quá 500 báo số thừa; mất phản hồi thì tải lại rồi coi là xong; mất cả hai lần thì lần bấm sau kiểm trước khi gửi.
- [ ] **Step 2: Viết code, PASS. Commit** `feat(vocabulary): deck list, deck page and adding cards (BAND-64)`

### Task 5: Bốn cách học

**Files:**
- Create trong `F/`: `hooks/{use-round,use-keys,use-answer-time}.ts`, `components/{study-frame,round-done,flip-round,choice-round,type-round,deck-test,option-button}.tsx`; `frontend/public/bu-celebrate.svg`; bốn trang trong `src/app/(identity)/(workspace)/decks/[id]/`
- Test: `U/{flip-round,choice-round,type-round,deck-test}.test.tsx`

**Interfaces — Consumes:** mọi thứ của Task 3, `FlipCard`. **Produces:** `useRound(deckId, cards, direction, queue)`: `{ card, step, done, total, again, grade(answer), next() }`.

- [ ] **Step 1: Test.** Đúng bảng `rating` của spec; sai thì quay lại cuối lượt; phím tắt, và phím số không chạy trong ô gõ; từ đồng nghĩa không ghi gì; phiên âm không lộ trước khi trả lời ở chiều Việt → Anh; thẻ biến mất giữa chừng; hết lượt; mất mạng vẫn học tiếp; kiểm tra bỏ trống thì hỏi, không gửi câu trống; nộp xong mới có đáp án; HTML ở cả bốn màn.
- [ ] **Step 2: Viết code, PASS. Commit** `feat(vocabulary): flip, choose, type and test (BAND-64)`

### Task 6: Riêng tư, tài liệu, chạy thật

- [ ] Sửa trang riêng tư hai ngôn ngữ, README frontend, `docs/architecture/database.md`, ADR-011, spec BAND-25.
- [ ] `sh mvnw verify`; `bun run lint && bun run check-types && bun run test && bun run build && bun run test:smoke`.
- [ ] Chạy bảng nghiệm thu của spec trên Chrome qua proxy ở vi và en. Đo bộ 500 thẻ. Ảnh vào `design/evidence/band-64/`.
- [ ] Review cả nhánh, dọn dẹp, mở PR tiếng Anh, chuyển In Review.
