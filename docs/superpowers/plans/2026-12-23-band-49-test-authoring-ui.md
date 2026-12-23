# BAND-49 — Kế hoạch triển khai màn hình đăng đề và duyệt đề

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Gate:** chờ owner duyệt spec và Q1–Q5. Plan viết theo các đề xuất. Q1 khác thì sửa Task 2, Q2 khác thì sửa Task 7, Q3 khác thì sửa Task 3, Q4 khác thì tách Task 1 và 2.

**Goal:** Mọi người dùng soạn hoặc nhập đề rồi gửi duyệt, người duyệt đọc và xuất bản, hoàn toàn trên web.

**Architecture:** Backend thêm vài trường vào API BAND-21 và một số phiên bản chống ghi đè. Frontend thêm `features/content/`: form giữ cả cây đề trong React Hook Form, tự lưu bằng một hàng đợi một chỗ, lỗi cấu trúc lấy từ `problems` của API. Trang duyệt và trang xem đề đã gửi dùng chung một component chỉ đọc.

**Tech Stack:** Spring Boot 4, Java 25, Flyway. Next 16.5.3, React 19.3.1, TanStack Query 5, React Hook Form 7, zod 4, shadcn. Thêm `react-markdown@10.1.0`, `remark-gfm@4.0.1`.

**Spec:** [2026-12-23-band-49-test-authoring-ui-design.md](../specs/2026-12-23-band-49-test-authoring-ui-design.md)

## Global Constraints

- Theo [backend/AGENTS.md](../../../backend/AGENTS.md) và [frontend/README.md](../../../frontend/README.md). Không sửa migration đã có. Giữ 63 bảng. SQL nhiều dòng, từ khoá viết hoa.
- Nhánh `feature/band-49-test-authoring-ui`, một PR tiếng Anh. Commit tiếng Anh có `(BAND-49)`. Chỉ push lên `origin`, không merge.
- Mọi chữ nằm trong `messages/{vi,en}.json`, nhóm `content`, khoá giống nhau. Không có chữ hứa hẹn tính năng chưa chạy.
- Control lấy từ shadcn, icon từ Lucide, icon động từ lucide-animated, ảnh đại diện từ `@doan-labs/peek`. Mỗi màn một file. Không viết file CSS mới.
- Khi dựng màn dùng các skill `design-taste-frontend`, `impeccable`, `ui-ux-pro-max`, `transitions-dev`, trong khuôn design system và ảnh đã duyệt.
- Giao diện không tự kiểm luật kỳ thi. Lỗi cấu trúc chỉ lấy từ `problems`.
- Nội dung đề chỉ hiện qua `components/markdown.tsx` hoặc chữ thuần.
- Chữ trong fixture tự đặt, không chép từ đề thật.
- **Bước hợp đồng** khi đổi API: sửa file `.bru`, chạy `sh mvnw test -Dtest=OpenApiSpecTest -Dopenapi.write=true` trong `backend/`, `bun run api:types` trong `frontend/`, rồi `sh mvnw test -Dtest='ApiContractTest,OpenApiSpecTest'`, PASS.

Trong plan: `J` = `backend/src/main/java/com/bandup/modules`, `T` = `backend/src/test/java/com/bandup`, `F` = `frontend/src/features/content`, `U` = `frontend/tests/unit/features/content`, `P` = `frontend/src/app/(identity)/(workspace)/(menu)`.

## Review Focus

- Gõ tiếp trong lúc một lần lưu đang chạy: chữ mới không bị kết quả lưu ghi đè (Task 7).
- Lần lưu đã thành công nhưng mất phản hồi: lần thử lại nhận 409, người dùng vẫn giữ được bản ở tab này, kể cả audio (Task 7).
- Người đăng gửi bản mới trong lúc người duyệt đang đọc và chuyển qua lại giữa các tab: không xuất bản được bản chưa đọc (Task 9).
- File `.m4a` mà trình duyệt báo là `audio/x-m4a` hoặc để trống loại: vẫn tải lên được (Task 8).
- Đề nhập từ JSON có trường mà form không hiện, như thời lượng từng phần hay lời giải tiếng Anh: sửa và lưu không làm mất (Task 4).

