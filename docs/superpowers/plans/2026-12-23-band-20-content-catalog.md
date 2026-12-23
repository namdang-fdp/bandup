# BAND-20 — Kế hoạch triển khai ngân hàng đề

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Đã duyệt · 23/12/2026.** Q1–Q8 trong spec đã chốt.

**Goal:** API đề thi cho người học và người duyệt đề, có luật VSTEP và IELTS, đề đã xuất bản không sửa được và không lộ đáp án.

**Architecture:** Mọi thứ nằm trong slice `content.catalog`. Bản nháp lưu nguyên cây trong một transaction. `ExamPolicy` chọn theo `examCode`, chặn lúc xuất bản. File đi qua `ObjectStorage`.

**Tech Stack:** Java 25, Spring Boot 4, JPA/Hibernate 7 (JSONB), MapStruct, Lombok, MinIO. Thêm Bucket4j 8.23.0 và Caffeine cho rate limit. Không thêm migration.

**Spec:** [2026-12-23-band-20-content-catalog-design.md](../specs/2026-12-23-band-20-content-catalog-design.md)

## Global Constraints

- Theo [backend/AGENTS.md](../../../backend/AGENTS.md): JPA, không native query, controller chỉ gọi service interface, entity không ra khỏi module, DTO không tham chiếu package `entity`.
- Không sửa V1. `BaselineSchemaTest` giữ nguyên 63 bảng.
- Fixture dùng chữ tự đặt, không chép từ đề mẫu, sách hay dữ liệu crawl.
- Không log `uploadKey`, URL ký, đáp án.
- Nhánh `feature/band-20-content-catalog`, một PR tiếng Anh, mỗi commit một việc. Chạy `sh mvnw spotless:apply` trước mỗi commit. File Bruno, `backend/openapi.json` và `frontend/src/lib/api/schema.d.ts` đi cùng commit thêm route, để mọi commit đều qua `mvnw verify`.
- Lệnh `sh mvnw` chạy trong `backend/`.

Trong plan, `J` là `backend/src/main/java/com/bandup`, `T` là `backend/src/test/java/com/bandup`, `C` là `J/modules/content/catalog`, `CT` là `T/modules/content/catalog`.

## Review Focus

- Bấm sửa đúng lúc người khác xuất bản: đề xuất bản không chứa nội dung chưa kiểm (Task 6).
- Gỡ audio khỏi phiên bản mới: bản đã xuất bản vẫn nghe được (Task 6).
- Lưu nháp lỗi giữa chừng: không mất media cũ, không để lại file vừa chép (Task 4).
- Người đang làm đề cũ khi bản mới ra: `paper()` vẫn trả bản cũ (Task 6).
- Tìm tiêu đề có ký tự `%`, `_` hoặc tiếng Việt có dấu: khớp đúng chữ (Task 5).

---

### Task 1: Entity và đọc ghi cây đề

**Files:**
- Create trong `C/enumType/`: `ExamCode`, `TestKind`, `TestStatus`, `SourceType`, `Skill`, `MediaKind`, `QuestionType`
- Create trong `C/entity/`: `ExamTest`, `TestSection`, `QuestionGroup`, `Question`, `MediaAsset`, và record JSON `SectionContent`, `GroupContent`, `QuestionPrompt`, `Option`, `AnswerKey`, `Explanation`
- Create trong `C/repository/`: `ExamTestRepository`, `MediaAssetRepository`
- Test: `CT/repository/ExamTestRepositoryTest.java`

**Interfaces:**
- Produces:
  - `QuestionType(Shape shape, int points)`, với `enum Shape { ONE, MANY, TEXT, OPEN }` lồng bên trong và `int pointsFor(int answerCount)`
  - `record SectionContent(String passage, String transcript)`, `GroupContent(String text, List<Option> options, String transcript)`, `QuestionPrompt(String text, List<Option> options)`, `Option(String key, String text)`, `AnswerKey(List<String> answers)`, `Explanation(String vi, String en)`
  - `ExamTest.replaceSections(List<TestSection>)`, và `getSections()`, `getGroups()`, `getQuestions()`, `getMedia()` đã sắp theo `orderIndex`
  - `ExamTestRepository.findLockedById(UUID): Optional<ExamTest>` với `PESSIMISTIC_WRITE`
  - `MediaAssetRepository.existsByObjectKey(String): boolean`

