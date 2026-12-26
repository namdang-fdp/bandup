# Cổng nạp dữ liệu và duyệt theo lô: plan từng bước

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Script hoặc agent gửi 40 đề bằng token; người duyệt xem mục nghi vấn và mẫu, đăng cả lô rồi gỡ lại được cả lô.

**Architecture:** Module `intake` giữ lô, mục, lượt xem và hành động duyệt. Nó không biết đề là gì: `content` cài đặt `IntakeHandler` và gọi các service duyệt đang có. Token đi qua một filter riêng đứng trước lớp CSRF.

**Tech Stack:** Spring Boot 4.2, Modulith, JPA, Flyway, JobRunr, MinIO; Next.js 16, shadcn, TanStack Query; FastAPI (`ai-service`); Python chuẩn cho script. Không thêm dependency.

**Spec:** [Cổng nạp dữ liệu](../specs/2026-12-26-intake-gate-design.md). [Bản giao việc](2026-12-26-band-100-intake-gate.md) giữ thứ tự, chỗ dễ sai và luật chung; file này chỉ ghi điều hai bản kia để ngỏ.

## Global Constraints

- Migration: `intake` V1, `identity` V9, `content` V13 và V14, `engagement` V8. ADR-016, sửa ADR-002. Bruno `seq` 620 đến 659.
- Thường: 20 mục/lô, 20 lô/ngày, 2 MB. Nạp lớn: 200 mục/lô, 500 lô/ngày, 10 MB.
- Token: mặc định 90 ngày, tối đa 365. Database chỉ lưu SHA-256. Không ghi token vào log.
- Mẫu: 10% mục đạt, từ 3 đến 10, lấy hết khi có ít hơn 3 mục đạt.
- AI giải lại: tối đa 1 USD/ngày, nằm trong mức 2 USD/ngày. Khi làm giữ `AI_PROVIDER=fake`.
- JSON của mục xoá sau 30 ngày. Chữ trên màn hình đủ `vi` và `en`, không viết "sắp có".
- JPA, không SQL thô trong Java. Mọi route có `@PreAuthorize`, mô tả springdoc và một file Bruno.
- Việc nặng chạy qua `flock ~/.cache/bandup-heavy.lock`. Trong lúc làm chỉ chạy đúng lớp test liên quan; chạy đủ bộ ở Task 13.
- Sau mỗi lần đổi API: `sh mvnw test -Dtest=OpenApiSpecTest -Dopenapi.write=true` rồi `bun run api:types`.

## Review Focus

1. Gửi lại một lô có audio: file tải lại có khoá mới, dễ bị 409 oan. Mong đợi: nhận lại lô cũ (Task 8).
2. Một mục sai kiểu dữ liệu, ví dụ chữ ở chỗ số. Mong đợi: chỉ mục đó hỏng, không phải cả lô 400 (Task 3).
3. Hai người duyệt cùng bấm đăng một lô. Mong đợi: một lượt chạy, người kia nhận `PACKAGE_BUSY` (Task 9).
4. Đề trong lô đã được sửa thành bản mới rồi mới gỡ cả lô. Mong đợi: gỡ bản đang đăng, không bỏ sót (Task 9).
5. Hai lô khác `senderRef` nhưng cùng nội dung, đều chờ duyệt. Mong đợi: đăng lô sau thì các đề trùng bị bỏ lại (Task 9).

---

## Đợt 1: BAND-100

### Task 1: Khung module

**Files:** tạo `modules/intake/{package-info,api,api/dto,event}`, `db/migration/intake/V1__baseline.sql`, `docs/adr/016-intake.md`. Sửa `ModuleMigrations`, `auth/provision.sql`, `ArchitectureRulesTest`, `ModulesTest`, `BaselineSchemaTest`, `modules.md`, `backend/AGENTS.md`, `database.md`, `docs/adr/README.md`.

**Interfaces — Produces:**

