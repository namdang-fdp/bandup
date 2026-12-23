# BAND-25 — Kế hoạch triển khai bộ thẻ và lưu kết quả ôn

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Owner đã duyệt · 24/12/2026.** Làm thẳng trong một phiên, review cả nhánh một lần ở cuối.

**Goal:** Người học quản lý bộ thẻ của riêng mình và kết quả ôn từng từ được lưu trên server.

**Architecture:** Một controller, một service, bốn entity trong module `vocabulary`, không chia mảng con. Mọi thao tác ghi trên một bộ khoá dòng `deck` trước. Xoá dựa vào `ON DELETE CASCADE` của database.

**Tech Stack:** Java 25, Spring Boot 4, JPA/Hibernate 7, MapStruct, Lombok, Flyway. Không thêm thư viện.

**Spec:** [2026-12-24-band-25-vocabulary-design.md](../specs/2026-12-24-band-25-vocabulary-design.md)

## Global Constraints

- Theo [backend/AGENTS.md](../../../backend/AGENTS.md): JPA, không native query, controller chỉ gọi service, có `@PreAuthorize("isAuthenticated()")` ở lớp. Lấy `AttemptController` và `AttemptServiceImpl` làm mẫu.
- Không sửa V1. Số bảng giữ nguyên (67 sau BAND-23). SQL nhiều dòng, từ khoá viết hoa.
- Giới hạn: 100 bộ mỗi người, 500 thẻ mỗi bộ, `title` 200, `description` 1.000, `term` 200, `meaningVi` 1.000, `partOfSpeech` 50, `ipa` 200, `exampleEn` và `exampleVi` 1.000, `typedAnswer` 200 ký tự, `collocations` 20 cụm mỗi cụm 200 ký tự, 100 lần trả lời mỗi request, `RateLimit("vocabulary-write", 60, 2000)`.
- Bộ của người khác trả 404 giống hệt ID lạ. Repository luôn tìm theo `ownerId`.
- Không trả `visibility`, `dueAt`, `stability`, `difficulty`. Không log nội dung thẻ và chữ người học gõ.
- Nhánh `feature/band-25-vocabulary`, một PR tiếng Anh. Mỗi commit qua được `sh mvnw verify`, chạy `sh mvnw spotless:apply` trước khi commit.
- **Bước hợp đồng** cho commit thêm route: viết `.bru` trong `bruno/vocabulary/` theo mẫu `bruno/practice/Start attempt.bru`, `seq` từ 60. Chạy `sh mvnw test -Dtest=OpenApiSpecTest -Dopenapi.write=true` trong `backend/`, `bun run api:types` trong `frontend/`, rồi `sh mvnw test -Dtest='ApiContractTest,OpenApiSpecTest'`, PASS. Thêm mã lỗi mới vào `errors` trong `frontend/messages/vi.json` và `en.json`.
- Lệnh `sh mvnw` chạy trong `backend/`. Worktree chưa cài thư viện frontend: chạy `bun install --frozen-lockfile` trong `frontend/` một lần trước Task 1.

Trong plan, `V` là `backend/src/main/java/com/bandup/modules/vocabulary`, `T` là `backend/src/test/java/com/bandup/modules/vocabulary`.

## Review Focus

- Xoá thẻ hoặc bộ đã ôn: phải xoá được, không để dòng mồ côi (Task 3).
- 8 request ôn cùng một từ: không lần nào bị tính sót (Task 3).
- Hai tab cùng thêm thẻ khi bộ gần đầy: không vượt 500 (Task 2).
- Tìm `100%` hoặc `a_b`: ký tự `%` và `_` là chữ thường, không phải ký tự đại diện. Tìm `môi trường` thấy `MÔI TRƯỜNG` (Task 1).
- Cùng một từ sai rồi đúng trong một lô: tính theo thứ tự gửi (Task 3).

---

### Task 1: Tạo, xem, sửa, xoá và liệt kê bộ thẻ