`QuestionType` gồm 18 tên cũ và 5 tên mới:

| Shape | Điểm | Dạng |
|---|---|---|
| `ONE` | 1 | `MCQ_SINGLE`, `TRUE_FALSE_NOT_GIVEN`, `YES_NO_NOT_GIVEN`, `MATCHING_HEADINGS`, `MATCHING_INFORMATION`, `MATCHING_FEATURES`, `MATCHING_SENTENCE_ENDINGS` |
| `MANY` | Bằng số đáp án | `MULTI_RESPONSE` |
| `TEXT` | 1 | `SENTENCE_COMPLETION`, `COMPLETION`, `SHORT_ANSWER`, `DIAGRAM_LABELING` |
| `OPEN` | 1 | `WRITING_TASK1_ACADEMIC`, `WRITING_TASK1_GENERAL`, `WRITING_LETTER` |
| `OPEN` | 2 | `WRITING_TASK2`, `WRITING_ESSAY` |
| `OPEN` | 0 | `SPEAKING_PART1`, `SPEAKING_PART2`, `SPEAKING_PART3`, `SPEAKING_INTERACTION`, `SPEAKING_SOLUTION`, `SPEAKING_TOPIC` |

- [ ] **Step 1: Viết `ExamTestRepositoryTest`** (`@SpringBootTest`, `registerFresh`):
  - `storesAndReadsTheWholeTree`: hai phần, hai nhóm, hai câu, media ở phần. Đọc lại ở transaction khác đúng thứ tự, chữ tiếng Việt và mọi trường JSON giữ nguyên.
  - `replacingSectionsReusesTheirOrder`: thay cây cũ bằng cây mới có cùng `orderIndex`, không vi phạm `uq_section_order`, không còn dòng con mồ côi ở bốn bảng.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest=ExamTestRepositoryTest`, thấy lỗi biên dịch.**
- [ ] **Step 3: Viết code.**
  - Bốn entity cây kế thừa `BaseEntity`. `MediaAsset` tự khai `id` UUID v7 và `createdAt`, vì bảng không có `updated_at`.
  - Record JSON dùng `@JdbcTypeCode(SqlTypes.JSON)`. Collection dùng `cascade = ALL`, `orphanRemoval`, `@OrderBy("orderIndex")`, `@BatchSize(size = 100)`.
  - Hibernate chạy INSERT trước DELETE, nên bên gọi phải `clear()`, `flush()` rồi mới thêm cây mới. Ghi lý do này vào Javadoc của `replaceSections`.
- [ ] **Step 4: Chạy `sh mvnw test -Dtest='ExamTestRepositoryTest,Architecture*Test,ModulesTest,BaselineSchemaTest'`, PASS. Commit** `feat(content): map the exam test tree`

### Task 2: Luật VSTEP và IELTS

**Files:**
- Create trong `C/policy/`: `ExamPolicy`, `VstepExamPolicy`, `IeltsExamPolicy`
- Test: `CT/TestFixtures.java`, `CT/policy/ExamPolicyTest.java`

**Interfaces:**
- Consumes: entity và `QuestionType` từ Task 1.
- Produces:
  - `abstract class ExamPolicy`: `ExamCode examCode()`, `List<Problem> validate(ExamTest test)`, `record Problem(String path, String code)`
  - Lớp con chỉ khai báo bảng `List<Part>`, với `record Part(String code, Skill skill, int min, int max, Set<QuestionType> types)`, và luật riêng qua `void check(...)`
  - `TestFixtures.vstep(TestKind, Skill)`, `ielts(TestKind, Skill)` trả `ExamTest` hợp lệ, chữ tự đặt

Mã lỗi: `DURATION_MISSING`, `PART_UNKNOWN`, `PART_DUPLICATED`, `PART_MISSING`, `PART_ORDER`, `PART_EXTRA`, `QUESTION_TYPE`, `QUESTION_COUNT`, `GROUP_COUNT`, `NUMBERING`, `OPTIONS`, `ANSWER`, `PASSAGE_MISSING`, `AUDIO_MISSING`, `IMAGE_MISSING`. `path` có dạng `sections[0].groups[1].questions[2]`, `PART_MISSING` có `path` là mã phần bị thiếu, lỗi cấp đề khác có `path` rỗng.

- [ ] **Step 1: Viết `ExamPolicyTest`** (không cần Spring). Mỗi ca sửa đúng một chỗ của fixture hợp lệ và so khớp cả `path` lẫn `code`:
  - `acceptsCompleteTests`: `FULL` và từng `SKILL` của hai kỳ thi, `validate` trả rỗng.
  - `rejectsWrongParts`: `LISTENING_PART_4` trong VSTEP và phần lạ là `PART_UNKNOWN`. Thiếu, trùng, đảo thứ tự, thừa kỹ năng trong `SKILL`, hai phần trong `PART` ra đúng mã.
  - `countsVstepListeningByPart`: bớt một câu ở từng phần 8, 12, 15 là `QUESTION_COUNT`. Dạng `COMPLETION` trong VSTEP là `QUESTION_TYPE`. Ba lựa chọn là `OPTIONS`.
  - `countsIeltsReadingInTotal`: 14/13/13 và 13/13/14 đều hợp lệ, tổng 39 thì lỗi ở cấp đề.
  - `partPracticeHasNoFixedCount`: `PART` với `LISTENING_PART_2` chỉ có câu 9–12 hợp lệ.
  - `multiResponseTakesSeveralNumbers`: câu 21 có hai đáp án, câu sau phải là 23, tổng vẫn 40.
  - `checksAnswers`: không có đáp án, hai đáp án cho `MCQ_SINGLE`, đáp án ngoài lựa chọn, `MAYBE` cho True/False, đáp án chỉ có khoảng trắng, đáp án ở câu Viết: đều `ANSWER`. Trùng `key` lựa chọn là `OPTIONS`.
  - `requiresMedia`: Nghe có audio ở phần hoặc ở mọi nhóm thì hợp lệ, thiếu một nhóm thì `AUDIO_MISSING`. `DIAGRAM_LABELING` không có ảnh là `IMAGE_MISSING`.
  - `keepsEveryLegacyQuestionType`: đủ 18 tên của `QuestionType` cũ, mỗi tên được ít nhất một phần IELTS chấp nhận.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest=ExamPolicyTest`, thấy lỗi.**
