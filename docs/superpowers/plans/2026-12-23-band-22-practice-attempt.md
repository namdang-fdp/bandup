# BAND-22 — Kế hoạch triển khai làm bài và chấm Nghe/Đọc

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Đã duyệt · 23/12/2026.** Theo các quyết định Q1–Q7 trong spec. Commit tách theo ý nghĩa: một task có thể ra nhiều commit, tên commit ở cuối task chỉ là gợi ý.

**Goal:** Người học làm đề đã xuất bản, tự lưu, nộp, có điểm Nghe/Đọc theo từng kỳ thi, và nghe chép có lưu tiến độ.

**Architecture:** `content` mở `ContentApi`. `practice.attempt` giữ bài và khoá dòng. `practice.scoring` so đáp án, quy điểm và ghi `score_result` trong transaction nộp bài. `practice.dictation` đứng riêng, không tạo bài làm.

**Tech Stack:** Java 25, Spring Boot 4, JPA/Hibernate 7, MapStruct, Lombok, Flyway. Không thêm thư viện.

**Spec:** [2026-12-23-band-22-practice-attempt-design.md](../specs/2026-12-23-band-22-practice-attempt-design.md)

## Global Constraints

- Theo [backend/AGENTS.md](../../../backend/AGENTS.md): JPA, không native query, controller chỉ chạm service interface và `dto` của `practice`. Controller không được chạm `content.api.dto`.
- Không sửa V1. Số bảng: 63, thành 64 từ Task 5. SQL nhiều dòng, từ khoá viết hoa.
- Fixture dùng chữ tự đặt. Không log câu trả lời, đáp án, transcript.
- Điểm dùng `BigDecimal`, làm tròn `RoundingMode.HALF_UP`. Không dùng `double`.
- Nhánh `feature/band-22-practice-attempt`, một PR tiếng Anh. Mỗi commit qua được `sh mvnw verify`, chạy `sh mvnw spotless:apply` trước khi commit.
- **Bước hợp đồng** cho commit thêm route: viết `.bru` trong `bruno/practice/` theo mẫu `bruno/content/Submit test.bru`, chạy `sh mvnw test -Dtest=OpenApiSpecTest -Dopenapi.write=true` trong `backend/`, `bun run api:types` trong `frontend/`, rồi `sh mvnw test -Dtest='ApiContractTest,OpenApiSpecTest'`, PASS. Thêm mã lỗi mới vào `frontend/messages/vi.json` và `en.json`.
- Lệnh `sh mvnw` chạy trong `backend/`.

Trong plan, `J` là `backend/src/main/java/com/bandup/modules`, `T` là `backend/src/test/java/com/bandup/modules`, `P` là `practice`.

## Review Focus

- Lần lưu đến đúng lúc nộp: không lọt vào bài đã chấm (Task 4).
- 8 lần nộp cùng lúc: một kết quả, một event (Task 4).
- Đoán ID bài người khác: 404 giống hệt ID lạ ở mọi route (Task 3, 4).
- Transcript và đáp án không xuất hiện trước khi nộp (Task 1, 3).
- Trung bình 3.75, 5.75, 8.25 lên đúng bậc (Task 2).

---

### Task 1: ContentApi

**Files:**
- Create: `J/content/api/ContentApi.java`, `J/content/api/dto/{TestOutline,TestPaper,TestKey,AudioClip}.java`, `J/content/catalog/service/impl/ContentApiServiceImpl.java`
- Delete: `J/content/catalog/dto/response/TestPaperResponse.java` (chuyển thành `TestPaper`, giữ các trường và `@Schema(name)`)
- Modify: `J/content/catalog/service/TestCatalogService.java` và `impl` (bỏ `paper`), `J/content/catalog/mapper/TestMapper.java`, `T/content/catalog/{TestCatalogTest,TestPublishingTest}.java` nếu gọi `paper`
- Test: `T/content/api/ContentApiTest.java`