**Files:**
- Create: `backend/src/main/resources/db/migration/vocabulary/V2__answer_details_and_cascading_deletes.sql`
- Create trong `V/`: `entity/{Deck,VocabItem}.java`, `enumType/{DeckVisibility,VocabSource}.java`, `repository/{DeckRepository,VocabItemRepository}.java`, `dto/request/{CreateDeckRequest,UpdateDeckRequest,VocabItemRequest,ListDecksRequest}.java`, `dto/response/{DeckResponse,DeckSummaryResponse,VocabItemResponse}.java`, `mapper/DeckMapper.java`, `exception/VocabularyError.java`, `service/DeckService.java`, `service/impl/DeckServiceImpl.java`, `controller/DeckController.java`
- Modify: `backend/src/test/java/com/bandup/database/BaselineSchemaTest.java` (`vocabulary` có `1, 2`)
- Test: `T/DeckApiTestBase.java`, `T/DeckTest.java`

**Interfaces:**
- Consumes: `RateLimiter.check(RateLimit, Object)`, `BaseEntity`, `CatalogApiTestBase` (kế thừa để dùng lại Spring context đã có).
- Produces, `DeckService`:
  - `Page<DeckSummaryResponse> list(UUID actorId, ListDecksRequest request)`
  - `DeckResponse create(UUID actorId, CreateDeckRequest request)`, `get(UUID actorId, UUID deckId)`, `update(UUID actorId, UUID deckId, UpdateDeckRequest request)`
  - `void delete(UUID actorId, UUID deckId)`
- Produces, DTO:
  - `VocabItemRequest(String term, String meaningVi, String partOfSpeech, String ipa, String exampleEn, String exampleVi, List<String> collocations)`: cắt khoảng trắng hai đầu trong constructor, `@NotBlank` cho hai trường đầu, `@Size`, chặn NUL bằng `[^\\x00\\p{Cs}]*` như `SaveAnswersRequest`. Trường không bắt buộc mà trống thì thành `null`, `collocations` thiếu thì thành danh sách rỗng
  - `CreateDeckRequest(String title, String description, List<VocabItemRequest> items)`: `items` tối đa 500, thiếu thì thành danh sách rỗng
  - `UpdateDeckRequest(String title, String description)`
  - `ListDecksRequest(String query, Integer page, Integer size)`: mặc định `""`, 0, 20. `query` tối đa 200
  - `DeckResponse(UUID id, String title, String description, Instant createdAt, List<VocabItemResponse> items)`
  - `VocabItemResponse(UUID id, String term, String meaningVi, String partOfSpeech, String ipa, String exampleEn, String exampleVi, List<String> collocations)`. Bốn chuỗi giữa có thể null. Task 3 thêm `reviews`
  - `DeckSummaryResponse(UUID id, String title, String description, Instant createdAt, long itemCount)`. Task 3 thêm `knownCount`
- Produces, khác:
  - `DeckRepository`: `findByIdAndOwnerId`, `findLockedByIdAndOwnerId` (`PESSIMISTIC_WRITE`), `findByOwnerIdAndTitleContainingIgnoreCaseOrderByIdDesc(UUID, String, Pageable)`, `countByOwnerId`
  - `VocabItem.deck` là `@ManyToOne(LAZY)`. `Deck` không có danh sách thẻ, để xoá bộ không nạp thẻ
  - `VocabularyError`: `TOO_MANY_DECKS`, `DECK_FULL`, đều 409
  - `DeckApiTestBase extends CatalogApiTestBase`: `@BeforeEach` xoá `vocabulary.deck`. Có `DECKS = "/decks"`, `ObjectNode deck(String title, String... frontsAndBacks)`, `JsonNode created(String user, ObjectNode deck)`, `Reply call(String method, String user, String path, JsonNode body)`, `int rows(String table)`