- [ ] **Step 3: Viết code.** Bảng phần lấy nguyên từ mục "Luật từng kỳ thi" của spec. Đếm câu bằng tổng số thứ tự chiếm chỗ. Lựa chọn của một câu là của câu, không có thì của nhóm, không có nữa thì bộ cố định (`TRUE`, `FALSE`, `NOT_GIVEN` hoặc `YES`, `NO`, `NOT_GIVEN`). Có lựa chọn thì đáp án phải nằm trong đó, kể cả với `DIAGRAM_LABELING`. Trắc nghiệm IELTS cần từ hai lựa chọn. `validate` không bao giờ ném lỗi khi bản nháp có trường null.
- [ ] **Step 4: Chạy `sh mvnw test -Dtest='ExamPolicyTest,Architecture*Test'`, PASS. Commit** `feat(content): add VSTEP and IELTS exam policies`

### Task 3: Rate limit bằng Bucket4j

**Files:**
- Create: `J/infrastructure/ratelimit/RateLimiter.java`, `J/infrastructure/ratelimit/RateLimit.java`
- Modify: `backend/pom.xml`, `J/common/exception/CommonError.java`, `frontend/messages/vi.json`, `frontend/messages/en.json`
- Test: `T/infrastructure/ratelimit/RateLimiterTest.java`

