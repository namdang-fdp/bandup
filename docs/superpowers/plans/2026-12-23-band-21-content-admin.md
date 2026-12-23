# BAND-21 — Kế hoạch triển khai quy trình quản trị đề

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Đã duyệt · 23/12/2026.** Q1–Q9 trong spec đã chốt.

**Goal:** Mọi người dùng đăng được đề, người duyệt đề xuất bản đề của người khác, có lịch sử, và nhập JSON không tạo trùng.

**Architecture:** `catalog` giữ người đăng, trạng thái và mọi thao tác ghi bảng `test`. Route `/my/tests` cho người đăng, `/admin/tests` cho người duyệt. `review` gọi `catalog` rồi ghi `test_review` trong cùng transaction. `importing` chống trùng bằng SHA-256 của nội dung, rồi gọi `TestDraftService.create`.

**Tech Stack:** Java 25, Spring Boot 4, JPA/Hibernate 7, MapStruct, Lombok, Flyway. Không thêm thư viện.

**Spec:** [2026-12-23-band-21-content-admin-design.md](../specs/2026-12-23-band-21-content-admin-design.md)

## Global Constraints

- Theo [backend/AGENTS.md](../../../backend/AGENTS.md): JPA, không native query, controller chỉ gọi service interface, entity không ra khỏi module.
- Không sửa V1. Giữ 63 bảng. SQL nhiều dòng, từ khoá viết hoa.
- Fixture dùng chữ tự đặt. Không dùng JSON crawl.
- Không log nội dung đề, đáp án, `note`.
- Nhánh `feature/band-21-content-admin`, một PR tiếng Anh. Mỗi commit qua được `sh mvnw verify`, chạy `sh mvnw spotless:apply` trước khi commit.
- Commit thêm route thì đi kèm file Bruno trong `auth/bruno/`, `backend/openapi.json` và `frontend/src/lib/api/schema.d.ts`. Gọi là **bước hợp đồng**: viết `.bru` theo mẫu `Create test revision.bru`, chạy `sh mvnw test -Dtest=OpenApiSpecTest -Dopenapi.write=true` trong `backend/`, `bun run api:types` trong `frontend/`, rồi `sh mvnw test -Dtest='ApiContractTest,OpenApiSpecTest'`, PASS.
- Lệnh `sh mvnw` chạy trong `backend/`.

Trong plan, `J` là `backend/src/main/java/com/bandup`, `T` là `backend/src/test/java/com/bandup`, `M` là `modules/content`.

## Review Focus

- Đoán ID nháp của người khác: 404 giống hệt ID không tồn tại (Task 1).
- Xoá bản nháp đúng lúc tab khác đang lưu: lần lưu nhận 404, không còn file mồ côi (Task 2).
- Xoá một phiên bản mới: audio của đề đang xuất bản vẫn nghe được (Task 2).
- Sửa đúng lúc gửi duyệt: đề chờ duyệt không chứa nội dung sai luật (Task 3).
- Nhập lại file sau khi đã sửa bản nháp: phần đã sửa còn nguyên (Task 5).

---

### Task 1: Quyền đăng đề và đề của ai người nấy thấy

**Files:**
- Create: `backend/src/main/resources/db/migration/identity/V3__learners_write_tests.sql`
- Create trong `J/M/catalog/`: `controller/MyTestController.java`, `dto/request/ListAdminTestsRequest.java`, `dto/response/AdminTestSummaryResponse.java`
- Modify trong `J/M/catalog/`: `controller/AdminTestController.java`, `service/TestDraftService.java`, `service/TestPublishingService.java` và hai bản cài đặt, `repository/ExamTestRepository.java`, `mapper/TestMapper.java`
- Modify test: `T/database/BaselineSchemaTest.java`, `T/SessionTest.java`, `T/modules/identity/AdminAccessTest.java`, `T/modules/identity/AdminUserTest.java`, và các test trong `T/M/catalog/`
- Modify: 5 file `.bru` đang gọi `/admin/tests`
- Test: `T/M/catalog/TestOwnershipTest.java`