**Interfaces:**
- Produces, `ContentApi`. Mọi hàm chỉ thấy đề `PUBLISHED` và `ARCHIVED`, còn lại ném `NOT_FOUND`:
  - `TestOutline outline(UUID testId)`: `(UUID id, String examCode, String kind, boolean open, List<Section> sections)`, `open` là đang `PUBLISHED`. `Section(UUID id, String skill, String partCode, List<UUID> questionIds)`
  - `TestPaper paper(UUID testId, Set<UUID> sectionIds)`
  - `TestKey key(UUID testId)`: `Section(UUID id, String transcript, List<Group> groups)`, `Group(UUID id, String transcript, List<Question> questions)`, `Question(UUID id, String shape, List<String> answers, BigDecimal points, String explanationVi, String explanationEn)`
  - `Map<UUID, String> titles(Collection<UUID> testIds)`
  - `List<AudioClip> clips(UUID testId)`: `(UUID id, String partCode, String title, String transcript, List<String> audioUrls)`

- [ ] **Step 1: Viết `ContentApiTest`** (kế thừa `CatalogApiTestBase`):
  - `paperHasOnlyTheChosenSections`: chọn hai trong bốn phần Đọc, đúng hai phần, đúng thứ tự. ID phần của đề khác không sinh thêm gì.
  - `paperKeepsSecrets`: chuyển test `SECRET-` của `paper()` từ `TestCatalogTest` sang.
  - `keyCarriesWhatGradingNeeds`: đủ câu, `shape` và `points` đúng cho đề IELTS có đủ bốn dạng.
  - `draftsDoNotExist`: `DRAFT`, `IN_REVIEW` và ID lạ ném `NOT_FOUND` ở mọi hàm theo ID, và vắng trong `titles`.
  - `archivedStaysReadable`: `open` là `false`, `paper` và `key` vẫn đọc được.
  - `clipsFollowTheAudio`: audio ở phần ra một đoạn, dùng transcript của phần, thiếu thì nối transcript các nhóm. Audio ở nhóm ra mỗi nhóm một đoạn. Thiếu transcript thì không có đoạn. Bỏ qua phần không phải Nghe.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest=ContentApiTest`, FAIL.**
- [ ] **Step 3: Viết code.** Hậu tố lớp là `ServiceImpl` vì luật tên bắt buộc. Các trường `practice` phải đọc là `String`. `TestPaper` giữ enum của `catalog` để OpenAPI có đủ giá trị, vì `practice` chỉ chuyển tiếp nó. Nếu `ModulesTest` hoặc `ArchitectureRulesTest` từ chối thì đổi sang `String` kèm `allowableValues`. Chỉ ký URL cho phần được chọn.
- [ ] **Step 4: Chạy `sh mvnw test -Dtest='com.bandup.modules.content.**,Architecture*Test,ModulesTest'`, PASS. Commit** `feat(content): open the content API to practice (BAND-22)`

### Task 2: Luật chấm và quy điểm

**Files:**
- Create: `J/P/policy/TextPolicy.java`, `J/P/enumType/{ExamCode,Skill}.java`
- Create trong `J/P/scoring/`: `policy/{AnswerMatchPolicy,ScoringPolicy,IeltsScoringPolicy,VstepScoringPolicy}.java`, `enumType/ScoreScale.java`
- Test: `T/P/scoring/policy/{AnswerMatchPolicyTest,ScoringPolicyTest}.java`

**Interfaces:**
- Produces:
  - `TextPolicy.normalize(String): String`, hàm tĩnh, dùng chung cho chấm và nghe chép
  - `AnswerMatchPolicy.points(String shape, List<String> key, BigDecimal max, List<String> choices, String text): BigDecimal`, hàm tĩnh. `OPEN` trả `null`
  - `ScoringPolicy`: `ExamCode examCode()`, `String code()`, `ScoreScale scale()`, `BigDecimal scaled(Skill skill, BigDecimal raw, BigDecimal max)`, `BigDecimal overall(List<BigDecimal> skills)`, `String level(BigDecimal overall)` (null với IELTS và khi dưới 4.0)

- [ ] **Step 1: Viết test, không cần Spring.**
  - `AnswerMatchPolicyTest`: bảng cặp theo quy tắc của bản cũ (`" The  Library "` với `the library`, `1,000` với `1000`, `co-operate` với `cooperate`). Ba chỗ sửa: `3.5` khác `35`, `café` bằng `cafe`, `"?!"` không khớp gì. Chọn hai đáp án cho câu chọn một thì 0 điểm. `MULTI_RESPONSE`: đúng một trong hai được 1, đúng cả hai được 2, chọn ba được 0, gửi trùng một đáp án hai lần chỉ được 1.
  - `ScoringPolicyTest.ieltsListeningKeepsTheOldTable`: chép bảng của `IeltsAnswerServiceImpl.calculateBandScore` vào test, so mọi điểm 0–40.
  - `ScoringPolicyTest.ieltsReadingMeetsThePublishedAnchors`: 15, 23, 30, 35 ra 5, 6, 7, 8. Kiểm hai phía của mọi mốc trong bảng của spec.
  - `ScoringPolicyTest.vstepRoundsToHalves`: 19/35 là 5.5, 21/35 là 6.0, 17/40 là 4.5, 28/40 là 7.0. Quét 0–35 và 0–40: bội của 0.5, không giảm.
  - `ScoringPolicyTest.vstepLevels`: đưa bốn điểm kỹ năng có trung bình 3.75, 5.75, 8.25, ra 4.0 B1, 6.0 B2, 8.5 C1. Làm tròn 3.74, 5.74, 8.24 ra 3.5 không bậc, 5.5 B1, 8.0 B2.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest='AnswerMatchPolicyTest,ScoringPolicyTest'`, FAIL.**