```java
public interface IntakeHandler<T> {
    String type();                 // "TEST"
    Class<T> dataType();
    T example();
    String sendPermission();       // "content:write"
    String publishPermission();    // "content:publish"
    /** Một danh sách phát hiện cho mỗi mục, đúng thứ tự gửi. */
    List<List<IntakeFinding>> check(boolean submit, List<T> items);
    /** Gọi lại cùng itemId thì trả bản đã tạo. */
    IntakeContent create(UUID senderId, boolean limited, UUID itemId, T data);
    void submit(UUID senderId, UUID itemId);
    /** Mục có nội dung đã bị xoá thì không có trong kết quả. */
    Map<UUID, IntakeContent> contents(Collection<UUID> itemIds);
    void publish(IntakeActor actor, UUID packageId, UUID itemId, UUID revision);
    void giveBack(IntakeActor actor, UUID packageId, UUID itemId, UUID revision, String note);
    void retract(IntakeActor actor, UUID packageId, UUID itemId, String note);
    IntakeUpload upload(UUID senderId, boolean bulk, String kind, String contentType);
}
record IntakeFinding(boolean blocking, String code, String part, Integer group, Integer question, String text, UUID contentId) {}
record IntakeContent(UUID contentId, String title, String state, UUID revision, int version) {}  // DRAFT, IN_REVIEW, PUBLISHED, ARCHIVED
record IntakeActor(UUID id, boolean ownAllowed) {}
record IntakeUpload(String key, String url, Map<String, String> fields, Instant expiresAt) {}
```

`api.dto` chỉ được chứa record, nên trạng thái là chuỗi có ghi giá trị trong Javadoc.

Bốn bảng: `package` (`UNIQUE (sender_id, sender_ref)`, `content_hash`, `bulk`, `submit`, nguồn), `item` (`UNIQUE (package_id, ref)`, `data` được trống, `state` PENDING/CREATED/REJECTED, `checked_version`, `findings` jsonb), `item_view` (PK `item_id, reviewer_id, revision`), `package_action` (loại, `own_allowed`, `note`, `items`, `results`, `status`; unique một dòng `RUNNING` mỗi lô).

- [ ] Sửa `LEVEL`: `identity` 0, `billing` 0, `intake` 1, `content` 2, `practice` và `vocabulary` 3, `analytics`, `engagement`, `community` 4. Thêm `intake` vào danh sách của `ModulesTest`, và `TABLES` của `BaselineSchemaTest`: `intake` 4.
- [ ] Chạy `ModulesTest,ArchitectureRulesTest,BaselineSchemaTest`: đỏ vì chưa có module.
- [ ] Tạo module, migration; thêm `intake` ngay sau `identity` trong `MODULES` và `provision.sql`. Chạy lại: xanh.
- [ ] Viết ADR-016: cổng chung, interface có cả lệnh, thứ tự tầng. Commit `feat(intake): add the module and its tables (BAND-100)`.

### Task 2: Token

**Files:** `identity/V9__api_token.sql` (FK tới `app_user` có `ON DELETE CASCADE`), `ApiToken`, `ApiTokenService`, `ApiTokenController`, `common/security/{TokenAuthenticator,TokenFilter}`; sửa `SecurityConfiguration`, `SessionFilter`, `IdentityApi`, ADR-002. Test: `identity/ApiTokenTest`, `TokenFilterTest`.

**Interfaces — Produces:**

```java
interface TokenAuthenticator {                          // identity cài đặt
    record ApiToken(UUID id, boolean bulk) {}
    record Caller(Principal user, ApiToken token) {}    // user.permissions() = {"intake:send"}
    Optional<Caller> authenticate(String token);
}
boolean IdentityApi.hasPermission(UUID userId, String permission);  // đọc DB, bỏ qua quyền từ ADMIN
```

Route: `GET`, `POST /account/tokens`, `DELETE /account/tokens/{id}`. Token có dạng `bup_` + 32 byte ngẫu nhiên base64url. Tối đa 10 token còn hạn mỗi người. Mức nạp lớn cần `user:manage` lúc tạo và role ADMIN trong DB ở mỗi request.

`TokenFilter` đứng **trước** `CsrfFilter`, chạy khi có header `Authorization` và route không thuộc `PUBLIC_WRITES`. Thứ tự: trừ lượt IP → sai đường dẫn thì 401 → tra băm → trả lượt IP → trừ lượt người dùng → lệnh ghi phải có `Content-Length` (411) và không quá 2 MB hoặc 10 MB (413) → đặt principal. `SessionFilter` bỏ qua request có header này. CSRF chỉ miễn khi đúng `/api/v1/intake/**` và có header.