---

### Task 1: Chặn hai tab ghi đè nhau

**Files:**
- Create: `backend/src/main/resources/db/migration/content/V3__test_edit_version.sql`
- Modify trong `J/content/catalog/`: `entity/ExamTest.java`, `dto/response/TestDraftResponse.java`, `controller/MyTestController.java`, `service/TestDraftService.java`, `service/impl/TestDraftServiceImpl.java`, `exception/CatalogError.java`, `mapper/TestMapper.java`
- Modify: `bruno/content/Replace test draft.bru`
- Test: `T/modules/content/catalog/TestDraftTest.java`, `CatalogApiTestBase.java`, `T/database/BaselineSchemaTest.java`

**Interfaces:**
- Produces: `TestDraftResponse.editVersion` (int). `PUT /my/tests/{testId}?editVersion=<int>`, bắt buộc. `CatalogError.TEST_CHANGED` 409. `TestDraftService.replace(UUID actorId, UUID testId, int editVersion, SaveTestRequest request)`

- [ ] **Step 1: Viết test.**
  - `BaselineSchemaTest`: `content` có `1, 2, 3`.
  - `CatalogApiTestBase.put(id, request)` đọc `editVersion` hiện tại rồi gọi. Thêm `put(String id, int editVersion, JsonNode request)`. Các lời gọi `PUT` tự viết trong `TestOwnershipTest` thêm `?editVersion=0`.
  - `TestDraftTest.refusesAStaleSave`: đề mới có `editVersion` 0. Lưu với 0: 200, trả 1. Lưu lại với 0: 409 `TEST_CHANGED`, đề trong DB giữ nguyên, file vừa promote bị xoá.
  - `TestDraftTest.countsASaveThatOnlyChangesQuestions`: chỉ đổi chữ một câu, `editVersion` vẫn tăng.
  - `TestDraftTest.parallelSavesKeepOne`: hai request cùng `editVersion`, đúng một cái 200.
  - `TestDraftTest.requiresTheVersion`: thiếu tham số nhận 400.
- [ ] **Step 2:** `sh mvnw test -Dtest='TestDraftTest,BaselineSchemaTest'`. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** Migration:

```sql
ALTER TABLE content.test
  ADD COLUMN edit_version integer NOT NULL DEFAULT 0;
```

  Kiểm số phiên bản hai lần: trước khi promote file, và lần nữa dưới khoá dòng. Tăng số ngay trong `rewrite`, để lần lưu chỉ đổi câu hỏi cũng được tính. Bản sao từ `revise` bắt đầu lại từ 0. `mapper.update` bỏ qua `editVersion`.
- [ ] **Step 4:** Bước hợp đồng, thêm `errors.TEST_CHANGED` vào cả hai file messages: "Đề vừa được sửa ở một tab khác." / "This test was just changed in another tab."
- [ ] **Step 5:** `sh mvnw spotless:apply && sh mvnw verify`, PASS. Commit `feat(content): refuse saves based on an outdated draft (BAND-49)`.

### Task 2: Tên, kỹ năng, lần duyệt gần nhất và luật chống đề trống

**Files:**
- Create: `J/identity/api/IdentityApi.java`, `T/modules/identity/IdentityApiTest.java`
- Create: `J/content/catalog/dto/response/LastReviewResponse.java`
- Modify: `J/identity/service/impl/IdentityServiceImpl.java`
- Modify trong `J/content/`: `catalog/repository/ExamTestRepository.java`, `catalog/dto/response/{ManagedTestResponse,TestDraftResponse}.java`, `catalog/mapper/TestMapper.java`, `catalog/service/impl/{TestDraftServiceImpl,TestCatalogServiceImpl}.java`, `review/dto/response/TestReviewResponse.java`, `review/mapper/TestReviewMapper.java`, `review/service/impl/TestReviewServiceImpl.java`
- Modify: `J/content/catalog/policy/ExamPolicy.java`, `T/modules/content/catalog/policy/ExamPolicyTest.java`
- Test: `T/modules/content/catalog/TestOwnershipTest.java`, `T/modules/content/review/TestReviewTest.java`