- [ ] **Step 3: Viết code.** Làm tròn tới 0.5: nhân 2, làm tròn `HALF_UP` về số nguyên, chia 2. Tính `raw × 20 / max` trong một phép chia để không làm tròn hai lần. Hai bảng IELTS là `NavigableMap`, tra bằng `floorEntry`.
- [ ] **Step 4: Chạy lại lệnh ở Step 2 và `Architecture*Test`, PASS. Commit** `feat(practice): add versioned IELTS and VSTEP scoring (BAND-22)`

### Task 3: Bắt đầu, lưu và làm tiếp

**Files:**
- Create: `backend/src/main/resources/db/migration/practice/V2__history_index_and_raw_scores.sql`
- Create trong `J/P/attempt/`: `entity/{Attempt,AttemptSection,Answer,AnswerContent}.java`, `enumType/{AttemptMode,AttemptStatus,SectionStatus}.java`, `repository/{AttemptRepository,AnswerRepository}.java`, `dto/request/{StartAttemptRequest,SaveAnswersRequest}.java`, `dto/response/{AttemptResponse,AttemptPaperResponse}.java`, `mapper/AttemptMapper.java`, `exception/AttemptError.java`, `service/AttemptService.java`, `service/impl/AttemptServiceImpl.java`, `controller/AttemptController.java`
- Modify: `backend/src/test/java/com/bandup/database/BaselineSchemaTest.java` (`practice` có `1, 2`)
- Test: `T/P/PracticeApiTestBase.java`, `T/P/attempt/AttemptTest.java`

**Interfaces:**
- Consumes: `ContentApi.outline`, `paper`. `RateLimiter.check(RateLimit, UUID)`.
- Produces, `AttemptService`:
  - `AttemptResponse start(UUID actorId, StartAttemptRequest)`, `get(UUID actorId, UUID attemptId)`, `AttemptPaperResponse paper(...)`, `AttemptResponse save(..., SaveAnswersRequest)`, `void abandon(...)`
  - `StartAttemptRequest(UUID testId, List<UUID> sectionIds, Integer timeLimitSeconds)`: 1–20 phần, giới hạn 60–86.400 giây hoặc null
  - `SaveAnswersRequest(List<Item> answers)`: 1–100 mục, `Item(UUID questionId, List<String> choices, String text, boolean markedForReview)`, tối đa 12 `choices`, `text` tối đa 20.000 ký tự, chặn NUL như `SaveTestRequest`
  - `AttemptPaperResponse(UUID attemptId, TestPaper paper)`
  - `AnswerContent(List<String> choices, String text)` là hình dạng của `answer.response`
  - `PracticeApiTestBase` kế thừa `CatalogApiTestBase`: dọn bảng `practice`, có `published(...)`, `start(...)`, `answer(...)`

