# Thiết kế database v2

- Trạng thái: thiết kế BAND-6 (owner duyệt cả 9 module, 2026-12-21) đã thành migration Flyway V1 ở BAND-12. **Nguồn sự thật là migration** trong `backend/src/main/resources/db/migration/<module>/`; `db/*.sql` và sơ đồ giữ làm snapshot thiết kế, không sinh lại khi migration đổi
- Sơ đồ: [`db/bandup-db.drawio`](db/bandup-db.drawio) — mỗi module một trang
- DDL thiết kế: `db/<module>.sql` (dùng để sinh sơ đồ; V1 được chuyển từ đây, rồi bổ sung CHECK, UNIQUE và index FK)
- Sơ đồ được sinh lại từ DDL bằng `python3 tools/er-diagram/relayout_er.py docs/architecture/db` (chạy từ gốc repo): mỗi quan hệ nối **từ dòng khoá ngoại sang dòng khoá chính** (crow's foot), bảng cha bên trái, bảng con bên phải, mỗi đường một rãnh riêng. Sửa `.sql` rồi chạy lại, không kéo đường tay.
- `db/auth.sql`: schema `auth` của Better Auth, **chỉ để tham chiếu** (không đưa vào Flyway), vẽ ở trang identity. Liên kết `identity.app_user.auth_user_id` → `auth.user.id` là liên kết logic (nét đứt, không có FK).

## Quy ước

- Mỗi module một schema Postgres (tên schema = tên module).
- Tên bảng, cột: `snake_case`.
- Khoá chính: UUID v7.
- Thời gian: `timestamptz`, lưu UTC. Bảng có `created_at`, `updated_at` khi dữ liệu thay đổi được.
- Trạng thái và mã phân loại: `text` + `CHECK`, không dùng enum của Postgres.
- Dữ liệu cấu trúc linh hoạt (nội dung câu hỏi, đáp án, phản hồi AI, payload sự kiện): `jsonb`.
- **Không có khoá ngoại xuyên module**: cột trỏ sang module khác (`user_id`, `test_id`, `question_id`, ...) chỉ lưu ID.
- Khoá ngoại trong cùng module luôn có index.
- Bảng "trỏ tới đúng một trong nhiều cha" dùng các cột FK nullable + `CHECK (num_nonnulls(...) = 1)` (`content.media_asset`, `practice.ai_grading`).
- `room` và `community` theo cùng quy ước. `room` đã phát triển ở BAND-28, `community` có bạn bè từ BAND-94 và blog từ BAND-29.

## Tổng quan: 12 module, 142 bảng

| Module | Số bảng | Bảng |
|---|---|---|
| identity | 8 | app_user, learner_profile, role, permission, role_permission, user_role, plan_mail, api_token |
| control | 5 | feature, feature_person, setting, announcement, admin_action |
| intake | 4 | package, item, item_view, package_action |
| billing | 11 | plan, plan_feature, subscription, payment_order, payment_webhook_event, feature_usage, feature_hold, free_ai_claim, free_ai_day, plan_notice, bonus_use |
| content | 22 | test, question_print, section, question_group, question, media_asset, test_snapshot, test_snapshot_file, test_review, question_flag, import_job, import_file, generation_job, generation_try, generation_audio, running_ai_work, topic, topic_prompt, topic_idea, topic_expression, sentence_frame, lesson |
| practice | 15 | attempt, attempt_section, answer, mock_exam_run, score_result, ai_grading, speaking_session, speaking_answer, examiner, voice_sample, clip, clip_sentence, sentence_practice, sentence_try, placement_paper |
| vocabulary | 12 | deck, deck_submission, deck_submission_card, deck_review, deck_flag, vocab_item, review_state, review_log, vocab_import, idea_question, idea_exercise, missing_term |
| analytics | 7 | attempt_event, attempt_analysis, question_signal, user_baseline, skill_progress, question_stat, reported_score |
| engagement | 14 | goal_setting, activity, daily_activity, xp_item, xp_total, badge, league_week, league_member, league_place, friend_pair, reminder, notification, notification_comment, push_device |
| room | 22 | room, room_member, room_ban, room_invite, room_message, message_reaction, study_timer, study_session, study_interval, study_task, call_seat, call_track, call_view, call_hidden, call_lock, call_usage, call_measure, call_minutes, study_plan, plan_reminder, plan_score, room_report |
| community | 16 | post, post_publication, post_slug, post_review, post_image, tag, post_tag, post_reaction, saved_post, post_view_key, post_view, post_day_view, comment, report, friendship, block |
| monitor | 6 | visit, user_day, day_total, route_hour, failure, alert |

Không tính trong 142 bảng:

- Schema `auth` của Better Auth (`user`, `session`, `account`, `verification` + bảng plugin), do service auth quản lý.
- Schema `ai_cost` của ai-service (BAND-16): `price`, `operation`, `attempt`, cùng bảng `migration_history`.
- Bảng của framework: `flyway_schema_history` (mỗi schema); `event_publication` (Spring Modulith) và `jobrunr_*` trong schema kỹ thuật `platform` (BAND-14).

## Quyết định thiết kế đã duyệt

- Đề có 4 tầng `test → section → question_group → question`. `question_group` cho nhiều câu dùng chung hướng dẫn/audio (một hội thoại VSTEP Listening, "Questions 1–5" IELTS).
- `part_code`, `question_type` là chuỗi do adapter kỳ thi kiểm tra.
- Đề đã xuất bản **bất biến**; sửa = tạo bản nháp mới trỏ về bản cũ qua `derived_from_test_id`. Bài làm luôn trỏ đúng phiên bản đề.
- Điểm lưu trung tính: `raw_score`, `max_score`, `scaled_score`, `scale`, `level`, `is_estimate`, `scoring_policy` (có phiên bản).

## Migration (BAND-12)

- Schema `platform` migrate trước tiên từ `db/platform/`. Flyway tạo `event_publication` bằng DDL v2 chép nguyên văn từ Modulith. JobRunr tự migrate `jobrunr_*` vào schema này qua `table-prefix: platform.`. `PlatformDriftTest` đỏ khi nâng Modulith làm đổi DDL đó. JobRunr storage chỉ khởi động sau migration (`ModuleMigrationsInitializerDetector`).
- Mỗi schema có location `db/migration/<module>/`, bảng `flyway_schema_history` riêng và V1 riêng. Các bộ chạy tuần tự identity → intake → billing → content → practice → vocabulary → analytics → engagement → room → community, lỗi ở bộ nào thì ứng dụng không khởi động. `clean` tắt.
- BAND-13 dùng [provision.sql](../../auth/provision.sql) trong Compose để cấp trước các schema nghiệp vụ, schema auth, platform cho một role chung bandup_app (owner đổi ngày 22/12/2026), và ai_cost cho role riêng bandup_ai (BAND-76). Flyway chỉ quản lý các schema nghiệp vụ. [Migration auth](../../auth/migrations/) chạy bằng lệnh riêng, có history và checksum. [Migration ai_cost](../../ai-service/migrations/) theo cùng cách, chạy bằng `python -m bandup_ai.migrate`. Spring đọc ghi được bảng auth ở mức DB, ranh giới giữa hai service do code giữ.
- V1 chỉ có DDL. Dữ liệu tham chiếu của prod (role, permission, plan) được thêm bằng migration V2 ở BAND-19 và task billing.
- V2 của identity (BAND-19) thêm ba role, ba permission, cho phép `target_exam`, `target_level`, `ui_locale` trống và thêm `role.bootstrapped_at`. Seed dev không còn chứa role và permission, nên checksum của nó đổi: DB từng chạy profile `dev` trước BAND-19 phải tạo lại. DB chạy bằng Compose không bị ảnh hưởng.
- Cột JSON của đề thi (BAND-20) có hình dạng cố định, là các record trong `content.catalog.entity`: `section.content` `{passage, transcript}`, `question_group.content` `{text, options, transcript}`, `question.prompt` `{text, options}`, `question.answer_key` `{answers}`, `question.explanation` `{vi, en}`. `options` là mảng `{key, text}`. Chữ là Markdown, giao diện phải tắt HTML khi hiển thị.
- `practice.answer.response` (BAND-22) là `{choices, text}`: `choices` là mã lựa chọn, `text` là chữ điền hoặc bài viết. Trống khi chưa trả lời. Mỗi câu có sẵn một dòng `answer` từ lúc bắt đầu bài.
- `practice.score_result.scaled_score` và `scale` được phép trống khi chỉ có điểm thô (BAND-22). `attempt_section_id` trống là điểm của cả kỹ năng.
- Nhiều dòng `content.media_asset` có thể trỏ cùng một `object_key`, vì phiên bản mới dùng chung file với bản gốc. Chỉ xoá file khi không còn dòng nào trỏ tới.
- V3 của identity (BAND-21) thêm quyền `content:write` cho role `USER`.
- V2 của engagement (BAND-27) thêm `activity`: mỗi nguồn học trong một ngày là một dòng, nên event đến hai lần không bị cộng đôi. `daily_activity` là tổng của ngày và giữ mục tiêu của ngày đó. Bảng `streak` bị bỏ vì chuỗi ngày được tính khi đọc. `reminder` có tối đa một dòng cho mỗi người mỗi ngày.
- V3 của engagement (BAND-93) thêm `xp_item`: XP của một thẻ, câu hoặc đề trong một ngày, khoá chính bảo đảm mỗi thứ chỉ tính một lần mỗi ngày. `daily_activity.xp` là tổng của ngày sau khi áp trần. `xp_total` là tổng của người học, đồng thời là dòng bị khoá khi ghi hoạt động. `badge` chỉ thêm, không thu lại. Huy hiệu mới thêm giá trị vào `CHECK` của `code`.
- V4 của engagement (BAND-96) thêm giải đấu tuần. `league_week` có tối đa một dòng đang mở, và đó là dòng bị khoá khi xếp nhóm hay chốt tuần. `league_place` giữ nhóm, rồi XP, thứ hạng và kết quả khi chốt; sau đó không đổi dù XP đến muộn. `league_member` giữ hạng cả khi người học đã rời. `friend_pair` là bản sao từ `FriendshipChangedEvent`, chỉ nhận `revision` lớn hơn. `activity.studied_at` chỉ có ở câu nghe chép và nói theo, để mỗi phút đồng hồ không tính quá một phút học.
- V5 của engagement (BAND-55) thêm `notification`: khoá chính là id của việc đã xảy ra (dòng `test_review` hoặc `plan_notice`), nên event đến hai lần không ra hai dòng và không làm dòng đã đọc thành chưa đọc. Xếp theo `occurred_at`. Giữ 90 ngày. Không có cột nào cho biết ai duyệt.
- V6 của engagement (BAND-28) thêm hai loại thông báo `ROOM_INVITATION` và `STUDY_REMINDER`, bốn cột `room_id`, `room_name`, `person_name`, `starts_at`, và nguồn học `FOCUS`. Dòng `FOCUS` chỉ làm ngày đó có trong chuỗi ngày học khi đủ 5 phút tập trung. Nó không cộng phút vào mục tiêu ngày, không có XP và không tính giải đấu.
- V7 của engagement (BAND-29) thêm năm loại thông báo của blog, `post_id`, `post_slug` và `amount`. Bình luận chưa đọc ở cùng một bài hoặc đề nằm chung một dòng nhờ index duy nhất một phần, `amount` là số bình luận. `notification_comment` ghi bình luận nào đã báo cho ai, nên event đến hai lần chỉ tính một. Danh sách loại gồm cả hai loại của phòng học. Migration nào sửa `ck_notification_type` sau này phải giữ mọi loại đang có.
- V2 của room (BAND-28) thêm quyền vào kiểu bạn bè, mã 8 ký tự, giờ có mặt cuối, `room_ban` và `room_invite`. Bảng của V1 chưa có dòng nào ở production nên ràng buộc được đổi thẳng. Vào phòng thì khoá dòng `room`, nên hai người giành chỗ cuối chỉ một người được.
- V3 của room thêm `study_timer`: một dòng cho mỗi phòng hoặc mỗi người học một mình, giữ mốc hết giai đoạn, đọc lúc nào cũng tính lại được. `version` khiến hai người cùng bấm thì một lần bấm có hiệu lực. `room_message.client_id` do trình duyệt đặt nên gửi lại không ra tin đôi. Xoá tin là xoá chữ khỏi dòng, dòng ở lại.
- V4 của room thêm cuộc gọi. `call_seat` có tối đa một dòng đang mở cho mỗi người. `call_track` là thứ một người gửi, `call_view` là thứ một người nhận. `cut = DUE` nghĩa là backend còn phải bảo nhà cung cấp cắt luồng, `CallClockJob` làm lại tới khi được. `call_usage` cộng byte ước tính theo giờ, `call_measure` là số nhà cung cấp đo.
- V5 của room thêm lịch học, lời nhắc, điểm chia sẻ và báo cáo. `study_plan.starts_at` là buổi đang diễn ra hoặc sắp tới, tính từ `first_at` theo múi giờ của người tạo, nên đổi giờ mùa hè không làm lệch. `plan_score` chỉ trỏ tới bài làm, điểm đọc từ `practice` lúc xem. `RoomKeepJob` dọn: lịch một lần sau 7 ngày, điểm chia sẻ sau 30 ngày, tin nhắn sau 90 ngày, chỗ trong cuộc gọi sau 30 ngày, và người báo, ghi chú, chữ của báo cáo 90 ngày sau khi xử lý.
- V7 của identity (BAND-28) thêm quyền `room:moderate` cho role `ADMIN`.
- V2 của content (BAND-21) thêm `import_job.content_hash`, `UNIQUE (requested_by, content_hash)`: mỗi người nhập cùng một nội dung chỉ ra một đề. Có index cho `test.created_by`. FK từ `test_review` và `import_job` tới `test` là `ON DELETE CASCADE`, ngoại lệ so với mặc định `NO ACTION`. Hai bảng chỉ là sổ ghi của một đề và thuộc mảng con khác, nên `catalog` không tự xoá chúng được. Chỉ bản nháp mới xoá được, nên lịch sử của đề đã xuất bản không mất.
- V5 của content (BAND-59) thêm `WITHDRAW` vào `CHECK` của `test_review.action`: người đăng rút đề đang chờ duyệt về nháp.
- V6 của content (BAND-60) thêm `test_snapshot`: bản chụp JSON (record `TestContent`) của hai lần gửi duyệt gần nhất, xoá khi đề được xuất bản. `test_snapshot_file` là các file bản chụp đang giữ. File chỉ bị xoá khi cả `media_asset` lẫn bảng này không còn trỏ tới. Cả hai `ON DELETE CASCADE` theo đề. Lần gửi bị rút không giữ bản chụp khi còn bản cũ hơn.
- V7 của content (BAND-54) cho người học báo lỗi vào `question_flag`: thêm `test_id`, `reporter_id`, `note` (tối đa 500 ký tự); `question_id` trống là báo cả đề. Unique index một phần giữ mỗi người chỉ có một dòng đang mở cho mỗi câu và lý do. Bốn lý do cũ dành cho BAND-58, dòng của chúng không có `reporter_id`. Yêu cầu xoá tài khoản thì xoá theo `reporter_id`, như các bảng khác theo `user_id`. Không API nào trả về cột này.
- V8 của content (BAND-56) thêm nhập đề bằng AI. `import_job.exam_code` chỉ có ở lượt nhập bằng AI. `quota_held` chốt lúc bấm, để job nền không phải đoán người đó có là admin không. FK từ `import_file` tới `import_job` là `ON DELETE SET NULL`: xoá nháp thì lượt nhập mất theo, dòng file ở lại cho `ImportCleanupJob` xoá object trên MinIO trước rồi mới xoá dòng. Object xoá sau 30 ngày, chữ và `marks` xoá khi đề xuất bản. Khoá chính của `running_ai_work` bảo đảm mỗi người chỉ có một việc nhập hoặc sinh đề đang chạy.
- V9 của content (BAND-57) thêm sinh đề bằng AI. `generation_job` là một phần của đề: thử lại giữ nguyên dòng, tăng `attempt`, và `part` giữ phần đã đạt luật để không trả tiền viết lại. `part` xoá khi thành bản nháp, `marks` xoá khi đề xuất bản. FK tới `test` là `ON DELETE SET NULL`, job dọn xoá dòng mất đề. `generation_try` đếm 10 lượt mỗi ngày của người duyệt và sống lâu hơn việc sinh đề, nên xoá việc không lấy lại được lượt; giữ 2 ngày.
- V10 của content (BAND-57) thêm `generation_audio`: mỗi đoạn đọc của phần Nghe và file ghép là một dòng, có `object_key` từ trước khi đọc nên không object nào thiếu dòng. `size_bytes` trống nghĩa là chưa có trong kho, chạy lại chỉ đọc những dòng đó. `GenerationUpkeepJob` dọn khi việc đã xong hoặc đã mất và 15 phút không cấp URL ghi nào: xoá object trước, dòng sau, trừ file mà một đề đang dùng.
- V12 của content (BAND-97) thêm loại file `COVER` vào `media_asset`: ảnh bìa của một phần, tối đa một ảnh mỗi phần nhờ index duy nhất một phần. Bìa của đề là ảnh của phần đầu tiên có ảnh. API đề cho người làm bài không trả file này.
- V13 của content (BAND-100) thêm `test.intake_item_id`: đề vào từ mục nào của lô. Không có FK vì là module khác. Bản mới của đề giữ nguyên cột này, nên unique chỉ áp cho bản đầu: job nhận lô chạy hai lần vẫn chỉ ra một đề.
- V15 của content (BAND-102) thêm vào `lesson`: `intake_item_id`, `review_revision` (chỉ có khi bài từ lô đang chờ duyệt, đổi mỗi lần sửa) và `edit_version`.
- V16 của content (BAND-105) thêm `test.topic` và `CHECK` cho `test.difficulty`, cột có từ V1 mà chưa dùng. Cả hai do người soạn ghi và được để trống, nghĩa là chưa ai nói. Bản chụp cũ trong `test_snapshot` không có hai trường này, đọc ra là trống.
- V14 của content (BAND-100) thêm `question_print`: băm chữ của từng câu trong đề đã đăng, để báo câu trùng. Không chứa chữ của câu hỏi. `test.prints_version` là phiên bản luật băm; đề đăng trước đó là 0 và `QuestionPrintJob` băm dần. Đổi luật thì tăng `QuestionPrintPolicy.VERSION`.
- V11 của content (BAND-54) cho `question_flag.reporter_id` trống khi báo lỗi đã đóng. `ReporterForgetJob` xoá người báo sau 90 ngày kể từ lúc đóng, giữ lại câu, lý do và ghi chú. Báo lỗi đang mở luôn có người báo.
- V2 của practice (BAND-22) thêm index `attempt.user_id` và cho phép `scaled_score`, `scale` trống: hai cột cùng có hoặc cùng trống. V3 thêm bảng `dictation_sentence`, V5 đã xoá.
- V7 đến V10 của practice (BAND-76) thêm phòng nói. `speaking_session` giữ một buổi: đề, chế độ, giám khảo, lượt đã giữ, và mã băm của vé, không bao giờ giữ vé. Mỗi người có tối đa một buổi đang mở (index duy nhất). `speaking_answer` giữ từng câu trả lời: `phrases` trống là im lặng, null là máy không nhận ra. Bản ghi nằm ở MinIO, hết hạn sau 30 ngày. `ai_grading` dùng chung cho Viết và Nói, phân biệt bằng `kind`. `examiner` giữ gương mặt: chỉ `shared` mới hiện cho người khác. V10 thêm phòng của buổi nói, ảnh chân dung của giám khảo và `voice_sample`, câu mẫu của từng giọng: Azure đọc một lần, mọi người nghe chung file đó.
- V4 của content và V5 của practice (BAND-85) thêm bài ngắn và luyện từng câu. `content.lesson` không phải đề thi nên đứng riêng, một dòng một file nghe. `practice.clip` chép tên và lời từ content, `id` là ID của section, question_group hoặc lesson. Mốc câu trống khi chưa có AI. `clip.preparation_id` là khoá yêu cầu gửi ai-service. `sentence_practice.last_result` giữ chữ đã gõ hoặc điểm từng âm, không bao giờ có âm thanh. `sentence_try` giữ mọi lần thử, chỉ thêm không sửa, theo ADR-008. Mỗi dòng phát một `SentencePracticedEvent` cùng `id`. Lời đổi thì `sentence_practice` bị xoá, `sentence_try` thì không. V5 xoá bảng `dictation_sentence` mà không chép dữ liệu sang: trước khi deploy phải kiểm bảng này trên VPS còn trống.
- V1 của intake (BAND-100) thêm cổng nhận nội dung. `UNIQUE (sender_id, sender_ref)` và `content_hash` của `package`: gửi lại thì nhận lô cũ, cùng mã mà khác nội dung thì bị từ chối. `item.data` là JSON người gửi đưa, xoá sau 30 ngày. `item.checked_version` là phiên bản máy đã kiểm; nội dung sửa sau đó thì phải có người xem. `item_view` ghi người duyệt đã mở mục nào, ở lần gửi duyệt nào. Mỗi lô chỉ có một `package_action` đang chạy, nhờ unique index một phần.
- V2 của billing (BAND-23) thêm năm gói, đổi `plan_feature.monthly_quota` thành `quota` không được trống, thêm `quota_period`, đổi `feature_usage.period_start` sang thời điểm, thêm trạng thái `REFUNDED`, ba bảng `feature_hold`, `free_ai_claim`, `free_ai_day`, và index cho `payment_order.user_id`. Gói giá 0 không thể mở bán. Seed dev chỉ còn mở bán ba gói tháng, nên DB từng chạy profile `dev` phải tạo lại. Migration không dùng `ON CONFLICT`: giữ lại giá cũ trong im lặng tệ hơn báo lỗi.
- V3 của billing (BAND-62) thêm index `feature_hold (user_id, created_at)` để biết người mua đã dùng gì từ lúc trả tiền, và bảng `plan_notice` cho lời nhắc sắp hết hạn (BAND-61).
- V5 của billing (BAND-62) bỏ cột `plan.is_active`: mọi gói tháng luôn được bán. `CHECK` mới buộc gói tháng phải có giá.
- V4 của billing (BAND-56) thêm lượt `AI_TEST_IMPORT` cho năm gói.
- V4 của identity (BAND-23) thêm quyền `billing:manage` cho role `ADMIN`.
- V5 của identity (BAND-92) thêm năm cột của trang công khai vào `app_user`: `handle`, `handle_changed_at`, `bio`, `cover_key`, `visible`. Mặc định ẩn. `CHECK` không cho `visible` khi chưa có `handle`. Hai người giành một `handle` thì `UNIQUE` quyết định.
- V6 của identity (BAND-61) thêm `plan_mail`, thư nhắc gói sắp hết hạn, ở `PENDING`, `SENT` hoặc `SKIPPED`. Khoá chính `notice_id` là mã của `billing.plan_notice`, nên event đến hai lần không tạo hai thư. `user_id` không có khoá ngoại: thiếu người nhận thì thư bị bỏ, không lỗi.
- V9 của identity (BAND-100) thêm `api_token`. Chỉ lưu SHA-256 của token. FK tới `app_user` là `ON DELETE CASCADE`: xoá người dùng là xoá token. `last_used_at` chỉ chính xác tới phút.
- V10 của identity (BAND-102) thêm quyền `idea:manage` chỉ cho role `ADMIN`.
- V2 của vocabulary (BAND-25) thêm index `deck.owner_id`. FK `vocab_item → deck`, `review_state → vocab_item`, `review_log → review_state` là `ON DELETE CASCADE`, ngoại lệ so với mặc định `NO ACTION`: xoá bộ hoặc xoá thẻ là xoá luôn lịch sử ôn. `review_log` thêm `activity` (cách trả lời) và `confused_item_id` (thẻ bị chọn nhầm, `ON DELETE SET NULL`). Trò chơi mới thêm giá trị vào `CHECK` của `activity`.
- V3 của vocabulary (BAND-64) thêm `review_log.answer_id`, `UNIQUE (review_state_id, answer_id)`: trình duyệt đặt mã cho từng câu trả lời, nên gửi lại khi mất phản hồi không tính hai lần. Cột cho phép trống vì dòng cũ không có mã, API thì bắt buộc.
- Mỗi thẻ có sẵn hai dòng `review_state` ở `NEW` từ lúc được thêm, một dòng mỗi chiều (BAND-25). Trước câu trả lời đầu tiên, `due_at` là giờ thêm thẻ, `stability` và `difficulty` trống. `reviewed_at` là giờ người học trả lời, không phải giờ server nhận. `review_log.is_correct` để trống, `rating` đã cho biết đúng hay sai.
- V4 của vocabulary (BAND-65) thêm `review_state.schedule_version` và cho `review_log` giữ mức nhớ dự đoán cùng lịch đã tính ở mỗi câu trả lời. Phiên bản khác với code thì lịch được tính lại từ `review_log`, đọc theo `id` vì đó là thứ tự đã tính. Dòng `review_log` cũ để trống các cột này.
- V6 của vocabulary (BAND-66, BAND-97) thêm `CLOZE` (điền chỗ trống) vào `CHECK` của `review_log.activity`, kỷ lục ghép cặp `deck.match_best_ms` của chủ bộ thẻ, và ảnh bìa `deck.cover_object_key`. Bộ được chép trỏ chung một file, nên file chỉ bị xoá khi không còn bộ nào dùng.
- V5 của vocabulary (BAND-82) thêm bảng `idea_question` với 24 câu hỏi tự soạn. Câu đã có không sửa chữ, vì bài viết trỏ tới nó: muốn đổi thì thêm câu mới. `idea_exercise.question_id` thay `topic_prompt_id`, thêm ngôn ngữ giải thích, model, phiên bản chỉ dẫn và mã lỗi. Index duy nhất một phần cho mỗi người học tối đa một bài đang chờ AI. FK `missing_term → vocab_item` là `ON DELETE SET NULL`: xoá thẻ hoặc cả bộ thì từ trở lại chưa lưu. FK `missing_term → idea_exercise` là `ON DELETE CASCADE`.
- V7 của vocabulary (BAND-102) thêm chia sẻ có duyệt. `deck_submission` và `deck_submission_card` là bản chụp lúc gửi duyệt; người học chỉ đọc bản `PUBLISHED`, không đọc `vocab_item` của chủ bộ. Hai unique index một phần giữ mỗi bộ một bản chờ và một bản đã quyết định. `deck_review` là lịch sử, `deck_flag` là báo lỗi, `DeckReporterForgetJob` xoá người báo 90 ngày sau khi đóng. Bộ đang chia sẻ được chép thành bản đã duyệt, giữ nguyên id thẻ.
- V8 của vocabulary (BAND-102) thêm `idea_question.status` và `intake_item_id`. Câu đang có thành `PUBLISHED`. Gỡ câu là `ARCHIVED`, không xoá, vì bài viết của người học trỏ tới nó.
- V9 của vocabulary (BAND-105) thêm vào `vocab_item` và `deck_submission_card`: họ từ, đồng nghĩa, trái nghĩa, bậc A1 đến C2, chủ đề, câu gốc. `source_ref` là chữ, ví dụ tên sách và trang: không có liên kết thật từ thẻ tới bài đọc.
- `deck.visibility = PUBLIC` là bộ trong kho chung (BAND-69); nội dung mọi người thấy nằm ở `deck_submission` từ V7. Người học chép về thành bộ riêng, nên mỗi bộ vẫn chỉ có một người ôn và lịch sử không dùng chung. Câu mới của `idea_question` được thêm qua API: người thêm khoá dòng đầu tiên để `position` không trùng, và FK từ `idea_exercise` chặn xoá câu đã có người trả lời.
- V9 của engagement (BAND-102) thêm `notification.deck_id` và ba loại `DECK_PUBLISHED`, `DECK_RETURNED`, `DECK_ARCHIVED`.
- V2 của analytics (BAND-26) thêm bảng `attempt_analysis`, một dòng mỗi bài làm: khoá dòng này thì mọi lần tính của bài chạy lần lượt. `attempt_event` thêm `schema_version`, `session_id`, `seq`, `elapsed_ms`, đổi `attempt_section_id` thành `section_id` và thay danh sách loại sự kiện; `id` do trình duyệt đặt nên gửi lại không tính hai lần. `question_signal` thêm `part_code`, `reasons`; `inferred_confidence` được phép trống khi thiếu dữ liệu. `question_type` ở đây là dạng trả lời (`ONE`, `MANY`, `TEXT`, `OPEN`), thứ duy nhất `ContentApi` cho biết.
- V2 của community (BAND-94) thêm bảng `block` có chiều, nên `friendship` không còn trạng thái `BLOCKED`. Dòng `friendship` ở lại với trạng thái `ENDED` khi hết quan hệ: nó là khoá của cặp đó và giữ `quiet_until`, hạn 30 ngày sau khi bị từ chối. `revision` tăng mỗi lần phát event, để bên nghe bỏ qua event cũ.
- V3 đến V6 của community (BAND-29) thêm blog, bình luận và báo cáo. `post` là bản tác giả đang làm, `post_publication` là bản mọi người đọc và chỉ có dòng khi bài đang công khai: danh sách, tìm kiếm, sitemap và ảnh chỉ đọc từ bảng này, nên bài nháp, riêng tư hay bị gỡ không thể lọt ra. `post` đổi cột mà không chép dữ liệu vì chưa có gì từng ghi vào đó. FK trong nhóm bài viết là `ON DELETE CASCADE`: xoá bài là xoá hết những gì của bài. `post_view` giữ người đã được tính trong ngày dưới dạng HMAC với khoá của ngày đó. Hết ngày thì khoá bị xoá và các dòng đi theo, còn `post_day_view` giữ tổng. Bình luận dưới đề luôn có `part_code`: người mới nộp một phần không đọc được bình luận về phần khác. V6 gộp cảm xúc `LOVE` vào `LIKE`. Chi tiết trong [spec BAND-29](../superpowers/specs/2026-12-26-band-29-blog-design.md).
- V7 của community (BAND-103) thêm `post.intake_item_id`: bài vào từ mục nào của lô.
- V8 của identity (BAND-29) thêm quyền `blog:write` cho role `USER`, `blog:review` cho `CONTENT_REVIEWER` và `ADMIN`.
- V6 của practice và V3 của analytics (BAND-95) thêm điểm xuất phát. `attempt.mode` nhận thêm `PLACEMENT`, `score_result.scoring_policy` nhận thêm `VSTEP_PLACEMENT_V1`. Unique index một phần giữ mỗi người chỉ có một bài đầu vào chưa bỏ cho mỗi đề. `placement_paper` giữ đề đang dùng cho mỗi kỹ năng. `reported_score` giữ điểm thi cũ do người học nhập và chỉ thêm dòng: bộ có `reported_at` mới nhất của một kỳ thi được dùng.
- Seed dev ở `db/dev/<module>/`, ghi vào `flyway_seed_history` (có hàng baseline version 0), chỉ chạy khi profile `dev`. Bật `dev` cùng `prod` thì ứng dụng từ chối khởi động.
- Ràng buộc thêm so với thiết kế: `CHECK` cho mọi cột có tập giá trị đóng (không gồm cột do adapter kiểm: `part_code`, `question_type`, `difficulty`, `target_level`), `UNIQUE` cho idempotency, một gói ACTIVE mỗi người, `community.comment` và `community.report` thuộc đúng một đối tượng, `friendship` một dòng cho mỗi cặp. Mọi FK trong module có index. Chi tiết trong [spec BAND-12](../superpowers/specs/2026-12-21-band-12-flyway-v1-design.md).
- Chưa có index cho truy vấn nghiệp vụ (ví dụ theo `user_id`); thêm bằng migration mới khi module được port và có truy vấn đo được.
- Sau V1 chỉ thêm migration mới, không sửa V1.

## Khi migration lỗi

1. Ứng dụng dừng với thông báo `Flyway migration failed for schema <tên>`. Postgres chạy DDL trong transaction nên bộ lỗi được hoàn tác; các schema đứng trước nó đã xong.
2. Xem `SELECT version, success, checksum FROM <schema>.flyway_schema_history` của schema lỗi và các schema trước đó.
3. Sửa bằng migration mới, không sửa file đã chạy trên môi trường nào (checksum sẽ lệch và `validate` lỗi). Trước thay đổi không đảo được thì sao lưu và thử restore.

## Còn phải làm

- Phong cách sơ đồ (màu, font, kiểu tiêu đề bảng) theo template `RoleCue-Database-Diagram.drawio`: chỉ là việc **trình bày**, không chặn thiết kế; chờ owner gửi file.