- [ ] Viết test: `opensOnlyIntakeRoutes` (GET và POST route khác đều 401), `ignoresTheCookieBesideAToken` (token sai + cookie đúng → 401), `needsNoOriginOrCsrf`, `stopsWhenRevoked`, `stopsWhenExpired`, `stopsWhenTheAccountIsSuspended`, `bulkStopsWithoutTheAdminRole`, `bulkNeedsAGrantedAdminSession`, `parallelBadTokensStayWithinTheAddressLimit`, `goodTokensGiveTheAddressBack`, `refusesABodyOverTheLimitOfItsLevel`, `storesAndLogsNoToken`.
- [ ] Chạy: đỏ. Cài đặt. Chạy lại cùng `SessionTest,ApiRateLimitTest`: xanh. Commit.

### Task 3: Gửi lô

**Files:** `intake/{controller/IntakeController,service/PackageService,job/PackageJob,job/PackageUpkeepJob}`, entity và repository; sửa `application.yml`. Test: `intake/PackageTest` với `NoteHandler`, một loại giả chỉ nằm trong code test.

**Interfaces — Produces:** `GET /intake/types`, `GET /intake/types/{code}`, `POST /intake/check`, `POST /intake/packages` (202), `GET /intake/packages?senderRef=`, `GET /intake/packages/{id}`. Gửi và kiểm thử cần `intake:send`; xem thì token hoặc phiên đăng nhập đều được, chỉ thấy lô của mình.

- `max-document-length` tăng từ 5.000.000 lên 10.000.000. Đo heap khi gửi lô 10 MB với `-Xmx460m` (backend trên VPS có 768 MB, dùng 60%).
- Mục đọc riêng từng cái từ `JsonNode`, rồi chạy `Validator`.
- JSON Schema sinh bằng `ModelConverters.getInstance(true)` của springdoc, đổi `#/components/schemas/` thành `#/$defs/`.
- `submit: true` bắt buộc có nguồn. Băm nội dung tính trên cả request.
- `PackageJob`: lỗi dữ liệu thì mục thành `REJECTED`; lỗi tạm thời thì làm tiếp mục khác rồi ném lỗi để JobRunr chạy lại.
- `PackageUpkeepJob` mỗi 5 phút: xếp lại lô còn mục `PENDING` quá 10 phút, xoá `data` quá 30 ngày.

- [ ] Viết test: `newTypeNeedsNoChangeHere`, `oneBadItemLeavesTheOthers`, `wrongJsonTypeRejectsOnlyThatItem`, `sendingAgainGivesTheSamePackage`, `sameRefWithOtherContentIsRefused` (409 `SENDER_REF_USED`), `parallelSendsMakeOnePackage`, `aJobKilledAfterCreateFindsTheContent`, `aLostJobIsQueuedAgain`, `checkStoresNothing`, `limitsItemsAndPackagesByLevel`, `forgetsDataAfterThirtyDays`, `strangersSeeNothing`.
- [ ] Đỏ → cài đặt → xanh → commit.

### Task 4: Loại Đề

**Files:** `content/V13__intake_item.sql` (cột `test.intake_item_id`; unique khi `derived_from_test_id IS NULL`), `content/importing/service/impl/TestIntakeServiceImpl.java`; sửa `TestDraftService`, `ExamTest.revise`, `TestReviewService`. Test: `content/importing/TestIntakeTest`.

**Interfaces — Produces:** `TestDraftService.createFromIntake(UUID actorId, boolean limited, UUID itemId, SaveTestRequest request)`; `TestReviewService.publish`, `requestChanges`, `archive` nhận thêm `UUID packageId` (trống khi làm lẻ).

- Không dùng `importTest`: nó từ chối mọi đề có file.
- Bản mới của đề mang theo `intake_item_id`. `contents` trả bản đang đăng, không có thì trả bản mới nhất.
- `submit: false`: lỗi cấu trúc là **cần xem** và vẫn tạo nháp, như trên web. `submit: true`: lỗi cấu trúc là **chặn**, không tạo nháp.