**Interfaces:**
- Produces:
  - `record RateLimit(String name, int perMinute, int perDay)`, mỗi module tự khai báo như `UploadPolicy`
  - `RateLimiter.check(RateLimit limit, UUID userId): void`, ném `ApiException(CommonError.RATE_LIMITED, Map.of("retryAfterSeconds", <số giây, làm tròn lên>))`
  - `CommonError.RATE_LIMITED(429, "Too many requests")`

- [ ] **Step 1: Viết `RateLimiterTest`** với `TimeMeter` giả để không phải chờ thật:
  - `refusesAboveTheMinuteLimit`: 20 lần qua, lần 21 ném `RATE_LIMITED` với `retryAfterSeconds` từ 1 đến 60. Tới đúng thời điểm đó thì qua.
  - `refusesAboveTheDayLimit`: `perDay` nhỏ hơn `perMinute` thì chặn theo ngày.
  - `keepsUsersAndNamesApart`: hết lượt của một người hoặc một `name` không ảnh hưởng người và `name` khác.
  - `concurrentCallsStayWithinTheLimit`: 100 luồng cùng gọi, đúng 20 lần qua.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest=RateLimiterTest`, thấy lỗi.**
- [ ] **Step 3: Viết code.** `bucket4j_jdk17-caffeine` khai Caffeine là `provided`, nên thêm `com.github.ben-manes.caffeine:caffeine`, phiên bản do Spring Boot quản lý. Dựng `Bucket4jCaffeine.builderFor(Caffeine.newBuilder())` với `ExpirationAfterWriteStrategy.basedOnTimeForRefillingBucketUpToMax`. Khoá là `name` và `userId`. Bucket có hai giới hạn nạp dần (`refillGreedy`). Dùng `tryConsumeAndReturnRemaining(1)` và `getNanosToWaitForRefill()`. Ghi comment `shortcut:` rằng bộ đếm nằm trong một process, chạy nhiều bản thì đổi sang Redis. Thêm câu báo lỗi vi/en cho `RATE_LIMITED`, chạy `bun run test` trong `frontend/`.
- [ ] **Step 4: Chạy `sh mvnw test -Dtest='RateLimiterTest,Architecture*Test'`, PASS. Commit** `feat(infrastructure): add a per-user rate limiter`

### Task 4: API bản nháp và media

**Files:**
- Create: `C/controller/AdminTestController.java`, `C/dto/request/SaveTestRequest.java`, `CreateUploadRequest.java`, `C/dto/response/TestDraftResponse.java`, `UploadResponse.java`, `C/exception/CatalogError.java`, `C/mapper/TestMapper.java`, `C/service/TestDraftService.java`, `C/service/impl/TestDraftServiceImpl.java`
- Modify: `J/common/security/SecurityConfiguration.java`, `frontend/messages/vi.json`, `frontend/messages/en.json`
- Move: `T/modules/identity/ApiClient.java` sang `T/ApiClient.java`, để `public` vì hai module dùng chung. Mở `StorageStack` và hai hàm `post`, `get` của `ObjectStorageTest` cho package khác
- Test: `CT/TestDraftTest.java`, `CT/DraftMediaTest.java`

**Interfaces:**
- Consumes: `ExamPolicy`, `TestFixtures`, repository, `ObjectStorage`, `RateLimiter`, `Principal`.
- Produces:
  - `TestDraftService`: `TestDraftResponse create(UUID actorId, SaveTestRequest)`, `replace(UUID actorId, UUID testId, SaveTestRequest)`, `get(UUID testId)`, `UploadResponse createUpload(UUID actorId, CreateUploadRequest)`
  - `SaveTestRequest(ExamCode examCode, TestKind kind, String title, String description, Integer durationSeconds, SourceType sourceType, String sourceRef, List<Section> sections)` với record lồng `Section`, `Group`, `Question`, `Option`, `Media(MediaKind kind, UUID id, String uploadKey)`
  - `TestDraftResponse`: cùng hình dạng, thêm `id`, `status`, `derivedFromTestId`, `publishedAt`, `points`, `problems`. Media có `id`, `kind`, `mimeType`, `url`
  - `CreateUploadRequest(MediaKind kind, String contentType)`, `UploadResponse(String key, String url, Map<String, String> fields, Instant expiresAt)`
  - `CatalogError { TEST_NOT_EDITABLE(409), TEST_OUTDATED(409), TEST_INVALID(422) }`
  - `TestFixtures.toRequest(ExamTest): SaveTestRequest`

Giới hạn đầu vào: tiêu đề 1–200 ký tự. `passage`, `transcript`, `text` tối đa 50.000. Lựa chọn và đáp án tối đa 1.000. Mỗi đề tối đa 20 phần, mỗi phần 20 nhóm, mỗi nhóm 40 câu, mỗi câu 12 lựa chọn, mỗi nơi 5 media. `number` từ 1 đến 200.

Bắt buộc ngay cả với bản nháp dở dang, vì DB không cho null: `examCode`, `kind`, `title`, `sourceType`, `partCode`, `questionType`, `number`, `prompt`. `sections`, `groups`, `questions`, `answers`, `media` để trống thì coi là mảng rỗng. Còn lại được phép null. `points` trong entity là `BigDecimal` vì cột là `numeric(6,2)`.

- [ ] **Step 1: Viết `TestDraftTest`** (`RANDOM_PORT`, `@MockitoBean BetterAuthAdapter` như `AdminUserTest`):
  - `onlyReviewersPass`: bốn route của task này, ẩn danh 401, người học 403, `CONTENT_REVIEWER` thành công.
  - `savesAnIncompleteDraft`: đề VSTEP chưa có phần nào trả 201, `status` `DRAFT`, `problems` có `PART_MISSING`. Đề có `LISTENING_PART_9` cũng lưu được và báo `PART_UNKNOWN`. `partCode` là `MATH` thì 400.
  - `replacesTheWholeTree`: PUT cây khác, GET trả đúng cây mới, thứ tự theo mảng, `points` do server tính.
  - `completeFixturesHaveNoProblems`: `FULL` của hai kỳ thi qua API, `problems` chỉ còn `AUDIO_MISSING` và `IMAGE_MISSING`, vì lớp test này không có MinIO.
  - `rejectsMalformedInput`: tiêu đề trống, vượt từng giới hạn, `examCode` lạ, thiếu từng trường bắt buộc, phần tử null trong mảng: 400. ID không tồn tại: 404.
- [ ] **Step 2: Viết `DraftMediaTest`** với `StorageStack` thật:
  - `attachesAnUploadedFile`: xin form, tải lên, lưu với `uploadKey`. `object_key` trong DB khớp `media/content-audio/<uuid>`, không chứa `tmp/` hay `http`. `url` đọc lại đúng byte.
  - `refusesAnotherReviewersUpload`: 403, không có dòng DB nào thay đổi.
  - `keepsMediaById`: PUT gửi lại `id` cũ, `object_key` giữ nguyên, response trả `id` media mới vì cây được ghi lại. Gửi lại `id` đã cũ hơn một lần lưu: 400. `id` của đề khác, gửi cả hai hoặc không gửi trường nào: 400. `kind` không khớp với media cũ: 400.
  - `deletesTheRemovedFileAfterCommit`: gỡ media thì object biến mất.
  - `failedSaveLeavesNothing`: PUT có hai file mới, file thứ hai có key không tồn tại: 404, đề và media cũ nguyên vẹn, file đầu đã chép bị xoá.
  - `refusesOtherTypes`: `image/svg+xml` nhận 400.
  - `limitsUploadRequests`: lần xin form thứ 21 của một người nhận 429 `RATE_LIMITED` có `retryAfterSeconds`, người duyệt khác vẫn 200. Người học gọi 21 lần luôn nhận 403.
- [ ] **Step 3: Chạy `sh mvnw test -Dtest='TestDraftTest,DraftMediaTest'`, thấy lỗi.**
- [ ] **Step 4: Viết code.**
  - `replace` theo thứ tự: đọc và kiểm trạng thái, `promote` file mới ngoài transaction, mở `TransactionTemplate`, khoá bằng `findLockedById`, kiểm lại trạng thái, tra media cũ theo `id` trong chính đề, thay cây, commit. Lỗi ở bất kỳ bước nào sau `promote` đầu tiên thì `delete` các key vừa tạo rồi ném lại lỗi gốc.
  - Sau commit, `delete` từng key bị gỡ nếu `existsByObjectKey` trả `false`. Xoá lỗi thì chỉ log cảnh báo, vì đề đã lưu xong.
  - `createUpload` gọi `RateLimiter.check` trước khi ký form, với `RateLimit("content-upload", 20, 100)`.
  - `UploadPolicy`: `content-audio` (`audio/mpeg`, `audio/mp4`, 50 MB), `content-image` (`image/png`, `image/jpeg`, `image/webp`, 5 MB). MB là 1.048.576 byte.
  - `skill` của phần lấy theo tiền tố của `partCode`: `LISTENING_`, `READING_`, `WRITING_`, `SPEAKING_`. DB bắt buộc cột này, nên mã không khớp tiền tố nào thì 400.
  - Class controller mang `@PreAuthorize("hasAuthority('content:review')")`. Thêm từng route vào `SecurityConfiguration`.
- [ ] **Step 5: Hợp đồng API.** Chạy `sh mvnw test -Dtest='ApiContractTest,OpenApiSpecTest'`, thấy lỗi vì có route mới. Viết `Create test upload.bru`, `Create test draft.bru`, `Read test draft.bru`, `Replace test draft.bru` theo mẫu `auth/bruno/Update profile.bru`, chạy `sh mvnw test -Dtest=OpenApiSpecTest -Dopenapi.write=true`, rồi `bun run api:types` trong `frontend/`. Chạy lại hai test, PASS. Trường có thể null mang `@Schema(types = {...})`. Record lồng trùng tên giữa các DTO (`Section`, `Group`, `Media`) đặt `@Schema(name = ...)` để springdoc không gộp nhầm. Thêm câu báo lỗi tiếng Việt và tiếng Anh cho ba mã `CatalogError`, chạy `bun run test` trong `frontend/`: `messages.test.ts` đọc mã lỗi từ code Java nên thiếu là đỏ. Body của `Create test draft` là bài luyện `PART` VSTEP ngắn, chữ tự đặt.
- [ ] **Step 6: Chạy `sh mvnw test -Dtest='TestDraftTest,DraftMediaTest,Architecture*Test,*identity*'`, PASS. Commit** `feat(content): add the draft and upload API`

### Task 5: API người học

**Files:**
- Create: `C/controller/TestController.java`, `C/dto/request/ListTestsRequest.java`, `C/dto/response/TestSummaryResponse.java`, `TestOverviewResponse.java`, `TestPaperResponse.java`, `C/service/TestCatalogService.java`, `C/service/impl/TestCatalogServiceImpl.java`
- Modify: `C/mapper/TestMapper.java`, `C/repository/ExamTestRepository.java`, `J/common/security/SecurityConfiguration.java`
- Test: `CT/TestCatalogTest.java`

**Interfaces:**
- Produces:
  - `paper` không có route: owner chốt người học chỉ nhận nội dung đề sau khi bắt đầu làm bài. BAND-22 gọi nó qua `ContentApi`. Test gọi thẳng service
  - `TestCatalogService`: `Page<TestSummaryResponse> list(ListTestsRequest)`, `TestOverviewResponse overview(UUID testId)`, `TestPaperResponse paper(UUID testId)`
  - `ListTestsRequest(ExamCode examCode, TestKind kind, Skill skill, String title, Integer page, Integer size)`, gắn từ query string bằng `@ModelAttribute`. Mặc định `page` 0, `size` 20. Dùng record vì luật kiến trúc không cho controller tham chiếu `enumType`
  - `TestSummaryResponse(UUID id, ExamCode examCode, TestKind kind, String title, Integer durationSeconds, List<Skill> skills, Instant publishedAt)`
  - `TestOverviewResponse`: các trường trên, thêm `description` và `sections` gồm `id`, `skill`, `partCode`, `title`, `durationSeconds`, `questionCount`
  - `TestPaperResponse`: đúng cột "Người học thấy" của spec, thêm `id` ở mọi tầng

Test đặt `status` bằng `JdbcTemplate`, vì `publish` tới Task 6 mới có.

- [ ] **Step 1: Viết `TestCatalogTest`:**
  - `needsASession`: hai route, ẩn danh 401, người học 200.
  - `neverLeaksSecrets`: `sourceRef`, `transcript` ở phần và nhóm, `answers`, `explanation` mang chuỗi `SECRET-<trường>`. Body của hai route và JSON của `paper()` không chứa `SECRET-`, không có khoá `answers`, `explanation`, `transcript`, `sourceRef`, `createdBy`, `objectKey`. Kiểm ngược: route admin có đủ các chuỗi đó.
  - `hidesUnpublished`: đề `DRAFT`, `IN_REVIEW` nhận 404 với body giống hệt ID không tồn tại, và không có trong danh sách. `paper()` cũng ném lỗi 404.
  - `archivedStaysReadable`: `ARCHIVED` không có trong danh sách, nhưng `/tests/{id}` trả 200 và `paper()` trả nội dung.
  - `filtersAndPaginates`: từng bộ lọc và kết hợp. `title` là `100%`, `a_b`, `đọc hiểu` chỉ khớp đúng chữ, không phân biệt hoa thường. Thứ tự `publishedAt DESC, id DESC`. `size=101` và `page=-1` nhận 400.
  - `paperKeepsOrder`: thứ tự phần, nhóm, câu, lựa chọn đúng như lúc lưu.
  - `readsAFullPaperWithFewQueries`: Hibernate `Statistics` đếm dưới 12 câu SQL cho đề VSTEP `FULL`.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest=TestCatalogTest`, thấy lỗi.**