**Interfaces:**
- Produces:
  - `TestDraftService`: `get(UUID actorId, UUID testId)`, `getSubmitted(UUID testId)`, `Page<AdminTestSummaryResponse> listMine(UUID actorId, ListAdminTestsRequest)`, `listSubmitted(ListAdminTestsRequest)`. `create`, `replace`, `createUpload` giữ chữ ký, `replace` thêm kiểm người đăng
  - `TestPublishingService`: `createRevision(UUID actorId, UUID testId)` chỉ cho người đăng, `reviseAny(UUID actorId, UUID testId)` cho người duyệt
  - `ListAdminTestsRequest(TestStatus status, ExamCode examCode, String title, Integer page, Integer size)`, giới hạn và mặc định giống `ListTestsRequest`
  - `AdminTestSummaryResponse(UUID id, ExamCode examCode, TestKind kind, String title, TestStatus status, SourceType sourceType, UUID derivedFromTestId, UUID createdBy, Instant createdAt, Instant publishedAt)`, `derivedFromTestId` và `publishedAt` có thể null
  - Hằng `MY_TESTS = "/my/tests"` trong `CatalogApiTestBase`

- [ ] **Step 1: Viết test.**
  - `BaselineSchemaTest`: `identity` có `1, 2, 3`, dòng role là `USER:content:write`. Ba test identity đổi danh sách quyền cho khớp: học viên có `content:write`, admin chưa bật 2FA vẫn giữ `content:write`.
  - `TestOwnershipTest.learnersWriteTheirOwnTests`: `learner` tạo, đọc, sửa, liệt kê được đề của mình. Ẩn danh 401 ở mọi route. Tài khoản bị gỡ role `USER` nhận 403.
  - `TestOwnershipTest.draftsArePrivate`: `learner2`, `reviewer` và một admin đọc, sửa, tạo phiên bản từ nháp của `learner` qua `/my/tests` đều 404, body giống hệt ID lạ. `GET /admin/tests/{id}` cũng 404. Không có trong `/admin/tests`.
  - `TestOwnershipTest.reviewersReadSubmittedTests`: `IN_REVIEW`, `PUBLISHED`, `ARCHIVED` đọc được kèm đáp án. `learner` gọi `/admin/tests` nhận 403.
  - `TestOwnershipTest.revisionsKeepAnswersPrivate`: `learner2` tạo phiên bản từ đề đã xuất bản của `learner` nhận 404. `reviewer` làm được qua `/admin/tests/{id}/revisions` và thành `createdBy`.
  - `TestOwnershipTest.filtersAndPaginates`: cả hai danh sách sắp `id DESC`, lọc riêng và kết hợp. `title` là `100%` chỉ khớp đúng chữ. `size=101` và `page=-1` nhận 400. `meta.total` đúng.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest='BaselineSchemaTest,TestOwnershipTest'`, FAIL.**
- [ ] **Step 3: Viết migration** thêm quyền `content:write` (id `…0204`, mô tả "Write and submit tests") và gắn vào role `USER` (id `…0103`), `ON CONFLICT DO NOTHING` như V2.
- [ ] **Step 4: Viết code.** Kiểm người đăng ở service, dưới khoá dòng khi ghi: `createdBy` khác người gọi thì ném `NOT_FOUND`. Hai danh sách dùng chung một JPQL với `createdBy` tuỳ chọn. Bên người duyệt loại `DRAFT`. Chuyển test BAND-20 sang `/my/tests`.
- [ ] **Step 5: Bước hợp đồng**: sửa 5 file `.bru`, thêm `List my tests.bru`, `List submitted tests.bru`, `Read submitted test.bru`, `Revise any test.bru`.
- [ ] **Step 6: Chạy `sh mvnw verify`, PASS. Commit** `feat(content): let every learner write their own tests (BAND-21)`

### Task 2: Xoá bản nháp và giới hạn

**Files:**
- Create: `backend/src/main/resources/db/migration/content/V2__import_hash_and_test_cleanup.sql`
- Modify trong `J/M/catalog/`: `service/TestDraftService.java`, `service/impl/TestDraftServiceImpl.java`, `service/impl/TestPublishingServiceImpl.java`, `repository/ExamTestRepository.java`, `controller/MyTestController.java`, `exception/CatalogError.java`
- Modify: `frontend/messages/vi.json`, `frontend/messages/en.json`, `T/database/BaselineSchemaTest.java`, `T/M/catalog/DraftMediaTest.java`
- Test: `T/M/catalog/DeleteDraftTest.java`, `T/M/catalog/DraftLimitsTest.java`

**Interfaces:**
- Produces:
  - `TestDraftService`: `void delete(UUID actorId, UUID testId)`, `void requireRoom(UUID actorId)` cho `createRevision`
  - `CatalogError`: `TOO_MANY_DRAFTS(409)`, `TEST_TOO_LARGE(422)`
  - Cột `content.import_job.content_hash`, dùng ở Task 5

- [ ] **Step 1: Viết test.**
  - `BaselineSchemaTest`: `content` có `1, 2`.
  - `DeleteDraftTest.deletesTheTreeAndItsFiles`: 200, `data` null. Năm bảng của đề, `test_review`, `import_job` không còn dòng nào của nó (chèn sẵn bằng `JdbcTemplate`). URL audio đọc trước đó giờ trả lỗi. Gọi lần hai nhận 404.
  - `DeleteDraftTest.refusesOtherStatesAndOwners`: `IN_REVIEW`, `PUBLISHED`, `ARCHIVED` nhận 409 `TEST_NOT_EDITABLE`. Người khác nhận 404. Số dòng không đổi.
  - `DeleteDraftTest.keepsFilesOfThePublishedVersion`: xoá phiên bản mới, audio của bản gốc vẫn đọc được.
  - `DeleteDraftTest.deleteAndSaveDoNotMix`: 20 vòng xoá và PUT cùng lúc. Xoá luôn 200, PUT là 200 hoặc 404, cuối cùng đề không còn.
  - `DraftLimitsTest.countsUnfinishedTests`: 10 đề nháp hoặc chờ duyệt thì tạo mới và tạo phiên bản nhận `TOO_MANY_DRAFTS`. Một đề được xuất bản thì tạo tiếp được. Người khác không bị ảnh hưởng.
  - `DraftLimitsTest.limitsTheSizeOfATest`: đặt `size_bytes` bằng `JdbcTemplate` cho sát 200 MB, thêm một file thì nhận `TEST_TOO_LARGE`, bản nháp cũ còn nguyên, file vừa chép bị xoá.
  - `DraftMediaTest.limitsUploadRequests`: thêm ngưỡng 30 lần mỗi ngày.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest='BaselineSchemaTest,DeleteDraftTest,DraftLimitsTest,DraftMediaTest'`, FAIL.**