**Interfaces:**
- Produces:
  - `interface IdentityApi { Map<UUID, String> displayNames(Collection<UUID> userIds); }`. ID lạ thì không có trong map
  - `ManagedTestResponse` thêm `List<Skill> skills`, `String createdByName` (nullable), `LastReviewResponse lastReview` (nullable)
  - `LastReviewResponse(ReviewAction action, String note, Instant createdAt)`, `note` nullable
  - `TestDraftResponse` thêm `UUID createdBy`, `String createdByName` (nullable)
  - `TestReviewResponse` thêm `String actorName` (nullable)
  - `ExamTestRepository.findLastReviews(Collection<UUID> testIds)` trả `List<TestReview>`, mỗi đề một dòng có ID lớn nhất

- [ ] **Step 1: Viết test.**
  - `IdentityApiTest.returnsKnownNamesOnly`: hai người có thật và một ID lạ, map có đúng hai phần tử. Danh sách rỗng trả map rỗng.
  - `TestReviewTest.listsShowTheLastStep`: gửi rồi bị trả về, `GET /my/tests` có `lastReview.action = REQUEST_CHANGES` và đúng `note`. Gửi lại thì thành `SUBMIT`. Đề chưa gửi có `lastReview` null.
  - `TestReviewTest.authorsNeverSeeReviewerNames`: `GET /my/tests/{id}/reviews` có `actorName` null ở mọi dòng. `GET /admin/tests/{id}/reviews` có tên ở mọi dòng.
  - `TestOwnershipTest.reviewersSeeAuthors`: danh sách và chi tiết `/admin/tests` có `createdBy`, `createdByName`. `skills` của đề `FULL` là bốn kỹ năng theo thứ tự enum.
  - `ExamPolicyTest.reportsEmptyQuestions`: câu không có chữ ra `PROMPT_MISSING` tại câu đó. Câu `COMPLETION` để trống mà nhóm có `content.text`, và câu `DIAGRAM_LABELING` có ảnh ở nhóm, thì không báo. Lựa chọn trống của `MCQ_SINGLE`, `MULTI_RESPONSE`, `SPEAKING_SOLUTION` ra `OPTION_TEXT_MISSING`, trừ khi câu hoặc nhóm có ảnh. `MATCHING_INFORMATION` chỉ có `key` thì không báo. Mọi fixture hợp lệ cũ vẫn không có lỗi.
- [ ] **Step 2:** `sh mvnw test -Dtest='IdentityApiTest,TestReviewTest,TestOwnershipTest,ExamPolicyTest'`. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** Mỗi trang danh sách thêm đúng ba truy vấn (kỹ năng, lần duyệt, tên), không truy vấn theo từng dòng. Gom hàm nhóm kỹ năng đang nằm trong `TestCatalogServiceImpl` thành một chỗ dùng chung. `catalog` được đọc entity `TestReview` theo modules.md, nhưng không được dùng `TestReviewRepository` hay `TestReviewService` (sẽ thành vòng).
- [ ] **Step 4:** Bước hợp đồng. `sh mvnw spotless:apply && sh mvnw verify`, PASS, gồm test kiến trúc.
- [ ] **Step 5:** Commit `feat(content): return names, skills and the last review step (BAND-49)` và `feat(content): refuse tests with empty questions (BAND-49)`.

### Task 3: Nền chung cho frontend

**Files:**
- Move: `features/identity/components/workspace.tsx` → `src/components/workspace.tsx`. `FormError` → `src/components/form-error.tsx`. `features/identity/hooks/use-account.ts` → `src/lib/auth/use-account.ts`, lấy kiểu `Principal` và `ProfileResponse` thẳng từ `schema.d.ts` để `lib/` không import feature. Sửa mọi nơi import
- Create: `src/components/ui/square-pen.tsx`, `src/components/ui/clipboard-check.tsx` (lucide-animated, cùng kiểu handle với `user.tsx`; thiếu icon nào thì lấy icon động gần nghĩa nhất)
- Create: `src/components/markdown.tsx`, `features/identity/components/permission-gate.tsx`, `F/api/tests.ts`, `F/hooks/use-tests.ts`, `F/hooks/use-toast.ts`
- Modify: `P/admin/users/page.tsx`, `features/identity/components/workspace-sidebar.tsx`, `frontend/tests/smoke.ts`, `src/app/globals.css` (thêm token `skill-*`, `warning`, `warning-soft` còn thiếu từ `design/system/tokens.css`), `package.json`, `bun.lock`
- Test: `frontend/tests/unit/components/markdown.test.tsx`, `workspace-sidebar.test.tsx`