- [ ] **Step 3: Viết code.** Lọc bằng một JPQL có tham số tuỳ chọn, `skill` dùng `EXISTS` để không lặp dòng, tiêu đề dùng `LOCATE(LOWER(:title), LOWER(t.title)) > 0` nên không có ký tự đại diện. `presignRead` hạn 1 giờ, gọi sau khi kiểm trạng thái.
- [ ] **Step 4: Hợp đồng API.** Chạy `sh mvnw test -Dtest='ApiContractTest,OpenApiSpecTest'`, thấy lỗi vì có route mới. Viết `List tests.bru`, `Read test.bru` theo mẫu `auth/bruno/Update profile.bru`, chạy `sh mvnw test -Dtest=OpenApiSpecTest -Dopenapi.write=true`, rồi `bun run api:types` trong `frontend/`. Chạy lại hai test, PASS.
- [ ] **Step 5: Chạy `sh mvnw test -Dtest='TestCatalogTest,Architecture*Test'`, PASS. Commit** `feat(content): add the learner catalog API`

### Task 6: Xuất bản và phiên bản

**Files:**
- Create: `C/service/TestPublishingService.java`, `C/service/impl/TestPublishingServiceImpl.java`
- Modify: `C/controller/AdminTestController.java`, `C/mapper/TestMapper.java`, `J/common/security/SecurityConfiguration.java`
- Test: `CT/TestPublishingTest.java`