- [ ] **Step 1: Viết `AttemptTest`.**
  - `startsWithTheChosenSections`: 201, `deadlineAt` null khi không tính giờ, mỗi câu có đúng một dòng `answer` trống. `mode` là `PRACTICE`.
  - `refusesWhatCannotStart`: đề nháp và ID lạ 404. Đề đã gỡ và đề đã có bản mới `TEST_NOT_OPEN`. Phần Nói `SPEAKING_NOT_AVAILABLE`. Phần của đề khác, phần trùng, danh sách rỗng 400. Không lần nào để lại dòng.
  - `savesAndResumes`: lưu ba câu, lưu tiếp một câu, đọc lại đủ bốn. Gửi rỗng thì xoá câu đó. Đánh dấu xem lại được giữ. Câu của bài khác nhận 400 và cả lô không ghi gì.
  - `hidesAnswersUntilSubmitted`: đề cài `SECRET-`, tìm trong response của `start`, `get`, `paper`, `answers`.
  - `strangersSeeNothing`: học viên khác, người duyệt và admin nhận 404 giống hệt ID lạ ở mọi route theo ID. Ẩn danh 401.
  - `serverKeepsTheClock`: lùi `started_at` bằng `JdbcTemplate`. Trễ 20 giây còn lưu được, trễ 40 giây nhận `ATTEMPT_EXPIRED` và đáp án cũ còn nguyên.
  - `abandonedIsClosed`: lưu và bỏ lần nữa nhận `ATTEMPT_CLOSED`.
  - `limitsStarts`: lần thứ 21 trong một phút nhận 429. Người khác không bị ảnh hưởng.
  - `archivedAttemptGoesOn`: gỡ đề sau khi bắt đầu, vẫn đọc nội dung và lưu được.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest='BaselineSchemaTest,AttemptTest'`, FAIL.**
- [ ] **Step 3: Viết migration.**

```sql
-- BAND-22: a learner lists their own attempts, and part practice has a raw score only.

CREATE INDEX ix_attempt_user_id ON practice.attempt (user_id);

ALTER TABLE practice.score_result
  ALTER COLUMN scaled_score DROP NOT NULL,
  ALTER COLUMN scale DROP NOT NULL,
  ADD CONSTRAINT ck_score_result_scaled_with_scale
    CHECK ((scaled_score IS NULL) = (scale IS NULL)),
  ADD CONSTRAINT ck_score_result_has_score
    CHECK (scaled_score IS NOT NULL OR (raw_score IS NOT NULL AND max_score IS NOT NULL));