**Interfaces:**
- Produces:
  - `Workspace({ title, actions?, children })`
  - `Markdown({ children, className? }: { children: string; className?: string })`
  - `PermissionGate({ permission, children })`: server component lấy từ thân `admin/users/page.tsx`, giữ nhánh 401, `MFA_REQUIRED`, `REAUTH_REQUIRED`, 403, mất kết nối
  - `F/api/tests.ts`: `listTests(scope, filter)`, `getTest(scope, id)`, `getReviews(scope, id)`, `createTest(body)`, `saveTest(id, editVersion, body)`, `deleteTest(id)`, `importTest(body)`, `createUpload(kind, contentType)`, `submitTest(id)`, `reviseTest(scope, id)`, `requestChanges(id, note)`, `publishTest(id, submissionId)`, `archiveTest(id, note)`, với `type Scope = 'my' | 'admin'`. Kiểu lấy từ `schema.d.ts`: `TestDraft`, `ManagedTest`, `TestReview`, `SaveTest`
  - `use-tests.ts`: khoá truy vấn `['tests', scope, ...]`, `useTests(scope, filter)`, `useTestAction()` làm mới `['tests']` sau khi ghi

- [ ] **Step 1:** `bun install`, rồi `bun add react-markdown@10.1.0 remark-gfm@4.0.1`.
- [ ] **Step 2: Viết test.**
  - `markdown.test.tsx`: `<script>`, `<img src=x onerror=…>`, `<iframe>` không tạo phần tử nào, chữ vẫn đọc được. `[x](javascript:alert(1))` không còn `href` chạy được. `![x](https://tracker.test/a.png)` không tạo `img`. Link `https` có `target="_blank"` và `rel="noopener noreferrer nofollow"`. Bảng, chữ đậm, `a < b` hiện đúng.
  - `workspace-sidebar.test.tsx`: có "Đề của tôi" khi có `content:write`, "Duyệt đề" chỉ khi có `content:review`. Ở `/my/tests/abc` mục "Đề của tôi" có `aria-current`. Ở `/account/security` chỉ mục Bảo mật được chọn, không phải Hồ sơ.
- [ ] **Step 3:** `bun run test`. Expected: FAIL ở hai file trên.
- [ ] **Step 4: Cài đặt.** Mục đang chọn là mục có `href` dài nhất mà đường dẫn bằng nó hoặc bắt đầu bằng `href + '/'`. Smoke: đường dẫn `/my` cũng trả 307 khi chưa đăng nhập.
- [ ] **Step 5:** `bun run lint && bun run check-types && bun run test`, PASS. Commit `refactor(frontend): share the workspace frame and permission gate (BAND-49)` và `feat(frontend): render exam Markdown without HTML (BAND-49)`.

### Task 4: Khung đề và dữ liệu của form

**Files:**
- Create: `F/utils/exam-structure.ts`, `F/utils/test-form.ts`, `F/utils/problems.ts`, `F/schemas/test.ts`, `backend/src/test/resources/exam-skeletons.json`
- Test: `U/exam-structure.test.ts`, `U/test-form.test.ts`, `U/problems.test.ts`, `U/import-schema.test.ts`, `T/modules/content/catalog/TestDraftTest.java`