**Interfaces:**
- Consumes: `ExamPolicy.validate`, `CatalogError`, `findLockedById`.
- Produces:
  - `TestPublishingService`: `void publish(UUID testId)`, `TestDraftResponse createRevision(UUID actorId, UUID testId)`. BAND-21 gọi `publish` từ slice `review`

- [ ] **Step 1: Viết `TestPublishingTest`** (có `StorageStack`):
  - `publishesCompleteTests`: `FULL` của VSTEP và IELTS có media thật, `status` `PUBLISHED`, có `published_at`, hiện trong danh sách người học.
  - `refusesInvalidTests`: thiếu `LISTENING_PART_3` ném `TEST_INVALID` với `path` và `code`, đề vẫn `DRAFT`.
  - `publishedIsImmutable`: PUT nhận 409 `TEST_NOT_EDITABLE`. Chụp mọi dòng của bốn bảng con trước và sau, giống hệt. Lặp lại với `ARCHIVED` và `IN_REVIEW`. Gọi `publish` lần hai cũng 409.
  - `editAndPublishDoNotMix`: chạy PUT và `publish` cùng lúc 20 vòng. Mỗi vòng, đề `PUBLISHED` luôn qua được `validate`, và PUT hoặc thắng trước khi xuất bản hoặc nhận 409.
  - `revisionCopiesTheTree`: ID mới ở mọi tầng, `derivedFromTestId` đúng, nội dung bằng nhau, `object_key` giống nhau, bản gốc không đổi. Tạo từ bản nháp nhận 409. Route đủ ca 401, 403, 201.
  - `revisionMediaDoesNotTouchTheOriginal`: gỡ audio khỏi bản nháp mới, URL từ `paper()` của bản gốc vẫn đọc được.
  - `newVersionReplacesTheOld`: xuất bản bản mới, bản cũ thành `ARCHIVED`, danh sách chỉ còn bản mới, `paper()` của bản cũ vẫn trả nội dung.
  - `secondRevisionIsOutdated`: hai bản nháp từ một đề, xuất bản cùng lúc: một thành công, một `TEST_OUTDATED`.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest=TestPublishingTest`, thấy lỗi.**
- [ ] **Step 3: Viết code.** `publish` khoá đề, chỉ nhận `DRAFT` hoặc `IN_REVIEW`, chạy `validate`. Nếu có `derivedFromTestId` thì khoá tiếp bản gốc, bản gốc không còn `PUBLISHED` thì `TEST_OUTDATED`, còn lại chuyển nó sang `ARCHIVED`. Luôn khoá bản nháp trước, bản gốc sau.
- [ ] **Step 4: Hợp đồng API.** Chạy `sh mvnw test -Dtest='ApiContractTest,OpenApiSpecTest'`, thấy lỗi vì có route mới. Viết `Create test revision.bru` theo mẫu `auth/bruno/Update profile.bru`, chạy `sh mvnw test -Dtest=OpenApiSpecTest -Dopenapi.write=true`, rồi `bun run api:types` trong `frontend/`. Chạy lại hai test, PASS.
- [ ] **Step 5: Chạy `sh mvnw test -Dtest='TestPublishingTest,Architecture*Test'`, PASS. Commit** `feat(content): publish tests and derive new versions`

### Task 7: Tài liệu và bàn giao

**Files:**
- Modify: `docs/adr/004-exams.md`, `docs/adr/README.md`, `docs/architecture/database.md`, `docs/architecture/target.md`, `docs/audit/legacy-endpoints.md`

- [ ] **Step 1: Cập nhật tài liệu.** ADR-004 ghi Accepted cho phần đề thi, phần tính điểm vẫn Proposed chờ BAND-22. `database.md` ghi hình dạng các cột JSON và quy tắc dùng chung `object_key`. `legacy-endpoints.md` điền cột xử lý theo bảng trong spec. Commit `docs(content): record the exam catalog decisions`.
- [ ] **Step 2: Kiểm toàn bộ.**
  - `backend/`: `sh mvnw -B verify`
  - `frontend/`: `bun run check-types && bun run lint && bun run test`
  - Gốc repo: `git diff --check main...HEAD`, gitleaks
  - Chạy thật bằng Compose trên cổng 32000–32008: tạo nháp, tải một file qua `media.localhost`, đọc lại bằng `url` trong `GET /admin/tests/{id}`. Dừng các container đã bật.
- [ ] **Step 3: Bàn giao.** Khi owner yêu cầu thì push lên `origin`, mở PR tiếng Anh, chuyển Kaneo sang In Review kèm bằng chứng. Ghi rõ việc còn lại sau deploy: tải thử một file qua host media trên VPS. Owner merge.
