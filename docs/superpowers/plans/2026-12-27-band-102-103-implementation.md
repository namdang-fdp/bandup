# Cổng nạp nhận thêm loại và MCP: plan từng bước

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** bộ thẻ, câu hỏi "Biến ý thành câu", bài nghe và blog đi qua cổng nạp; AI nối thẳng qua MCP; người học chia sẻ được bộ thẻ, có người duyệt.

**Architecture:** mỗi loại là một `IntakeHandler` trong module sở hữu nội dung. Mỗi module tự có thêm trạng thái chờ duyệt, một `revision` cho mỗi lần gửi và một số phiên bản. `intake` chỉ thêm `reviewPermission()` và MCP.

**Tech Stack:** như đợt trước, thêm `spring-ai-starter-mcp-server-webmvc` 2.1.1 và `commonmark`.

**Spec:** [thiết kế](../specs/2026-12-26-intake-gate-design.md), [bản giao việc](2026-12-27-band-102-intake-types-mcp.md). File này chỉ ghi điều hai bản kia để ngỏ.

## Global Constraints

- Migration: `vocabulary` từ V7, `identity` V10, `engagement` V9, `community` V7, `content` V15. Bruno `seq` 640 đến 679. Quyền mới: mã `…209` (`idea:manage`), `…210` (`lesson:send`); #80 đã dùng `…207`, `…208`.
- Migration chỉ thêm, để bản backend cũ vẫn chạy trong lúc nâng cấp.
- Không sửa V7, V8 của `engagement`. V9 viết lại hai ràng buộc, giữ mọi loại của #80 và #85.
- Máy yếu: mỗi lần một việc nặng, qua `flock ~/.cache/bandup-heavy.lock`, chỉ chạy lớp test liên quan. Không chạy test khi compose đang bật.
- JPA, không SQL thô trong Java. Đủ `vi` và `en`. Chữ của người gửi hiện dạng chữ thường.

## Review Focus

1. Chủ sửa bộ thẻ giữa lúc người duyệt xem và lúc đăng: phải đăng đúng bản đã xem.
2. Gỡ cả lô khi bộ thẻ đã được gửi bản mới: gỡ bản đang đăng, không bỏ sót.
3. Người duyệt (không phải admin) với câu hỏi: không xem, trả về hay đăng được lô `IDEA_QUESTION`.
4. Phiên đăng nhập (cookie) gọi `/api/v1/mcp`: không chạm được công cụ nào.
5. Xoá bộ gốc, thay ảnh, gỡ bản chung: ảnh bìa chỉ mất khi không còn ai dùng.

## Task 1: Quyền xem lô theo loại

`IntakeHandler.reviewPermission()`, mặc định `content:review`. Thiếu quyền thì lô không có trong danh sách và trả 404 ở mọi route duyệt. Test: `PackageReviewTest` với một loại giả cần quyền khác.

## Task 2: Chia sẻ bộ thẻ có duyệt

- `V7__deck_review.sql`: `deck.intake_item_id` (unique), `deck_submission` (bản chụp; `IN_REVIEW`, `PUBLISHED`, `ARCHIVED`), `deck_submission_card`, `deck_review` (lịch sử), `deck_flag`. Mỗi bộ có tối đa một bản chờ và một bản đã đăng hoặc đã gỡ. Chụp mọi bộ đang `PUBLIC`.
- Bản chụp lấy **lúc gửi**, nên người duyệt đăng đúng thứ đã xem. Id chung vẫn là id của bộ, nên link cũ còn đúng.
- `deck.visibility` giữ lại, chỉ đổi khi đăng hoặc gỡ, và quyết định bộ nào không tính vào mức 100.
- Chủ: `POST /decks/{id}/submit`, `POST /decks/{id}/withdraw`, `GET /decks/{id}/reviews`, `DELETE /shared-decks/{id}` (chủ hoặc `content:publish`). `PUT /shared-decks/{id}` bỏ.
- Người duyệt: `GET /admin/decks`, `GET /admin/decks/{id}`, `POST …/publish`, `POST …/return`, `POST …/archive`.
- Báo lỗi: `POST /shared-decks/{id}/flags`, `GET /admin/deck-flags`, `POST /admin/deck-flags/{id}/resolve`, `…/dismiss`. Quên người báo sau 90 ngày, như với đề.
- Test: `SharedDeckTest`, `DeckReviewTest`, `DeckFlagTest`, `DeckMigrationTest`, `DeckCoverTest`.

## Task 3: Loại `DECK`

`DeckIntakeServiceImpl`, dữ liệu là `CreateDeckRequest`. `DUPLICATE_TERM` khi từ lặp trong bộ; `DUPLICATE`, `DUPLICATE_IN_PACKAGE` khi hơn nửa số từ đã có. Không nhận file. Test: `DeckIntakeTest`.

## Task 4: Loại `IDEA_QUESTION`

`identity/V10`, `vocabulary/V8`. Trạng thái `DRAFT`, `IN_REVIEW`, `PUBLISHED`, `ARCHIVED`. `submit: false` bị từ chối với `SUBMIT_REQUIRED`, vì câu hỏi riêng tư không ai thấy. `GET /admin/idea-questions/{id}`, `POST …/publish`. Test: `IdeaIntakeTest`, `IdeaQuestionTest`.

## Task 5: Loại `LESSON`

`content/V15`: `intake_item_id`, `review_revision`, `edit_version`. Quyền gửi `lesson:send`. Test: `LessonIntakeTest`.

## Task 6: MCP

Năm công cụ trong `intake`, gọi `IntakeTypeService` và `PackageService`. Mở đúng `/api/v1/mcp`, đòi `intake:send`. Test: `McpTest` (không token, cookie, nhánh con, `submit`, lỗi có mục và trường).

## Task 7: Gộp #80, thông báo của bộ thẻ

Gộp `origin/feature/band-29-blog` khi CI của nó xanh. `engagement/V9`: `DECK_PUBLISHED`, `DECK_RETURNED`, `DECK_ARCHIVED`. Sinh lại `openapi.json`, kiểu của web, Bruno.

## Task 8: Giao diện

`features/intake/types.ts` khai báo từng loại. Trang mới: `/admin/decks`, `/admin/decks/[id]`, `/admin/decks/flags`, `/admin/ideas/[id]`. Mỗi trang đọc phải gọi `view`, nếu không thì nút đăng cả lô không bao giờ mở. Trang bộ thẻ: gửi duyệt, rút lại, lý do trả về, báo lỗi.

## Task 9: Trang nối AI

`/account/tokens/connect`: Claude Code, Codex, Claude trên web, câu mẫu. Chỉ ghi "đã chạy được" cho cái đã thử.

## Task 10: Loại `POST`

`community/V7`. Markdown đổi sang cây của `RichTextPolicy`; thứ không hỗ trợ bị từ chối kèm số dòng. Test: `PostIntakeTest`, `MarkdownPolicyTest`.

## Task 11: Nghiệm thu

Tài liệu, `/privacy`, Claude Code thật, trình duyệt thật, review cả nhánh, PR.