- [ ] **Step 1: Viết `DeckTest`.**
  - `keepsWhatOldDecksDid`: bộ "Academic Word List" có ba thẻ `allocate / phân bổ`, `derive / bắt nguồn`, `decline / suy giảm`. Tạo nhận 201, đọc lại đủ ba thẻ đúng thứ tự. Sửa tên và mô tả, thẻ còn nguyên. Xoá, đọc lại 404, `rows("vocab_item")` là 0.
  - `keepsTheDetailsOfAWord`: thẻ `cut down on / cắt giảm` có đủ từ loại, phiên âm, ví dụ, bản dịch, ba cụm đi kèm. Đọc lại y nguyên. Thẻ chỉ có hai trường đầu, hoặc gửi các trường kia toàn khoảng trắng, đọc lại `null` và danh sách rỗng.
  - `keepsTheOrderOfALargeDeck`: tạo với 500 thẻ, đọc lại đúng thứ tự gửi.
  - `storesPrivateManualWords`: trong DB, `visibility` là `PRIVATE`, `source` là `MANUAL`, `owner_id` của bộ và thẻ là người tạo.
  - `listsMyDecksOnly`: hai người, mỗi người thấy bộ của mình, mới nhất trước, `itemCount` đúng kể cả bộ rỗng. `size=2` phân trang đúng, `meta.total` đúng. `size=101` nhận 400.
  - `searchesTheTitle`: `môi trường` thấy `MÔI TRƯỜNG`. `100%` chỉ thấy bộ có `100%`, `a_b` không thấy `axb`.
  - `strangersSeeNothing`: học viên khác, `reviewer` và người có role `ADMIN` gọi `GET`, `PUT`, `DELETE /decks/{id}`, body giống hệt khi gọi ID lạ, 404. Bộ không đổi. Ẩn danh 401 ở cả năm route.
  - `refusesBadText`: `title` trống, chỉ có khoảng trắng, 201 ký tự. `term` hoặc `meaningVi` thiếu, trống, 201 và 1.001 ký tự, chứa NUL. Từng trường không bắt buộc dài quá một ký tự, 21 cụm đi kèm, một cụm trống. 501 thẻ. Tất cả 400 và không để lại dòng nào.
  - `stopsAtAHundredDecks`: chèn 99 bộ bằng `jdbc`, tạo bộ thứ 100 được, bộ thứ 101 nhận `TOO_MANY_DECKS`. Người khác vẫn tạo được.
  - `limitsWrites`: tạo 80 lần liên tiếp, 60 lần đầu 201, có ít nhất một 429. Người khác không bị ảnh hưởng.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest='BaselineSchemaTest,DeckTest'`, FAIL.**
- [ ] **Step 3: Viết migration.** Đã chạy thử trên Postgres 18.

```sql
-- BAND-25: a learner lists their own decks, every answer keeps how it was given, and deleting a deck
-- or a word takes its review history along.

CREATE INDEX ix_deck_owner_id ON vocabulary.deck (owner_id);

ALTER TABLE vocabulary.vocab_item
  DROP CONSTRAINT fk_vocab_item_deck_id,
  ADD CONSTRAINT fk_vocab_item_deck_id
    FOREIGN KEY (deck_id) REFERENCES vocabulary.deck (id) ON DELETE CASCADE;

ALTER TABLE vocabulary.review_state
  DROP CONSTRAINT fk_review_state_vocab_item_id,
  ADD CONSTRAINT fk_review_state_vocab_item_id
    FOREIGN KEY (vocab_item_id) REFERENCES vocabulary.vocab_item (id) ON DELETE CASCADE;

ALTER TABLE vocabulary.review_log
  DROP CONSTRAINT fk_review_log_review_state_id,
  ADD CONSTRAINT fk_review_log_review_state_id
    FOREIGN KEY (review_state_id) REFERENCES vocabulary.review_state (id) ON DELETE CASCADE,
  ADD COLUMN activity text NOT NULL,
  ADD COLUMN confused_item_id uuid,
  ADD CONSTRAINT ck_review_log_activity CHECK (activity IN ('FLASHCARD', 'CHOICE', 'TYPING')),
  ADD CONSTRAINT fk_review_log_confused_item_id
    FOREIGN KEY (confused_item_id) REFERENCES vocabulary.vocab_item (id) ON DELETE SET NULL;