**Interfaces:**
- Produces:
  - `skeleton(choice: { examCode; kind; skill?; partCode?; title; sourceType; sourceRef? }): SaveTest`
  - `partsOf(examCode)`, `typesOf(examCode, partCode)`, `shapeOf(type): 'ONE' | 'MANY' | 'TEXT' | 'OPEN'`, `optionsOf(type): 'own' | 'group' | 'fixed' | 'none'`
  - `type TestForm`: cây giống `SaveTest`, mỗi media là `{ localId: string; kind; id?: string; uploadKey?: string; url: string }`
  - `toForm(test: TestDraft): TestForm`, `toRequest(form: TestForm): SaveTest`, `renumber(form: TestForm): TestForm`, `adoptMediaIds(form, saved: TestForm, response: TestDraft): TestForm`, `rebaseMedia(form, latest: TestDraft): { form: TestForm; dropped: number }`
  - `locate(problems, form): { path: string; section: number | null; code: string }[]`, `path` theo dạng React Hook Form (`sections.0.groups.1.questions.2`)
  - `importSchema`: zod, giới hạn đúng bằng `SaveTestRequest`, từ chối `media` không rỗng

- [ ] **Step 1: Viết test.**
  - `exam-structure.test.ts`: `skeleton` của mọi tổ hợp kỳ thi × (`FULL`, từng kỹ năng, từng phần) khớp `exam-skeletons.json`. VSTEP `FULL` có 12 phần, Nghe 8/12/15 câu, Đọc 10 mỗi bài, `durationSeconds` 10320 (172 phút). IELTS Đọc 13/13/14.
  - `TestDraftTest.acceptsWebSkeletons`: gửi từng đề trong file JSON đó, `problems` chỉ được có `ANSWER`, `AUDIO_MISSING`, `PASSAGE_MISSING`, `PROMPT_MISSING`, `OPTION_TEXT_MISSING`. Mã khác nghĩa là hai bên lệch nhau. Phần nào của khung cũng có ít nhất một lỗi, để không phần trống nào được đánh dấu xong.
  - `test-form.test.ts`:
    - `toRequest(toForm(test))` giữ `durationSeconds` của phần, `title`, lời giải `en`, `content.text`, `transcript` ở nhóm, media ở câu hỏi.
    - `renumber`: Đọc bắt đầu lại từ 1 sau Nghe, câu `MULTI_RESPONSE` hai đáp án chiếm hai số, `PART` giữ số bắt đầu 21.
    - `adoptMediaIds`: thêm một câu và một ảnh sau khi chụp bản lưu, media cũ nhận `id` mới theo `localId`, ảnh mới giữ `uploadKey`.
    - `rebaseMedia`: ghép theo đường dẫn URL, bỏ phần chữ ký. File không còn thì bị bỏ và đếm vào `dropped`.
  - `problems.test.ts`: `sections[0].groups[1].questions[2]`, mã phần bị thiếu và chuỗi rỗng đều ra đúng chỗ. Mã lạ hiện câu chung. Mọi mã trong hai lớp `ExamPolicy` có chữ ở cả vi và en.
  - `import-schema.test.ts`: `examCode` sai báo đường dẫn `examCode`. Tên trống, câu số 0, `media` có phần tử đều bị từ chối. Body mẫu trong `Import test.bru` được nhận.
- [ ] **Step 2:** `bun run test`. Expected: FAIL.
- [ ] **Step 3: Cài đặt** các hàm thuần trên, không có React. `toRequest` bỏ `localId` và `url`, gửi `id` nếu có, nếu không thì `uploadKey`. Mã lỗi cần chữ: `DURATION_MISSING`, `PART_UNKNOWN`, `PART_DUPLICATED`, `PART_EXTRA`, `PART_ORDER`, `PART_MISSING`, `QUESTION_TYPE`, `QUESTION_COUNT`, `IMAGE_MISSING`, `NUMBERING`, `AUDIO_MISSING`, `PASSAGE_MISSING`, `OPTIONS`, `ANSWER`, `GROUP_COUNT`, `PROMPT_MISSING`, `OPTION_TEXT_MISSING`.
- [ ] **Step 4:** `bun run test` và `sh mvnw test -Dtest=TestDraftTest`, PASS. Commit `feat(frontend): build exam skeletons and the test form model (BAND-49)`.

### Task 5: Đề của tôi

**Files:**
- Create: `P/my/tests/page.tsx`, `F/components/my-tests.tsx`, `F/components/test-list.tsx`
- Test: `U/my-tests.test.tsx`

**Interfaces:**
- Consumes: `useTests`, `Workspace`, `PermissionGate`
- Produces: `TestList({ scope, statuses, defaultStatus?, renderActions, empty })`: tab, ô tìm, kỳ thi, phân trang 20, trạng thái tải, rỗng và lỗi. Task 9 dùng lại