- [ ] Viết test: `bulkSkipsTheDraftLimit`, `ordinaryKeepsTheDraftLimit` (`TOO_MANY_DRAFTS` nằm ở mục), `incompleteTestStaysADraftUnlessSubmitted`, `submitUsesTheReviewPath`, `creatingTwiceGivesOneTest`, `aNewVersionKeepsItsItem`, `senderWithoutContentWriteIsRefused`.
- [ ] Đỏ → cài đặt → xanh cùng `TestReviewTest,TestPublishingTest,DraftLimitsTest` → commit.

### Task 5: File đi kèm

**Files:** `IntakeController.upload`, `TestDraftService.createUpload(actorId, bulk, request)`. Test: thêm vào `TestIntakeTest`.

`POST /intake/uploads {type, kind, contentType}`. Mức thường dùng chung 30 file/ngày với web. Nạp lớn: 100 file/phút, 1.000 file/ngày. File không dùng nằm ở `tmp/`, MinIO xoá sau 1 ngày; bản đã chép mà lưu hỏng thì `save` đang xoá sẵn.

- [ ] Viết test: `listeningTestArrivesWithItsAudio`, `cannotUseTheUploadOfSomeoneElse`, `aMissingUploadRejectsOnlyThatItem`, `aFailedItemLeavesNoStoredFile`, `bulkMayUploadMoreThanThirty`.
- [ ] Đỏ → cài đặt → xanh → commit.

### Task 6: Tìm câu trùng

**Files:** `content/V14__question_print.sql` (`question_print(test_id, hash)`, PK cả hai cột, index `hash`; `test.prints_version`), `catalog/policy/QuestionPrintPolicy`, `catalog/service/DuplicateService`, `catalog/job/QuestionPrintJob`; sửa `TestPublishingServiceImpl.publish`. Test: `QuestionPrintPolicyTest`, `DuplicateTest`.

**Interfaces — Produces:** `QuestionPrintPolicy.prints(SaveTestRequest)`; `DuplicateService.find(List<Set<String>> prints)`.

- Băm = câu hỏi + chữ các lựa chọn, chuẩn hoá NFKC, chữ thường, chỉ giữ chữ và số. Câu không có đề riêng thì lấy chữ của nhóm + số câu. Dưới 15 ký tự thì bỏ qua.
- Băm lúc đăng. Đề đã đăng từ trước do job mỗi giờ băm, 50 đề một lượt, chạy lại được.
- Trùng từ 1 câu là **cần xem**: `DUPLICATE` kèm "18/40" và mã đề kia; trùng trong lô thì `DUPLICATE_IN_PACKAGE`.

- [ ] Viết test: `sameStemWithOtherOptionsIsNotADuplicate`, `ignoresCaseSpacesAndPunctuation`, `findsATestPublishedBeforeTheMigration`, `ignoresArchivedTests`, `findsCopiesInsideOnePackage`.
- [ ] Đỏ → cài đặt → xanh → commit.

### Task 7: Trang token và lô đã gửi

**Files:** `src/features/intake/{api,hooks,components}`, route `/account/tokens`, `/my/packages`, `/my/packages/[id]`; sửa `settings-tabs.tsx`, `messages/{vi,en}.json`. Test: `tests/unit/features/intake/{tokens,my-packages}.test.tsx`.

- [ ] Viết test: token chỉ hiện một lần và có nút chép; mức nạp lớn chỉ hiện khi có `user:manage`; thu hồi phải xác nhận; lô đang xử lý tự cập nhật; mục hỏng nói rõ phần, câu và lý do.
- [ ] Đỏ → cài đặt → xanh → `bun run lint`, `check-types` → commit.

### Task 8: Script gửi

**Files:** `tools/intake/{send.py,samples.py,test_send.py,README.md}`.

`BANDUP_URL=… BANDUP_TOKEN=… python3 tools/intake/send.py <thư mục> --title … --ref … --source BOOK --source-name … [--submit] [--check]`. Mỗi file JSON là một mục; `ref` là tên file. Trong JSON, `"file": "a.mp3"` được thay bằng `uploadKey`. Đặt `User-Agent` riêng, vì Cloudflare có thể chặn tên mặc định của Python.