CREATE INDEX ix_review_log_confused_item_id ON vocabulary.review_log (confused_item_id);
```

- [ ] **Step 4: Viết code.** Đếm thẻ bằng một truy vấn JPQL gộp theo bộ cho cả trang, không đếm từng bộ. Thẻ sắp theo `id` (UUID v7). Kiểm giới hạn tốc độ trước, rồi mới đếm số bộ. Ghi `shortcut:` ở chỗ đếm bộ: vài request cùng lúc có thể vượt vài bộ.
- [ ] **Step 5: Bước hợp đồng** với `List decks.bru`, `Create deck.bru`, `Read deck.bru`, `Update deck.bru`, `Delete deck.bru`. Câu lỗi `TOO_MANY_DECKS`: "Bạn đã có 100 bộ thẻ. Xoá bớt một bộ rồi thử lại." / "You already have 100 decks. Delete one, then try again."
- [ ] **Step 6: Chạy lại lệnh ở Step 2 và `sh mvnw test -Dtest='ConstraintsTest,SchemaGuardsTest,DevSeedTest,Architecture*Test,ModulesTest'`, PASS. Commit** `feat(vocabulary): keep private word decks (BAND-25)`

### Task 2: Thêm, sửa, xoá từng thẻ

**Files:**
- Create: `V/dto/request/AddVocabItemsRequest.java`
- Modify: `DeckService`, `DeckServiceImpl`, `DeckController`, `VocabItemRepository`
- Test: `T/VocabItemTest.java`

**Interfaces:**
- Consumes: `DeckRepository.findLockedByIdAndOwnerId`, `VocabItemRequest`, `VocabItemResponse`, `DeckApiTestBase`.
- Produces:
  - `AddVocabItemsRequest(List<VocabItemRequest> items)`: 1–500 mục
  - `DeckService`: `List<VocabItemResponse> addItems(UUID actorId, UUID deckId, AddVocabItemsRequest request)`, `VocabItemResponse updateItem(UUID actorId, UUID deckId, UUID itemId, VocabItemRequest request)`, `void deleteItem(UUID actorId, UUID deckId, UUID itemId)`
  - `VocabItemRepository`: `Optional<VocabItem> findByIdAndDeckId(UUID id, UUID deckId)`, `long countByDeckId(UUID deckId)`

- [ ] **Step 1: Viết `VocabItemTest`.**
  - `addsEditsAndDeletes`: thêm hai thẻ vào bộ có một thẻ, nhận 201 và hai thẻ mới, đọc lại đủ ba đúng thứ tự. Sửa một thẻ có câu ví dụ mà không gửi câu ví dụ, ID giữ nguyên, câu ví dụ thành trống, hai thẻ kia không đổi. Xoá một thẻ, còn hai.
  - `strangersCannotTouchCards`: học viên khác, `reviewer`, admin gọi cả ba route, 404 giống hệt ID lạ, thẻ không đổi. Đây là lỗ hổng `createCard` của bản cũ. Ẩn danh 401.
  - `aCardBelongsToItsDeck`: sửa và xoá thẻ của bộ A qua đường dẫn bộ B của cùng một người, 404, thẻ còn nguyên.
  - `refusesABadBatch`: danh sách rỗng, `null` trong danh sách, một thẻ hợp lệ kèm một thẻ thiếu nghĩa. Tất cả 400, không thêm thẻ nào.
  - `stopsAtFiveHundredCards`: bộ có 499 thẻ, thêm hai nhận `DECK_FULL` và vẫn 499, thêm một được.
  - `parallelAddsKeepTheLimit`: bộ có 495 thẻ, 10 request cùng lúc mỗi request một thẻ. Đúng năm lần 201, năm lần `DECK_FULL`, còn 500 thẻ.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest=VocabItemTest`, FAIL.**
- [ ] **Step 3: Viết code.** Khoá bộ, kiểm giới hạn tốc độ, đếm thẻ, rồi ghi. `addItems` tính vào `vocabulary-write`, sửa và xoá thì không.
- [ ] **Step 4: Bước hợp đồng** với `Add deck items.bru`, `Update deck item.bru`, `Delete deck item.bru`. Câu lỗi `DECK_FULL`: "Một bộ có tối đa 500 thẻ. Hãy tạo thêm bộ mới." / "A deck holds up to 500 cards. Create another deck for the rest."
- [ ] **Step 5: Chạy `sh mvnw test -Dtest='com.bandup.modules.vocabulary.**,Architecture*Test,ModulesTest'`, PASS. Commit** `feat(vocabulary): edit single cards of a deck (BAND-25)`

### Task 3: Lưu kết quả ôn

**Files:**
- Create trong `V/`: `entity/{ReviewState,ReviewLog}.java`, `enumType/{ReviewActivity,ReviewDirection,ReviewRating,ReviewStatus}.java`, `policy/ReviewPolicy.java`, `repository/{ReviewStateRepository,ReviewLogRepository}.java`, `dto/request/ReviewItemsRequest.java`
- Modify: `VocabItem`, `DeckService`, `DeckServiceImpl`, `DeckController`, `DeckMapper`, `VocabItemRepository`, `VocabItemResponse`, `DeckSummaryResponse`
- Test: `T/policy/ReviewPolicyTest.java`, `T/ReviewTest.java`