```

- [ ] **Step 4: Viết code.** Mọi thao tác ghi lấy bài bằng `findLockedByIdAndUserId`. Phần sắp theo thứ tự trong đề, không theo thứ tự client gửi. Giới hạn số lần kiểm trước khi đọc đề. `paper` lấy `sectionIds` từ bài, không nhận từ client.
- [ ] **Step 5: Bước hợp đồng** với `Start attempt.bru`, `Read attempt.bru`, `Read attempt paper.bru`, `Save answers.bru`, `Abandon attempt.bru`.
- [ ] **Step 6: Chạy lại lệnh ở Step 2 và `sh mvnw test -Dtest='ConstraintsTest,SchemaGuardsTest,DevSeedTest,Architecture*Test,ModulesTest'`, PASS. Commit** `feat(practice): start, save and resume an attempt (BAND-22)`

### Task 4: Nộp, kết quả và lịch sử

**Files:**
- Create trong `J/P/scoring/`: `entity/{ScoreResult,AnswerMark}.java`, `repository/ScoreResultRepository.java`, `dto/response/ScoreResponse.java`, `mapper/ScoreMapper.java`, `service/ScoringService.java`, `service/impl/ScoringServiceImpl.java`
- Create: `J/P/event/AttemptSubmittedEvent.java`, `J/P/attempt/dto/request/ListAttemptsRequest.java`, `J/P/attempt/dto/response/{AttemptResultResponse,AttemptSummaryResponse}.java`
- Modify: `AttemptService`, `AttemptServiceImpl`, `AttemptController`, `AttemptRepository`, `AttemptMapper`
- Test: `T/P/attempt/{SubmitTest,AttemptHistoryTest}.java`

**Interfaces:**
- Consumes: `ContentApi.key`, `titles`. Policy ở Task 2.
- Produces:
  - `ScoringService`: `List<AnswerMark> grade(Attempt attempt, TestOutline outline, TestKey key)` ghi `score_result` và trả điểm từng câu. `Map<UUID, List<ScoreResponse>> scores(Collection<UUID> attemptIds)`
  - `AnswerMark(UUID questionId, Boolean correct, BigDecimal points)`, record trong `scoring.entity` như `TestSkill`. `attempt` tự ghi vào `answer`
  - `ScoreResponse(UUID sectionId, String skill, BigDecimal rawScore, BigDecimal maxScore, BigDecimal scaledScore, String scale, String level, boolean estimate, String scoringPolicy)`
  - `AttemptService`: `AttemptResultResponse submit(UUID, UUID)`, `result(UUID, UUID)`, `Page<AttemptSummaryResponse> list(UUID, ListAttemptsRequest)`
  - `AttemptSubmittedEvent(UUID attemptId, UUID userId, String examCode, String mode, Instant submittedAt)`

- [ ] **Step 1: Viết test.**
  - `SubmitTest.gradesBothExams`: đề `SKILL` Đọc VSTEP đúng 17 câu ra 4.5. Đề Nghe và Đọc IELTS đúng 32 câu ra 7.5 và 7.0. Có dòng cho từng phần và từng kỹ năng, `GRADED`, đáp án và giải thích có trong kết quả. Câu bỏ trống là sai.
  - `SubmitTest.partPracticeHasRawScoreOnly`: đề `PART`, và một phần của đề `SKILL`. `scaledScore` null.
  - `SubmitTest.submittingAgainChangesNothing`: nộp lại sau khi xong, và 8 request cùng lúc. Tất cả 200 cùng nội dung, số dòng điểm không đổi, đúng một `AttemptSubmittedEvent`.
  - `SubmitTest.saveAndSubmitDoNotMix`: 20 vòng lưu và nộp cùng lúc. Lưu là 200 hoặc `ATTEMPT_CLOSED`. `is_correct` luôn khớp `response` trong DB.
  - `SubmitTest.keepsTheVersionTaken`: một bài đã nộp, một bài đang làm. Xuất bản phiên bản mới đổi đáp án câu 1. Kết quả cũ không đổi, bài đang làm chấm theo khoá cũ.
  - `SubmitTest.writingWaitsWithoutAi`: nộp Đọc và Viết. `SUBMITTED`, Đọc có điểm, Viết không có dòng điểm. `ai_grading` trống, số dòng `platform.jobrunr_jobs` không đổi.
  - `SubmitTest.lateSubmitCountsSavedAnswers`: quá hạn vẫn nộp được, `submittedAt` bằng `deadlineAt`.
  - `SubmitTest.resultNeedsASubmission`: chưa nộp hoặc đã bỏ nhận `ATTEMPT_NOT_SUBMITTED`. Nộp bài đã bỏ nhận `ATTEMPT_CLOSED`. Người khác nhận 404.
  - `AttemptHistoryTest`: mới nhất trước, lọc riêng và kết hợp `status`, `testId`, `skill`, phân trang, `size=101` nhận 400. Có tên đề kể cả đề đã gỡ. Không có bài người khác. Số câu SQL không tăng theo số bài.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest='SubmitTest,AttemptHistoryTest'`, FAIL.**