Khoá file đã tải lưu theo SHA-256 của file trong `.bandup-uploads.json` cạnh thư mục. Script hỏi `GET /intake/packages?senderRef=` trước: lô đã có thì dùng lại khoá cũ, chưa có mà khoá quá 20 giờ thì tải lại.

- [ ] Viết test với server giả: `resendWithAudioKeepsTheKeys`, `oldKeysAreUploadedAgain`, `checkSendsNothingToPackages`, `neverPrintsTheToken`.
- [ ] `samples.py` sinh 40 đề: 31 đạt, 7 cần xem, 2 hỏng. README kèm đoạn hướng dẫn cho Claude Code và Codex. Commit.

---

## Đợt 2: BAND-101

### Task 9: API duyệt và thông báo

**Files:** `intake/{controller/PackageReviewController,service/PackageReviewService,job/PackageActionJob,policy/SamplePolicy}`, `intake/event/PackageDecidedEvent`, `api/IntakeApi`, `engagement/V8__package_notification.sql`, `PackageDecidedListener`; sửa ba event của đề, `TestReviewListener`, `NotificationServiceImpl`, `FlagResponse`. Test: `intake/PackageReviewTest`, `SamplePolicyTest`, `NotificationTest`.

**Interfaces — Produces:** `GET /admin/intake/packages`, `GET …/{id}`, `POST …/{id}/items/{itemId}/view`, `POST …/{id}/publish`, `/return`, `/retract` (202, trả hành động đang chạy). `IntakeApi.packagesOf(Collection<UUID> itemIds)` cho trang báo lỗi.

- Đọc cần `content:review`; đăng và gỡ cần `publishPermission()` của loại. Chỉ thấy lô `submit: true`.
- Nhóm của mục tính lúc đọc: hỏng, cần xem (có phát hiện, hoặc `version` khác `checked_version`), đạt.
- Mẫu: xếp mục đạt theo SHA-256 của lô + người duyệt + mục, lấy đủ số. Lượt xem gắn với `revision`, nên gửi duyệt lại thì phải xem lại.
- `publish` gửi `{items: [{id, revision}]}`. Chưa xem đủ mẫu: 409 `SAMPLES_UNREAD`. Job kiểm trùng lại trước khi đăng từng mục, và ghi lý do cho mục bị bỏ lại.
- Event của đề thêm `UUID packageId` **được phép trống**: event cũ còn trong hàng đợi lúc deploy không có trường này. Có `packageId` thì `TestReviewListener` bỏ qua, `PackageDecidedEvent` phát một lần khi hành động xong. Người gửi tự duyệt thì không báo.

- [ ] Viết test: `needsEverySampleOfThisReviewer`, `needsReviewItemsStayBehind`, `editedOrWithdrawnItemsAreSkippedWithAReason`, `singlePublishMeanwhileIsNotAnError`, `reviewersCannotPublishTheirOwnPackage`, `administratorsMay`, `twoReviewersStartOneAction` (`PACKAGE_BUSY`), `secondCopyIsNotPublished`, `retractTakesDownTheNewVersionToo`, `attemptsSurviveRetraction`, `fortyTestsSendOneNotification`, `singlePublishStillNotifies`, `oldEventsWithoutAPackageStillWork`, `flagsNameTheirPackage`.
- [ ] Đỏ → cài đặt → xanh → commit.

### Task 10: AI giải lại

**Files:** `ai-service/src/bandup_ai/generating.py` và `tests/contract/`; `content/generation/service/PartSolvingService` (tách từ `TestGenerationJob`), `AiBudgetPolicy`, `intake/api/IntakeSolver`. Test: `test_generating.py`, `TestGenerationTest`, `intake/SolveTest`.

**Interfaces — Produces:**

```java
interface IntakeSolver {   // content cài đặt
    String type();
    IntakeCost estimate(Collection<UUID> itemIds);              // record IntakeCost(BigDecimal expected, BigDecimal most)
    void requireReady(UUID actorId);
    void start(UUID actorId, UUID actionId);                    // trong transaction của hành động
    List<IntakeFinding> solve(UUID actorId, UUID itemId);
    void end(UUID actionId);
}
```