**Interfaces:**
- Consumes: mọi thứ ở Task 1 và 2.
- Produces:
  - `ReviewActivity {FLASHCARD, CHOICE, TYPING}`, `ReviewDirection {EN_VI, VI_EN}`, `ReviewRating {AGAIN, HARD, GOOD, EASY}`, `ReviewStatus {NEW, LEARNING, REVIEW, RELEARNING}`
  - `VocabItem.states`: `@OneToMany(mappedBy = "item", cascade = PERSIST)`. Thẻ mới luôn có hai `ReviewState` ở `NEW`, một cho mỗi chiều
  - `ReviewPolicy.next(ReviewStatus current, ReviewRating rating): ReviewStatus`, hàm tĩnh. Không bao giờ trả `NEW`
  - `ReviewItemsRequest(List<Review> reviews)`: 1–100 mục, `Review(UUID itemId, ReviewDirection direction, ReviewActivity activity, ReviewRating rating, String typedAnswer, UUID confusedItemId, Integer durationMs, Instant answeredAt)`. Bốn trường đầu bắt buộc. `answeredAt` thêm sau review, xem spec. `typedAnswer` chỉ đi với `TYPING`, `confusedItemId` chỉ đi với `CHOICE` và `AGAIN` và khác `itemId`, `durationMs` không âm
  - `DeckService`: `List<VocabItemResponse> review(UUID actorId, UUID deckId, ReviewItemsRequest request)`, mỗi thẻ vừa ôn xuất hiện một lần, theo thứ tự trong bộ
  - `VocabItemResponse` thêm `List<Progress> reviews`, `Progress(ReviewDirection direction, ReviewStatus state, int reps, int lapses, Instant lastReviewedAt)`. Luôn có hai phần tử, `EN_VI` trước `VI_EN`. `lastReviewedAt` null khi chưa ôn
  - `DeckSummaryResponse` thêm `long knownCount`

- [ ] **Step 1: Viết `ReviewPolicyTest`, không cần Spring.** Kiểm đủ bảng trong spec: `NEW`, `LEARNING`, `REVIEW`, `RELEARNING` với cả bốn `rating`. `HARD`, `GOOD`, `EASY` luôn ra `REVIEW`.
- [ ] **Step 2: Viết `ReviewTest`.**
  - `newCardsAreNotReviewed`: thẻ thêm lúc tạo bộ và thẻ thêm sau đều có hai chiều ở `NEW`, `reps` 0, `lastReviewedAt` null.
  - `remembersEachDirection`: ôn `EN_VI` đúng, `VI_EN` sai. Đọc lại bộ thấy `REVIEW` và `LEARNING`, `reps` 1, `lapses` 0. Người học đọc từ phiên khác vẫn thấy.
  - `keepsHowEachAnswerWasGiven`: ba lần trả lời: gõ `comute` sai trong 4.200 ms, trắc nghiệm chọn nhầm thẻ khác, lật thẻ đúng. Ba dòng `review_log` có đúng `activity`, `typed_answer`, `confused_item_id`, `duration_ms`, phần không gửi thì trống. Xoá thẻ bị chọn nhầm, dòng lịch sử vẫn còn và `confused_item_id` về trống.
  - `forgettingCountsOnce`: đúng, sai, sai, đúng trên một chiều, gửi bốn request. Kết quả `REVIEW`, `reps` 4, `lapses` 1, bốn dòng `review_log` đúng thứ tự `rating`.
  - `appliesABatchInOrder`: một lô có cùng một từ `AGAIN` rồi `GOOD`, ra `REVIEW`, `reps` 2. Response có từ đó một lần.
  - `countsKnownWords`: bộ năm từ: chưa ôn, đúng một chiều, đúng cả hai chiều, đúng một chiều và sai chiều kia, từng thuộc rồi quên. `knownCount` là 2, `itemCount` là 5. Bộ rỗng và bộ chưa ôn có `knownCount` 0.
  - `editingKeepsTheHistory`: sửa thẻ đã ôn, `reviews` không đổi.
  - `deletesWhatWasReviewed`: ôn hai từ. Xoá từ thứ nhất, dòng trạng thái và lịch sử của nó mất, của từ thứ hai còn. Xoá bộ, `review_state` và `review_log` còn 0 dòng. Bộ khác đã ôn không đổi.
  - `parallelReviewsAllCount`: 8 request cùng lúc cho một từ và một chiều, tất cả 200. `reps` 8, 8 dòng `review_log`.
  - `refusesABadBatch`: từ của bộ khác cùng chủ, từ của người khác, ID lạ, `direction` hoặc `rating` sai hoặc thiếu, `activity` thiếu hoặc sai, `typedAnswer` đi với `FLASHCARD` hoặc dài 201 ký tự, `confusedItemId` đi với câu đúng, với `TYPING`, trùng `itemId` hoặc thuộc bộ khác, `durationMs` âm, danh sách rỗng, 101 mục. Mỗi lô có kèm một mục hợp lệ. Tất cả 400, không có dòng nào được ghi.
  - `strangersCannotReview`: học viên khác, `reviewer`, admin nhận 404 giống hệt ID lạ. Ẩn danh 401.
  - `hasNoScheduleYet`: response không có `dueAt`, `stability`, `difficulty`. Trong DB, sau khi ôn, `due_at` bằng `last_reviewed_at`.