- [ ] **Step 3: Viết code.** `submit` là một transaction: khoá, đã nộp thì trả kết quả cũ, lấy khoá chấm, `grade`, ghi điểm câu, đổi trạng thái bài và phần, phát event. Đủ phần khi `kind` khác `PART` và bài có mọi phần của kỹ năng đó trong `outline`. `submittedAt` là lúc sớm hơn giữa hiện tại và hạn nộp. `UNIQUE` của `score_result` là lớp chặn cuối.
- [ ] **Step 4: Bước hợp đồng** với `Submit attempt.bru`, `Read attempt result.bru`, `List attempts.bru`.
- [ ] **Step 5: Chạy `sh mvnw test -Dtest='com.bandup.modules.practice.**,Architecture*Test,ModulesTest'`, PASS. Commit** `feat(practice): submit once and score by exam (BAND-22)`

### Task 5: Nghe chép

**Files:**
- Create: `backend/src/main/resources/db/migration/practice/V3__dictation.sql`
- Create trong `J/P/dictation/`: `policy/{SentencePolicy,WordDiffPolicy}.java`, `enumType/WordStatus.java`, `entity/DictationSentence.java`, `repository/DictationSentenceRepository.java`, `dto/request/DictationRequest.java`, `dto/response/{DictationClipResponse,DictationDetailResponse,DictationCheckResponse}.java`, `service/DictationService.java`, `service/impl/DictationServiceImpl.java`, `controller/DictationController.java`
- Modify: `backend/src/test/java/com/bandup/architecture/ArchitectureRulesTest.java` (thêm `dictation`), `BaselineSchemaTest.java` (`practice` 8 bảng, tổng 64, có `1, 2, 3`), `docs/architecture/modules.md`, `backend/AGENTS.md`
- Test: `T/P/dictation/DictationTest.java`, `T/P/dictation/policy/DictationPolicyTest.java`

**Interfaces:**
- Consumes: `ContentApi.outline`, `clips`. `TextPolicy.normalize`.
- Produces:
  - `SentencePolicy.split(String transcript): List<String>`
  - `WordDiffPolicy.compare(String expected, String typed): List<Word>`, `Word(WordStatus status, String expected, String typed)`
  - `DictationService`: `List<DictationClipResponse> clips(UUID actorId, UUID testId)`, `DictationDetailResponse clip(UUID, UUID, UUID clipId)`, `DictationCheckResponse check(UUID, UUID, UUID, int index, String text)`
  - `index` bắt đầu từ 0. `text` tối đa 2.000 ký tự, cho phép rỗng

- [ ] **Step 1: Viết `DictationPolicyTest`.** Ví dụ trong design: thiếu `a`, sai `take`/`takes`, ra 12/14 từ. Thừa từ, rỗng, sai hết, hoa thường và dấu câu. `can't` khớp với `can’t`. `well-known` khớp với `well known`. Tách câu: `9 a.m. on Monday` và `Mr. Smith` không bị cắt. Nhãn người nói đầu dòng bị bỏ khi lặp từ hai lần, `Remember: bring a pen.` được giữ.
- [ ] **Step 2: Viết `DictationTest`.**
  - `playsTheAudioWithoutTheTranscript`: tải được audio qua URL. Danh sách và chi tiết không chứa chữ nào của transcript trước khi chép.
  - `checksAndRemembers`: gửi câu, nhận so sánh. Đọc lại thấy tiến độ. Gửi lại thì ghi đè, vẫn một dòng. 8 request cùng lúc cho một câu đều 200, còn một dòng.
  - `progressIsPrivate`: người khác thấy tiến độ 0.
  - `staysApartFromScores`: không có dòng `attempt` hay `score_result` nào.
  - `refusesWhatIsNotThere`: đề nháp, đoạn của đề khác, câu ngoài phạm vi 404. Đề đã gỡ `TEST_NOT_OPEN`. Ẩn danh 401.