- `ai-service` thêm `/internal/v1/part-checks` (cùng cách giải, tên chi phí `test-intake-solution`) và `/internal/v1/part-check-estimates`. Không dùng chung tên `test-generation-solution`, vì khi đó không tách được trần 1 USD.
- `AiBudgetPolicy.FEATURES` thêm `test-intake-`. Trước mỗi lượt gọi: đã tiêu + mức tối đa của lượt này vượt 1 USD thì dừng, mục còn lại ghi `NOT_SOLVED`.
- Một hành động là một việc trong `running_ai_work`, giải lần lượt. Phần Nghe không có lời thì ghi `NO_TRANSCRIPT`, không gọi AI. Hành động treo quá 30 phút được `PackageUpkeepJob` kết thúc và trả chỗ.

- [ ] Viết test: `wrongKeyMovesTheItemToNeedsReview`, `stopsAtOneDollar`, `countsTowardsTheTwoDollars`, `listeningWithoutTranscriptIsNotSent`, `solvingTwiceIsFree`, `aLostJobFreesTheReviewer`, `textInATestCannotGiveOrders`. `TestGenerationTest` giữ nguyên và vẫn xanh.
- [ ] Đỏ → cài đặt → xanh → `uv run pytest`, `ruff`, `mypy` → commit.

### Task 11: Trang duyệt theo lô

**Files:** `features/intake/components/{package-queue,package-review,package-bar}.tsx`, route `/admin/intake`, `/admin/intake/[id]`; sửa `/admin/tests/[id]/page.tsx`, `test-review.tsx`, `test-flags.tsx`, `workspace-sidebar.tsx`, `notification-bell.tsx`, `messages`. Test: `package-review.test.tsx`, `test-review.test.tsx`.

`/admin/tests/[id]?package=…&item=…` hiện `PackageBar`: về lô, sang mục sau, các phát hiện của mục, và ghi lượt xem. Route ghép hai feature, `content` không import `intake`. Phím `J` sang mục sau, `P` đăng, `R` trả về; không nhận khi đang gõ hoặc đang mở hộp thoại, và có nút tương đương.

- [ ] Viết test: nút đăng khoá tới khi xem đủ mẫu; hiện nguồn của lô; hỏi lại trước khi đăng, gỡ và chạy AI; hiện chi phí trước khi chạy AI; mục bị bỏ lại hiện lý do; phím tắt không chạy khi đang gõ.
- [ ] Đỏ → cài đặt → xanh → commit.

### Task 12: Riêng tư và deploy

- [ ] `/privacy` (`vi`, `en`, đổi ngày): token (tên, hạn, lần dùng cuối), lô đã gửi và 30 ngày, đề chờ duyệt có thể được gửi tới Microsoft khi người duyệt bấm giải lại, ai xem được lô.
- [ ] `deploy/README.md`: hai lệnh SQL của schema `intake`, phải chạy trước khi merge PR release; `client_max_body_size` của nginx tối thiểu 11 MB. Chạy `bash deploy/check.sh`. Commit.

### Task 13: Nghiệm thu và PR

- [ ] Gộp `main`. Nếu #80, #83 đã merge: viết lại CHECK trong `engagement` V8 để **giữ các loại và cột của V6, V7** (không chỉ đổi số), đưa `room` lên bậc 5 trong `LEVEL`, sinh lại `openapi.json` và `schema.d.ts`.
- [ ] Chạy đủ: `sh mvnw verify`; `bun run lint`, `check-types`, `test`, `build`, `test:smoke`; `uv run pytest`; `python3 -m unittest discover tools/intake`; `bash deploy/check.sh`.
- [ ] Mở stack ở cổng 40004, ba biến `PAYOS_*` để trống. Đi hết đường nghiệm thu bằng ba tài khoản, chụp màn hình ở máy tính và 390 px, đủ hai ngôn ngữ. Gửi lại lô, xác nhận không trùng.
- [ ] Đọc lại toàn bộ diff, mở PR tiếng Anh, theo dõi CI tới khi xanh. Kaneo: In Review kèm tóm tắt.
- [ ] Tắt container, xoá volume, image và file tạm của mình.