- [ ] **Step 3: Chạy `sh mvnw test -Dtest='ReviewPolicyTest,ReviewTest'`, FAIL.**
- [ ] **Step 4: Viết code.**
  - `review` là một transaction: khoá bộ, kiểm giới hạn tốc độ, nạp các thẻ được gửi và các thẻ bị chọn nhầm, kèm `states` trong một truy vấn, thiếu thẻ nào thì `INVALID_REQUEST`, rồi áp dụng từng mục theo thứ tự. Đọc cả bộ cũng nạp `states` cùng thẻ, không nạp từng thẻ.
  - `ReviewLog` có ID riêng, không kế thừa `BaseEntity` vì bảng không có `created_at` và `updated_at`. Theo mẫu `ScoreResult`. `isCorrect` không khai báo vì `rating` đã cho biết.
  - `lapses` tăng khi `REVIEW` thành `RELEARNING`.
  - `due_at` ghi bằng giờ thêm thẻ, rồi giờ vừa ôn, kèm comment `shortcut: no schedule yet, every word is due at once; E1 replays review_log`.
  - `knownCount` lấy cùng truy vấn với `itemCount` của Task 1: từ có một `ReviewState` ở `REVIEW` và không có cái nào ở `LEARNING` hoặc `RELEARNING`. Logic này đã thử bằng SQL. Nếu JPQL không nhận `EXISTS` trong `CASE` thì tách thành hai truy vấn đếm.
- [ ] **Step 5: Bước hợp đồng** với `Review deck items.bru`.
- [ ] **Step 6: Chạy `sh mvnw test -Dtest='com.bandup.modules.vocabulary.**,Architecture*Test,ModulesTest'`, PASS. Commit** `feat(vocabulary): remember every review (BAND-25)`

### Task 4: Tài liệu và bàn giao

**Files:**
- Modify: `docs/audit/legacy-endpoints.md`, `docs/architecture/database.md`

- [ ] **Step 1: Cập nhật tài liệu.**
  - `legacy-endpoints.md`: điền 14 dòng của `CardController`, `DeckController`, `FlashCardController` theo bảng đối chiếu trong spec.
  - `database.md`: V2 của `vocabulary`, ba khoá ngoại `ON DELETE CASCADE` và một `ON DELETE SET NULL` là ngoại lệ, hai cột mới của `review_log`, và `due_at` chưa phải lịch ôn.
  - Kiểm link và đường dẫn. Commit `docs(vocabulary): record the deck port (BAND-25)`.
- [ ] **Step 2: Kiểm toàn bộ.**
  - `backend/`: `sh mvnw -B verify`
  - `frontend/`: `bun run check-types && bun run lint && bun run test`
  - Gốc repo: `git diff --check main...HEAD`, gitleaks
  - Chạy thật bằng Compose trên cổng 32500–32508: đăng nhập, tạo bộ, thêm thẻ, ôn sai rồi đúng, tải lại, sửa thẻ, xoá thẻ đã ôn, xoá bộ. Đăng nhập người thứ hai và thử mở bộ của người thứ nhất. Dừng và xoá container, volume đã tạo.
  - Nếu BAND-23 hoặc BAND-49 đã merge trước: rebase, giữ cả hai phía ở `BaselineSchemaTest` và `frontend/messages`, sinh lại `openapi.json` và `schema.d.ts`.
- [ ] **Step 3: Bàn giao.** Khi owner yêu cầu thì push lên `origin`, mở PR tiếng Anh, chuyển Kaneo sang In Review kèm bằng chứng. Owner merge.