- [ ] **Step 3: Chạy `sh mvnw test -Dtest='Dictation*Test,BaselineSchemaTest'`, FAIL.**
- [ ] **Step 4: Viết migration.**

```sql
-- BAND-22: the last try of each dictated sentence. It never counts towards an exam score.

CREATE TABLE practice.dictation_sentence (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  test_id uuid NOT NULL,
  clip_id uuid NOT NULL,
  sentence_index int NOT NULL,
  response text NOT NULL,
  correct_words int NOT NULL,
  total_words int NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_dictation_sentence PRIMARY KEY (id),
  CONSTRAINT uq_dictation_sentence_user_clip_index UNIQUE (user_id, clip_id, sentence_index),
  CONSTRAINT ck_dictation_sentence_index CHECK (sentence_index >= 0),
  CONSTRAINT ck_dictation_sentence_words CHECK (correct_words BETWEEN 0 AND total_words)
);
```

- [ ] **Step 5: Viết code.** Tách câu bằng `java.text.BreakIterator` tiếng Anh, nối lại khi câu kết thúc bằng `Mr.`, `Mrs.`, `Ms.`, `Dr.`. So từ bằng dãy con chung dài nhất, cặp thiếu và thừa liền nhau gộp thành `WRONG`. Tách từ theo khoảng trắng và gạch nối trước khi chuẩn hoá. Trùng khoá khi ghi đồng thời: bắt `DataIntegrityViolationException` ngoài transaction rồi ghi lại một lần. Ghi `shortcut:` ở chỗ tách câu: đổi luật thì phải xoá tiến độ cũ.
- [ ] **Step 6: Bước hợp đồng** với `List dictation clips.bru`, `Read dictation clip.bru`, `Check dictation sentence.bru`. Ghi mảng con mới vào `modules.md` và `backend/AGENTS.md`.
- [ ] **Step 7: Chạy lại lệnh ở Step 3 và `Architecture*Test,ModulesTest`, PASS. Commit** `feat(practice): add dictation on listening audio (BAND-22)`

### Task 6: Tài liệu và bàn giao

**Files:**
- Modify: `docs/adr/004-exams.md`, `docs/adr/011-web.md`, `docs/adr/README.md`, `docs/architecture/{database,modules,target}.md`, `docs/audit/legacy-endpoints.md`

- [ ] **Step 1: Cập nhật tài liệu.**
  - ADR-004: phần tính điểm thành Accepted, ghi hai bảng IELTS, công thức VSTEP, cách làm tròn, và đề đã gỡ không nhận bài mới. ADR-011 F6: nghe chép đã có API, tách điểm thi.
  - `database.md`: 64 bảng, `practice` 8 bảng, hình dạng `answer.response`, điểm quy đổi được phép trống. `target.md`: sửa số bảng.
  - `legacy-endpoints.md`: điền 20 dòng của `AnswerController`, `AttemptController`, `AttemptSectionController` theo spec.
  - Kiểm link và đường dẫn. Commit `docs(practice): record scoring and attempt decisions (BAND-22)`.
- [ ] **Step 2: Kiểm toàn bộ.**
  - `backend/`: `sh mvnw -B verify`
  - `frontend/`: `bun run check-types && bun run lint && bun run test`
  - Gốc repo: `git diff --check main...HEAD`, gitleaks
  - Chạy thật bằng Compose trên cổng 32200–32208: xuất bản một đề Nghe, làm bài, tải lại, nộp hai lần, xem kết quả, chép một câu. Dừng và xoá container đã bật.
  - Nếu BAND-49 đã merge trước: rebase, sinh lại `openapi.json` và `schema.d.ts`.
- [ ] **Step 3: Bàn giao.** Khi owner yêu cầu thì push lên `origin`, mở PR tiếng Anh, chuyển Kaneo sang In Review kèm bằng chứng. Owner merge.