- [ ] **Step 3: Viết migration.**

```sql
-- BAND-21: each author imports the same content once, and a deleted draft takes its bookkeeping with it.

ALTER TABLE content.import_job
  ADD COLUMN content_hash text,
  ADD CONSTRAINT uq_import_job_requested_by_content_hash UNIQUE (requested_by, content_hash),
  DROP CONSTRAINT fk_import_job_test_id,
  ADD CONSTRAINT fk_import_job_test_id
    FOREIGN KEY (test_id) REFERENCES content.test (id) ON DELETE CASCADE;

ALTER TABLE content.test_review
  DROP CONSTRAINT fk_test_review_test_id,
  ADD CONSTRAINT fk_test_review_test_id
    FOREIGN KEY (test_id) REFERENCES content.test (id) ON DELETE CASCADE;
```

- [ ] **Step 4: Viết code.** `delete` chạy trong `transaction`: khoá, kiểm người đăng, `requireDraft`, gom `objectKey`, xoá. Sau commit mới gọi `deleteUnused`. Tổng dung lượng tính trong transaction lưu nháp, từ `sizeBytes`. Đếm đề không khoá, nên hai lần tạo cùng lúc có thể vượt một đề: ghi comment `shortcut:`.
- [ ] **Step 5: Bước hợp đồng** với `Delete test draft.bru`. Thêm hai câu báo lỗi vi/en.
- [ ] **Step 6: Chạy lại lệnh ở Step 2 và `sh mvnw test -Dtest='Architecture*Test,SchemaGuardsTest'`, PASS. Commit** `feat(content): delete drafts and limit what one author keeps (BAND-21)`