- [ ] **Step 1: Viết test.** Đề bị trả về có nhãn "Cần sửa" và lý do, lý do chứa `<b>` hiện thành chữ. Gõ tìm kiếm đổi URL sau 300 ms và về trang đầu. Rỗng do bộ lọc có nút bỏ lọc, chưa có đề nào thì hiện Bu. Xoá cần xác nhận rồi mới gọi API. 409 `TOO_MANY_DRAFTS` khi tạo phiên bản mới hiện đúng câu.
- [ ] **Step 2:** `bun run test my-tests`. Expected: FAIL.
- [ ] **Step 3: Cài đặt** theo ảnh 1. Bộ lọc nằm trong `useSearchParams`, giá trị lạ trên URL coi như không lọc. Tạo phiên bản mới xong thì vào thẳng đề mới.
- [ ] **Step 4:** Chạy test, lint, check-types, PASS. Commit `feat(frontend): list my tests (BAND-49)`.

### Task 6: Tạo đề và nhập file

**Files:**
- Create: `P/my/tests/new/page.tsx`, `F/components/new-test.tsx`, `F/components/import-test-dialog.tsx`
- Test: `U/new-test.test.tsx`, `U/import-test.test.tsx`

**Interfaces:**
- Consumes: `skeleton`, `importSchema`, `createTest`, `importTest`

- [ ] **Step 1: Viết test.**
  - Ba bước: chọn VSTEP, một kỹ năng, Nghe, nhập tên, gửi đúng `skeleton(...)` một lần dù bấm đúp. Quay lại một bước giữ lựa chọn. Đổi kỳ thi bỏ phần không thuộc kỳ thi mới.
  - File không phải JSON, quá 5 MB, sai trường: báo đúng lỗi, không gọi API. Sai trường thì hiện đường dẫn trường. `created: false` thì mở đề cũ kèm toast "Bạn đã nhập file này rồi". Chọn lại đúng file vừa sửa vẫn đọc lại.
- [ ] **Step 2:** `bun run test new-test import-test`. Expected: FAIL.
- [ ] **Step 3: Cài đặt** theo ảnh 2. File mẫu tạo từ `skeleton` của một bài Đọc VSTEP Phần 1, tải bằng Blob, tên `bandup-de-mau.json`.
- [ ] **Step 4:** Chạy test, lint, check-types, PASS. Commit `feat(frontend): start a test from a skeleton or a file (BAND-49)`.

### Task 7: Tự lưu

**Files:**
- Create: `F/hooks/use-autosave.ts`
- Test: `U/use-autosave.test.tsx`

**Interfaces:**
- Consumes: `saveTest`, `toRequest`, `adoptMediaIds`, `rebaseMedia`
- Produces: `useAutosave(form: UseFormReturn<TestForm>, test: TestDraft)` trả `{ state: 'saved' | 'dirty' | 'saving' | 'failed' | 'conflict' | 'closed'; savedAt: Date | null; error: unknown; problems: Problem[]; flush(): Promise<boolean>; takeLatest(): Promise<void>; keepMine(): Promise<void> }`. `flush` trả `true` khi mọi thay đổi đã lưu

- [ ] **Step 1: Viết test** với đồng hồ giả:
  - Gõ liên tục chỉ lưu một lần, 2 giây sau lần gõ cuối.
  - Gõ trong lúc đang lưu: chữ mới còn nguyên, lần lưu thứ hai chạy sau khi lần đầu xong và gửi `editVersion` mới.
  - Media nhận `id` mới sau khi lưu, lần lưu kế tiếp không gửi `uploadKey` cũ.
  - 503: `failed`, giữ chữ, `flush` lưu lại được. Không tự lặp vô hạn.
  - 409 `TEST_CHANGED`: `conflict`, dừng tự lưu. `takeLatest` thay form bằng bản trên server. `keepMine` đọc bản mới, ghép media bằng `rebaseMedia` và lưu với `editVersion` mới.
  - Mất phản hồi của lần lưu đã thành công, thử lại nhận 409, `keepMine` giữ chữ và audio.
  - 409 `TEST_NOT_EDITABLE` hoặc 404: `closed`, không gửi nữa.
  - Tên trống: gửi tên đã lưu gần nhất.
  - Còn thay đổi chưa lưu thì `beforeunload` bị chặn. Rời trang trong app thì lưu nốt.