### Task 3: Trạng thái của đề trong catalog

**Files:**
- Modify trong `J/M/catalog/`: `service/TestPublishingService.java`, `service/impl/TestPublishingServiceImpl.java`
- Modify: `J/M/catalog/exception/CatalogError.java`, `frontend/messages/vi.json`, `frontend/messages/en.json`, `T/M/catalog/TestPublishingTest.java`

**Interfaces:**
- Produces, `TestPublishingService` (chưa có route):
  - `void submit(UUID actorId, UUID testId)`: chỉ người đăng, `DRAFT` → `IN_REVIEW`, kiểm luật
  - `void returnToDraft(UUID testId)`: `IN_REVIEW` → `DRAFT`
  - `void publish(UUID actorId, UUID testId)`: người gọi là `createdBy` thì ném `OWN_TEST`, giờ chỉ nhận `IN_REVIEW`, vẫn kiểm luật
  - `void archive(UUID testId)`: `PUBLISHED` → `ARCHIVED`
  - `CatalogError.OWN_TEST(409, "Someone else must publish your test")`, kèm câu vi/en trong `frontend/messages/`: "Đề của bạn cần người khác duyệt."
  - Sai trạng thái ném `TEST_NOT_EDITABLE`, không có đề ném `NOT_FOUND`