- [ ] **Step 2:** `bun run test use-autosave`. Expected: FAIL.
- [ ] **Step 3: Cài đặt.** Theo dõi form bằng `form.subscribe`, không làm cả trang vẽ lại khi gõ. Sau khi lưu chỉ cập nhật media bằng `setValue`, không `reset`, để không mất con trỏ.
- [ ] **Step 4:** Chạy test, PASS. Commit `feat(frontend): save drafts while typing (BAND-49)`.

### Task 8: Form soạn đề

**Files:**
- Create: `P/my/tests/[id]/page.tsx`, `F/components/my-test.tsx`, `F/components/test-editor.tsx`, `F/components/markdown-field.tsx`, `F/components/media-field.tsx`, `F/hooks/use-upload.ts`
- Test: `U/test-editor.test.tsx`, `U/media-field.test.tsx`

**Interfaces:**
- Consumes: Task 4 và Task 7
- Produces: `MyTest({ id })` chọn `TestEditor` khi `DRAFT`, ngược lại `TestView` (Task 9, tạm hiện tên và trạng thái cho đến khi có). `useUpload(kind)` trả `{ upload(file), progress, cancel, error }`. `mediaType(file: File): string | null`

- [ ] **Step 1: Viết test.**
  - `test-editor.test.tsx`: chỉ phần đang chọn nằm trong DOM. Bấm chữ B đặt `answers: ['B']`. Đổi chữ một lựa chọn không đổi đáp án. Dạng nối lấy lựa chọn của nhóm. Dạng điền thêm và xoá cách viết. Đổi dạng câu từ có đáp án sang Viết thì xoá đáp án. Thêm hoặc xoá câu thì đánh số lại. Lỗi `ANSWER` ở câu 10 hiện tại câu 10 và số đếm hiện ở phần. Bấm "Gửi duyệt" khi còn lỗi: mở đúng phần và đưa focus vào câu sai đầu tiên, không gọi API. Hết lỗi: `flush` rồi mới `submit`. 422 `TEST_INVALID` khi gửi cập nhật danh sách lỗi.
  - `media-field.test.tsx`: `mediaType` nhận `.m4a` với loại `audio/x-m4a`, `audio/mp4` và rỗng, đều ra `audio/mp4`. `.mp3` với `audio/mp3` ra `audio/mpeg`. File 51 MB, `.wav`, ảnh 6 MB bị chặn trước khi gọi `createUpload`. Mọi trường của form ký được gửi trước, file sau cùng. 429 hiện số giây. Huỷ thì không gắn gì.
- [ ] **Step 2:** `bun run test test-editor media-field`. Expected: FAIL.
- [ ] **Step 3: Cài đặt** theo ảnh 3.
  - `useFieldArray` dùng `keyName: 'rowKey'`, vì mặc định nó ghi đè trường `id`.
  - Tải file bằng `axios` thường, không dùng `apiClient`, để cookie và header CSRF không gửi sang MinIO.
  - Truy vấn đề đang soạn đặt `staleTime: Infinity`, `refetchOnWindowFocus: false`.
  - Audio và ảnh lỗi thì lấy lại URL một lần theo `id`. Không đổi `src` sau mỗi lần lưu, để audio đang nghe không bị ngắt.
  - Đáp án là `radiogroup` hoặc nhóm `checkbox` có nhãn. Lý do trả về gần nhất lấy từ `getReviews('my', id)`.
- [ ] **Step 4:** Chạy test, lint, check-types, PASS. Commit `feat(frontend): write a test part by part (BAND-49)` và `feat(frontend): attach audio and pictures to a test (BAND-49)`.

### Task 9: Hàng chờ và trang duyệt