- [ ] **Step 1: Sửa `TestPublishingTest`.**
  - Hàm `published` gọi `submit` trước `publish`. Các test đang gọi `publish` trên bản nháp cũng `submit` trước. `secondRevisionIsOutdated` gửi duyệt cả hai rồi mới xuất bản cùng lúc.
  - `refusesInvalidTests`: `submit` ném `TEST_INVALID` với cùng `problems`, đề vẫn `DRAFT`. Đặt đề sai luật thành `IN_REVIEW` bằng `JdbcTemplate`, `publish` cũng ném `TEST_INVALID`.
  - `editAndPublishDoNotMix` đổi thành `editAndSubmitDoNotMix`: kết quả là `200 TEST_INVALID` hoặc `409 ` kèm trạng thái `IN_REVIEW` và đủ 4 phần.
  - Thêm `everyStepNeedsItsState`: chạy bốn thao tác trên bốn trạng thái. Đúng bốn cặp ở mục Interfaces thành công, 12 cặp còn lại là `TEST_NOT_EDITABLE` và trạng thái không đổi.
  - Thêm `authorsCannotPublish`: người đăng có quyền duyệt nhận `OWN_TEST`, đề vẫn `IN_REVIEW`. Người duyệt khác thành công. Phiên bản mới tính người tạo phiên bản, không tính người đăng bản gốc.
  - Thêm `archivedLeavesTheList`: đề gỡ rồi không còn trong danh sách người học, `paper()` vẫn trả nội dung. Xuất bản phiên bản mới của nó nhận `TEST_OUTDATED`.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest=TestPublishingTest`, FAIL vì chưa có `submit`.**
- [ ] **Step 3: Viết code.** Gom phần chung thành `private ExamTest lock(UUID testId, TestStatus expected)` và `private void requireValid(ExamTest test)`. Giữ thứ tự khoá bản mới trước, bản gốc sau. Sửa Javadoc của `publish`.
- [ ] **Step 4: Chạy `sh mvnw test -Dtest='com.bandup.modules.content.**'`, PASS. Commit** `feat(content): require review before publishing (BAND-21)`

### Task 4: Slice review và lịch sử

**Files:**
- Create trong `J/M/review/`: `enumType/ReviewAction.java`, `entity/TestReview.java`, `repository/TestReviewRepository.java`, `mapper/TestReviewMapper.java`, `dto/request/ReviewNoteRequest.java`, `dto/response/TestReviewResponse.java`, `service/TestReviewService.java`, `service/impl/TestReviewServiceImpl.java`, `controller/TestReviewController.java`, `controller/SubmissionController.java` (`/my/tests`: `submit`, `reviews`)
- Modify: `T/M/catalog/CatalogApiTestBase.java` (lớp và thành viên dùng chung thành `public` hoặc `protected`), `T/M/catalog/TestFixtures.java` nếu chưa `public`
- Test: `T/M/review/TestReviewTest.java`

**Interfaces:**
- Consumes: bốn hàm của `TestPublishingService` ở Task 3.
- Produces:
  - `TestReviewService`: `TestReviewResponse submit(UUID actorId, UUID testId)`, `requestChanges(UUID actorId, UUID testId, String note)`, `publish(UUID actorId, UUID testId)`, `archive(UUID actorId, UUID testId, String note)`, `List<TestReviewResponse> myHistory(UUID actorId, UUID testId)`, `history(UUID testId)`
  - `ReviewAction { SUBMIT, REQUEST_CHANGES, PUBLISH, ARCHIVE }`
  - `ReviewNoteRequest(String note)`: bắt buộc, 1–1.000 ký tự sau khi bỏ khoảng trắng hai đầu, không có ký tự NUL
  - `TestReviewResponse(UUID id, ReviewAction action, UUID actorId, String note, Instant createdAt)`

- [ ] **Step 1: Viết `TestReviewTest`** (kế thừa `CatalogApiTestBase`):
  - `draftToPublished`: `learner` gửi duyệt, `reviewer` trả về kèm lý do, `learner` đọc lý do, sửa và gửi lại, `reviewer2` xuất bản. `learner2` thấy đề. Lịch sử trả `SUBMIT, REQUEST_CHANGES, SUBMIT, PUBLISH` đúng `actorId` và `note`, giống nhau ở hai route.
  - `authorCannotApprove`: `reviewer` đăng rồi tự xuất bản nhận 409 `OWN_TEST`, không có dòng `PUBLISH`. `reviewer2` xuất bản được.
  - `onlyReviewersPass`: năm route `/admin/tests` với ẩn danh 401, học viên 403. `learner2` gửi duyệt hoặc đọc lịch sử nháp của `learner` nhận 404.
  - `publishingNeedsItsOwnPermission`: tạo role tạm chỉ có `content:review` bằng `JdbcTemplate`, dọn sau test. `submit` thành công, `publish` và `archive` nhận 403, đề vẫn `IN_REVIEW`.
  - `failedStepLeavesNoHistory`: đề sai luật gửi duyệt nhận 422, xuất bản từ nháp nhận 409, ID lạ nhận 404. `test_review` không có dòng nào.
  - `concurrentPublishHappensOnce`: `reviewer` và `reviewer2` cùng xuất bản đề của `learner`, một 200, một 409, đúng một dòng `PUBLISH`.
  - `noteIsRequired`: thiếu, rỗng, toàn khoảng trắng, 1.001 ký tự nhận 400 ở `request-changes` và `archive`.
  - `archiveRemovesFromTheCatalog`: đề biến khỏi `/tests`, lịch sử có dòng `ARCHIVE` kèm lý do.
- [ ] **Step 2: Chạy `sh mvnw test -Dtest=TestReviewTest`, FAIL.**
- [ ] **Step 3: Viết code.** Mỗi hàm service là `@Transactional`: gọi `TestPublishingService` trước rồi lưu dòng lịch sử. Hai hàm lịch sử gọi `TestDraftService.get` hoặc `getSubmitted` trước để nhận 404 đúng luật. `TestReview` tự khai `id` UUID v7 và `createdAt` như `MediaAsset`, vì bảng không có `updated_at`. `testId` là cột UUID thường. Lịch sử sắp theo `id`. Controller đặt `@PreAuthorize` theo bảng API của spec, `publish` và `archive` đặt ở method.
- [ ] **Step 4: Bước hợp đồng** với `Submit test.bru`, `Request test changes.bru`, `Publish test.bru`, `Archive test.bru`, `List test reviews.bru`, `List my test reviews.bru`.
- [ ] **Step 5: Chạy `sh mvnw test -Dtest='TestReviewTest,Architecture*Test,ModulesTest'`, PASS. Commit** `feat(content): add the review workflow with its history (BAND-21)`

### Task 5: Nhập đề từ JSON

**Files:**
- Create trong `J/M/importing/`: `enumType/ImportStatus.java`, `entity/ImportJob.java`, `repository/ImportJobRepository.java`, `dto/response/ImportTestResponse.java`, `service/TestImportService.java`, `service/impl/TestImportServiceImpl.java`, `controller/TestImportController.java`
- Modify: `T/architecture/ArchitectureRulesTest.java`, `T/architecture/ArchitectureFixturesTest.java`, `docs/architecture/modules.md`, `backend/AGENTS.md`
- Test: `T/M/importing/TestImportTest.java`

**Interfaces:**
- Consumes: `TestDraftService.create(UUID, SaveTestRequest)`, `get(UUID, UUID)`, `delete` qua HTTP, cột `content_hash` từ Task 2.
- Produces:
  - `TestImportService.importTest(UUID actorId, SaveTestRequest request): ImportTestResponse`
  - `ImportTestResponse(boolean created, TestDraftResponse test)`
  - `ImportJobRepository.findByRequestedByAndContentHash(UUID, String): Optional<ImportJob>`

- [ ] **Step 1: Mở luật slice.** Trong `ArchitectureFixturesTest` thêm cặp cho luật 1: slice khác dùng `dto` thì được, dùng `policy` thì bị chặn. Chạy `sh mvnw test -Dtest='Architecture*Test'`, FAIL. Thêm `target.in("dto") || target.role.equals("enumType")` vào nhánh cùng module của `Location.allows`, PASS. Ghi luật mới vào mục "Module to chia mảng con" của `modules.md` và câu "Cross slices via service interfaces" của `backend/AGENTS.md`.
- [ ] **Step 2: Viết `TestImportTest`** (kế thừa `CatalogApiTestBase`):
  - `needsAnAccount`: ẩn danh 401, học viên 200.
  - `importsADraft`: đề IELTS và VSTEP. `created` là `true`, đề ở `DRAFT`, `sourceType` và `sourceRef` được giữ. `import_job` có `status` `COMPLETED`, đúng `test_id`, `requested_by`.
  - `importingAgainReturnsTheSameTest`: gửi lại y nguyên, gửi bản đảo thứ tự khoá và thêm khoảng trắng. Đều `created` là `false`, cùng `id`, một đề, một `import_job`.
  - `authorsDoNotShareImports`: `learner2` gửi cùng file, `created` là `true`, `id` khác.
  - `keepsLaterEdits`: nhập, đổi tiêu đề bằng PUT, nhập lại. Tiêu đề đã sửa còn nguyên.
  - `concurrentImportsCreateOneTest`: 8 request cùng lúc, lặp 5 vòng với nội dung khác nhau. Tất cả 200, cùng `id`, đúng một response có `created` là `true`.
  - `failureLeavesNothing`: dùng `JdbcTemplate` thêm tạm `CHECK (false) NOT VALID` vào `import_job` để `INSERT` hỏng sau khi đề đã được ghi, gỡ trong `finally`. Nhận 500, không có đề nào. Gỡ CHECK, gửi lại thì thành công.
  - `deletedDraftCanBeImportedAgain`: xoá bản nháp rồi nhập lại, `created` là `true`, `id` mới.
  - `differentContentIsAnotherTest`: đổi một đáp án thì ra đề khác.
  - `refusesMediaAndMalformedInput`: có `media` ở phần, nhóm hoặc câu nhận 400. JSON hỏng, thiếu `title` nhận 400. Không có đề nào được tạo.
- [ ] **Step 3: Chạy `sh mvnw test -Dtest=TestImportTest`, FAIL.**
- [ ] **Step 4: Viết code.**
  - Mã băm: đổi `SaveTestRequest` thành `JsonNode` bằng `JsonMapper` của Spring, lấy SHA-256 dạng hex của chuỗi JSON. Request đã qua record nên thứ tự khoá cố định.
  - Từ chối media: `json.findValues("media")` có mảng nào không rỗng thì ném `INVALID_REQUEST`.
  - Thứ tự: tìm theo người gửi và mã, thấy thì trả `drafts.get`. Không thấy thì trong một `TransactionTemplate` gọi `drafts.create` rồi `saveAndFlush` dòng `ImportJob`. `create` cũng dùng `TransactionTemplate` mặc định (`REQUIRED`) nên nhập chung vào transaction này. Bắt `DataIntegrityViolationException` **bên ngoài** transaction, tìm lại, vẫn không thấy thì ném lại lỗi gốc.
  - `ImportJob` kế thừa `BaseEntity`. `sourceType`, `sourceRef` chép từ request, `status` là `COMPLETED`. `ImportStatus` có đủ năm giá trị của CHECK trong V1.
- [ ] **Step 5: Bước hợp đồng** với `Import test.bru`, body là một đề `PART` ngắn tự đặt.
- [ ] **Step 6: Chạy `sh mvnw test -Dtest='TestImportTest,Architecture*Test,ModulesTest'`, PASS. Commit** `feat(content): import tests from JSON without duplicates (BAND-21)`

### Task 6: Tài liệu và bàn giao

**Files:**
- Modify: `docs/audit/legacy-endpoints.md`, `docs/architecture/modules.md`, `docs/architecture/database.md`, `docs/adr/004-exams.md`, `docs/adr/002-session.md`, `docs/adr/006-storage.md`, `docs/adr/011-web.md`

- [ ] **Step 1: Cập nhật tài liệu.**
  - `legacy-endpoints.md`: thay 7 dòng "BAND-21 quyết" và 2 dòng "Hoãn sang BAND-21" bằng kết quả trong spec.
  - `modules.md`: ranh giới `generation` và `topic` theo spec, gồm hai đề xuất về `topic_review` và `topic_id`.
  - `database.md`: `content_hash`, và lý do hai FK dùng `CASCADE`.
  - ADR-002: quyền `content:write` của `USER`. ADR-006: ngưỡng tải file và lý do chưa kiểm nội dung file.
  - ADR-004: người đăng không tự duyệt, phải qua chờ duyệt mới xuất bản, gỡ đề thay cho xoá.
  - ADR-011 F8: nội dung đề là Markdown, không lọc khi lưu, màn hình bắt buộc tắt HTML. Phần của BAND-29 giữ nguyên.
  - Kiểm link và đường dẫn. Commit `docs(content): record the review and import decisions (BAND-21)`.
- [ ] **Step 2: Kiểm toàn bộ.**
  - `backend/`: `sh mvnw -B verify`
  - `frontend/`: `bun run check-types && bun run lint && bun run test`
  - Gốc repo: `git diff --check main...HEAD`, gitleaks
  - Chạy thật bằng Compose trên cổng 32100–32108: nhập một đề Đọc, nhập lại, gửi duyệt, xuất bản bằng tài khoản duyệt, mở bằng một học viên khác. Dừng và xoá container đã bật.
- [ ] **Step 3: Bàn giao.** Khi owner yêu cầu thì push lên `origin`, mở PR tiếng Anh, chuyển Kaneo sang In Review kèm bằng chứng. Ghi vào BAND-22 câu hỏi về đề đã gỡ. Owner merge.