**Files:**
- Create: `P/admin/tests/page.tsx`, `P/admin/tests/[id]/page.tsx`, `F/components/review-queue.tsx`, `F/components/test-review.tsx`, `F/components/test-view.tsx`, `F/components/review-history.tsx`
- Modify: `F/components/my-test.tsx`
- Test: `U/test-review.test.tsx`, `U/test-view.test.tsx`

**Interfaces:**
- Consumes: `TestList`, `Markdown`, `PermissionGate`, `useAccount`
- Produces: `TestView({ test }: { test: TestDraft })` chỉ đọc, `ReviewHistory({ reviews })`, `useReviewedTest(id)` trả `{ test, reviews, submissionId }`

- [ ] **Step 1: Viết test.**
  - `test-review.test.tsx`: lịch sử được gọi và trả lời xong rồi mới gọi đề. Cửa sổ lấy lại focus không tải lại. Xuất bản gửi đúng `submissionId` đã đọc. 409 `SUBMISSION_OUTDATED` tải lại và hiện lời nhắc, nút xuất bản không tự bấm lại. Đề của mình không có nút xuất bản và trả về. Thiếu `content:publish` thì không có nút xuất bản và gỡ. Trả về và gỡ cần ghi chú, 1.001 ký tự bị chặn. Đề về nháp lúc đang mở (404) hiện trang không tìm thấy.
  - `test-view.test.tsx`: đáp án đúng có chữ "Đáp án đúng", không chỉ có màu. Đoạn văn và câu hỏi chứa `<img onerror>` không tạo `img`. Đủ sáu kiểu câu hiện được.
- [ ] **Step 2:** `bun run test test-review test-view`. Expected: FAIL.
- [ ] **Step 3: Cài đặt** theo ảnh 4. `useReviewedTest` lấy cả hai trong một `queryFn`, lịch sử trước, `staleTime: Infinity`, `refetchOnWindowFocus: false`, `refetchOnReconnect: false`. `submissionId` là dòng `SUBMIT` cuối. Link nghe hết hạn thì chỉ lấy URL mới, và chỉ khi dòng `SUBMIT` cuối chưa đổi.
- [ ] **Step 4:** Chạy test, lint, check-types, PASS. Commit `feat(frontend): review, publish and archive tests (BAND-49)`.

### Task 10: Nghiệm thu trên trình duyệt và tài liệu

**Files:**
- Modify: `frontend/README.md` (cấu trúc, cách hiện nội dung đề, quy tắc tự lưu), `design/coverage.md`, `docs/adr/011-web.md` (ghi component Markdown)
- Create: `design/evidence/band-49/*.png`

- [ ] **Step 1:** Dựng stack của worktree ở cổng 34900–34908. Trong `.env` local đặt `INITIAL_ADMIN_EMAIL` và `ADMIN_MFA_REQUIRED=false`. Tạo ba tài khoản qua màn đăng ký và Mailpit: admin, người duyệt, người đăng. Cấp `CONTENT_REVIEWER` ở `/admin/users`.
- [ ] **Step 2:** Đi hết luồng trong bảng nghiệm thu của spec, một lượt tiếng Việt và một lượt tiếng Anh, bằng Chrome qua proxy. Dùng MP3 và M4A tự tạo.
- [ ] **Step 3:** Kiểm quyền bằng `curl` có cookie của người đăng: HTML của `/admin/tests/{id}` không chứa tên đề. Kiểm đề độc hại trên trang duyệt: không có request ra ngoài, không lỗi console.
- [ ] **Step 4:** Mở hai tab và thử cả hai lựa chọn. Soạn một câu chỉ bằng bàn phím. Chụp ở 360 và 1440 px. Đo cỡ body của một đề VSTEP `FULL` đã điền.
- [ ] **Step 5:** `sh mvnw verify` trong `backend/`. `bun run lint && bun run check-types && bun run test && bun run build && bun run test:smoke` trong `frontend/`. Tất cả PASS.
- [ ] **Step 6:** Cập nhật tài liệu, kiểm link. Commit `docs(content): record the test authoring screens (BAND-49)`. Dừng stack, xoá volume, image và profile Chrome đã tạo cho việc thử.
- [ ] **Step 7:** Khi owner cho phép: push lên `origin`, mở PR tiếng Anh, chuyển Kaneo sang In Review kèm tóm tắt.
