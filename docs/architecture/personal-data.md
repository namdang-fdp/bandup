# Dữ liệu người dùng nằm ở đâu

Danh sách này nói mỗi cột trỏ tới một người và mỗi loại file ra sao khi tài khoản bị xoá (BAND-79). `PersonalDataInventoryTest` đọc chính file này: bảng, cột hay loại file mới mà không có ở đây thì CI đỏ.

Cách khai báo khi thêm bảng: thêm một dòng cho mỗi cột trỏ tới người, sửa phần xoá của module sở hữu bảng (`*ErasureServiceImpl`), rồi thêm dữ liệu mẫu vào `backend/src/test/resources/erasure/<schema>.sql`. `AccountErasureTest` dựa vào dữ liệu mẫu đó để chứng minh không sót và không đụng tới người khác.

| Cách | Nghĩa |
|---|---|
| xoá | dòng mất hẳn |
| bỏ mã | dòng ở lại, không còn biết là ai. Cột bắt buộc có giá trị thì nhận mã chung `00000000-0000-0000-0000-000000000000` |
| giữ | mã người dùng ở lại, có lý do |
| hết hạn | tự mất trong thời gian ngắn |
| không phải người | mã của thứ khác, đi theo dòng của nó |

Xoá đề, bài viết, phòng của một người thì những gì người khác viết ngay trong đó cũng mất (bình luận dưới bài viết, tin nhắn trong phòng không còn ai). Bài làm của người khác trên đề bị xoá còn nguyên điểm và câu trả lời.

## `auth` (auth)

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `auth.account.accountId` | xoá | cả dòng, theo `auth.user` |
| `auth.account.userId` | xoá | cả dòng, theo `auth.user` |
| `auth.challenge.subject` | xoá | cả dòng |
| `auth.session.ipAddress` | xoá | cả dòng, theo `auth.user` |
| `auth.session.userAgent` | xoá | cả dòng, theo `auth.user` |
| `auth.session.userId` | xoá | cả dòng, theo `auth.user` |
| `auth.user.email` | xoá | cả dòng |
| `auth.user.id` | xoá | cả dòng |
| `auth.user.image` | xoá | cả dòng |
| `auth.user.name` | xoá | cả dòng |
| `auth.verification.identifier` | xoá | cả dòng |
| `auth.verification.value` | xoá | cả dòng |
| `auth.audit_log.actor_id` | bỏ mã | nhật ký bảo mật ở lại, chỉ còn việc gì xảy ra và lúc nào |
| `auth.audit_log.email_hash` | bỏ mã | nhật ký bảo mật ở lại, chỉ còn việc gì xảy ra và lúc nào |
| `auth.audit_log.ip_address` | bỏ mã | nhật ký bảo mật ở lại, chỉ còn việc gì xảy ra và lúc nào |
| `auth.audit_log.user_agent` | bỏ mã | nhật ký bảo mật ở lại, chỉ còn việc gì xảy ra và lúc nào |
| `auth.audit_log.user_id` | bỏ mã | nhật ký bảo mật ở lại, chỉ còn việc gì xảy ra và lúc nào |
| `auth.account.providerId` | không phải người | tên nhà cung cấp, loại việc |
| `auth.audit_log.event_type` | không phải người | tên nhà cung cấp, loại việc |

## `identity`

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `identity.api_token.user_id` | xoá | cả dòng |
| `identity.app_user.auth_user_id` | xoá | cả dòng |
| `identity.app_user.avatar_key` | xoá | file ảnh đại diện, ảnh bìa |
| `identity.app_user.cover_key` | xoá | file ảnh đại diện, ảnh bìa |
| `identity.app_user.display_name` | xoá | cả dòng |
| `identity.app_user.id` | xoá | cả dòng |
| `identity.learner_profile.user_id` | xoá | cả dòng |
| `identity.onboarding_mark.user_id` | xoá | cả dòng |
| `identity.plan_mail.user_id` | xoá | cả dòng |
| `identity.user_role.user_id` | xoá | cả dòng |
| `identity.account_erasure.ordered_by` | bỏ mã | lệnh xoá người khác vẫn còn |
| `identity.user_role.granted_by` | bỏ mã | quyền của người khác vẫn còn |
| `identity.account_erasure.user_id` | giữ | để biết đã xoá ai khi khôi phục bản sao lưu, 100 ngày sau khi xong thì dòng này bị xoá |
| `identity.account_erasure_step` | giữ | tên phần đã xoá và lúc nào, đi theo lệnh xoá |
| `identity.permission` | không phải người | dữ liệu tham chiếu |
| `identity.plan_mail.notice_id` | không phải người | mã kỹ thuật |
| `identity.role` | không phải người | dữ liệu tham chiếu |
| `identity.role_permission` | không phải người | dữ liệu tham chiếu |

## `platform` (phần dùng chung)

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `platform.deployment` | không phải người | phía nào đang phục vụ |
| `platform.erased_object.object_key` | xoá | như trên |
| `platform.erased_object.user_id` | xoá | ghi tạm file phải xoá, hết việc thì dòng cũng hết |
| `platform.event_publication.serialized_event` | xoá | event nào có mã người đó |
| `platform.event_publication.event_type` | không phải người | tên lớp |
| `platform.event_publication.listener_id` | không phải người | tên lớp |

## `ai_cost` (ai-service)

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `ai_cost.operation.user_id` | bỏ mã | dòng chi phí ở lại với mã chung, kết quả và dấu vân tay đầu vào bị xoá |
| `ai_cost.attempt` | giữ | số tiền từng lần gọi, theo `ai_cost.operation` |
| `ai_cost.budget_alert` | không phải người | cảnh báo hạn mức |
| `ai_cost.operation.request_id` | không phải người | mã lần gọi |
| `ai_cost.price` | không phải người | bảng giá |

## `control`

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `control.feature_person.user_id` | xoá | cả dòng |
| `control.admin_action.actor_id` | bỏ mã | việc quản trị ở lại |
| `control.announcement.created_by` | bỏ mã | việc quản trị ở lại |
| `control.feature.updated_by` | bỏ mã | giá trị đang dùng ở lại |
| `control.feature_person.created_by` | bỏ mã | việc quản trị ở lại |
| `control.setting.updated_by` | bỏ mã | giá trị đang dùng ở lại |
| `control.admin_action.target_id` | giữ | nhật ký quản trị phải nói đã làm gì với tài khoản nào, kể cả lệnh xoá này; chỉ có mã |

## `intake`

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `intake.item` | xoá | theo lô |
| `intake.item_view.reviewer_id` | xoá | cả dòng |
| `intake.package.sender_id` | xoá | cả lô và các mục bên trong |
| `intake.package.token_id` | xoá | theo lô |
| `intake.package_action.actor_id` | bỏ mã | cách xử lý lô của người khác ở lại |
| `intake.item_view.revision` | không phải người | mã kỹ thuật |
| `intake.package.sender_ref` | không phải người | mã người gửi tự đặt cho lô, đi theo lô |

## `billing`

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `billing.bonus_use.user_id` | xoá | cả dòng |
| `billing.feature_hold.user_id` | xoá | cả dòng |
| `billing.feature_usage.user_id` | xoá | cả dòng |
| `billing.plan_notice` | xoá | theo gói |
| `billing.subscription.user_id` | xoá | cả dòng |
| `billing.bonus_use.granted_by` | bỏ mã | lượt người đó tặng cho người khác vẫn dùng được |
| `billing.free_ai_claim.user_id` | bỏ mã | mã băm Google ở lại để không nhận lượt miễn phí lần nữa, mã người đổi thành mã ngẫu nhiên |
| `billing.free_ai_day` | giữ | số tổng theo ngày |
| `billing.payment_order.user_id` | giữ | đơn và giao dịch phải giữ, không có tên và email |
| `billing.payment_webhook_event` | giữ | giao dịch payOS, payload không có tên hay số tài khoản người trả |
| `billing.feature_hold.request_id` | không phải người | mã lần gọi |
| `billing.payment_webhook_event.provider_event_id` | không phải người | mã kỹ thuật |
| `billing.plan` | không phải người | dữ liệu tham chiếu |
| `billing.plan_feature` | không phải người | dữ liệu tham chiếu |

## `content`

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `content.generation_audio.object_key` | xoá | file, khi không còn dòng nào khác dùng |
| `content.generation_job.requested_by` | xoá | cả dòng và mọi thứ bên trong |
| `content.generation_try.user_id` | xoá | cả dòng và mọi thứ bên trong |
| `content.import_file.object_key` | xoá | file, khi không còn dòng nào khác dùng |
| `content.import_job.requested_by` | xoá | cả dòng và mọi thứ bên trong |
| `content.lesson.created_by` | xoá | cả dòng và mọi thứ bên trong |
| `content.lesson.media_object_key` | xoá | file, khi không còn dòng nào khác dùng |
| `content.lesson.poster_object_key` | xoá | file, khi không còn dòng nào khác dùng |
| `content.media_asset.object_key` | xoá | file, khi không còn dòng nào khác dùng |
| `content.question` | xoá | theo đề |
| `content.question_group` | xoá | theo đề |
| `content.question_print` | xoá | theo đề |
| `content.running_ai_work.user_id` | xoá | cả dòng và mọi thứ bên trong |
| `content.section` | xoá | theo đề |
| `content.test.created_by` | xoá | cả dòng và mọi thứ bên trong |
| `content.test_snapshot` | xoá | theo đề |
| `content.test_snapshot_file.object_key` | xoá | file, khi không còn dòng nào khác dùng |
| `content.question_flag.reporter_id` | bỏ mã | báo lỗi đã đóng ở lại và mất lời nhắn, báo lỗi đang mở thì xoá |
| `content.question_flag.resolved_by` | bỏ mã | cách xử lý báo lỗi ở lại |
| `content.test_review.actor_id` | bỏ mã | bước duyệt đề của người khác ở lại |
| `content.import_job.background_job_id` | không phải người | mã việc nền |
| `content.lesson.intake_item_id` | không phải người | mã mục trong lô |
| `content.lesson.review_revision` | không phải người | mã kỹ thuật |
| `content.question_print.hash` | không phải người | mã kỹ thuật |
| `content.running_ai_work.job_id` | không phải người | mã việc nền |
| `content.sentence_frame` | không phải người | dữ liệu tham chiếu |
| `content.test.intake_item_id` | không phải người | mã mục trong lô |
| `content.topic` | không phải người | dữ liệu tham chiếu |
| `content.topic_expression` | không phải người | dữ liệu tham chiếu |
| `content.topic_idea` | không phải người | dữ liệu tham chiếu |
| `content.topic_prompt` | không phải người | dữ liệu tham chiếu |

## `practice`

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `practice.ai_grading` | xoá | theo bài làm hoặc buổi nói |
| `practice.answer` | xoá | theo bài làm |
| `practice.attempt.user_id` | xoá | cả dòng và mọi thứ bên trong |
| `practice.attempt_section` | xoá | theo bài làm |
| `practice.clip_sentence` | xoá | theo đề và bài nghe đã bị xoá |
| `practice.examiner.model_key` | xoá | file |
| `practice.examiner.owner_id` | xoá | cả dòng và mọi thứ bên trong |
| `practice.examiner.portrait_key` | xoá | file |
| `practice.examiner.source_key` | xoá | file |
| `practice.mock_exam_run` | xoá | theo bài làm |
| `practice.score_result` | xoá | theo bài làm |
| `practice.section_marks` | xoá | theo bài làm: đoạn tô, ghi chú, giấy nháp, dàn ý và từ đã lưu. Không gửi cho AI, kể cả từ đã lưu và câu chứa nó: nghĩa lấy từ từ điển trên máy chủ (BAND-147) |
| `practice.sentence_practice.user_id` | xoá | cả dòng và mọi thứ bên trong |
| `practice.sentence_try.user_id` | xoá | cả dòng và mọi thứ bên trong |
| `practice.speaking_answer.better_voice_key` | xoá | file |
| `practice.speaking_answer.recording_key` | xoá | file |
| `practice.speaking_queue.user_id` | xoá | cả dòng |
| `practice.speaking_session.user_id` | xoá | cả dòng và mọi thứ bên trong |
| `practice.speaking_try` | xoá | theo buổi nói |
| `practice.speaking_try.recording_key` | xoá | file |
| `practice.clip` | bỏ mã | bản chép từ đề và bài nghe: nguồn bị xoá thì mất tên và lời, dòng ở lại vì kết quả luyện của người khác trỏ tới |
| `practice.placement_paper.chosen_by` | bỏ mã | đề xếp trình độ vẫn dùng |
| `practice.ai_grading.background_job_id` | không phải người | mã việc nền |
| `practice.ai_grading.answers_request_id` | không phải người | mã kỹ thuật |
| `practice.answer.question_id` | không phải người | mã câu hỏi |
| `practice.attempt.test_id` | không phải người | mã đề |
| `practice.attempt_section.section_id` | không phải người | mã phần |
| `practice.clip.preparation_id` | không phải người | mã kỹ thuật |
| `practice.clip.source_id` | không phải người | mã kỹ thuật |
| `practice.placement_paper.test_id` | không phải người | mã đề |
| `practice.speaking_answer.question_id` | không phải người | mã câu hỏi |
| `practice.speaking_queue.pass_id` | không phải người | mã lần giữ vé nhanh |
| `practice.speaking_queue_gate` | không phải người | một dòng để khoá |
| `practice.speaking_session.login_id` | không phải người | mã phiên đăng nhập, đi theo buổi nói |
| `practice.speaking_session.test_id` | không phải người | mã đề |
| `practice.speaking_try.upload_id` | không phải người | mã file tải lên |
| `practice.voice_sample` | không phải người | dữ liệu tham chiếu |
| `practice.voice_sample.object_key` | không phải người | giọng đọc mẫu dùng chung |

## `vocabulary`

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `vocabulary.deck.cover_object_key` | xoá | file, khi không còn dòng nào khác dùng |
| `vocabulary.deck.owner_id` | xoá | cả dòng và mọi thứ bên trong; thẻ người khác đã chép là dòng của họ |
| `vocabulary.deck_submission.cover_object_key` | xoá | file, khi không còn dòng nào khác dùng |
| `vocabulary.deck_submission_card` | xoá | theo bản chia sẻ |
| `vocabulary.idea_exercise.answer_audio_key` | xoá | file, khi không còn dòng nào khác dùng |
| `vocabulary.idea_exercise.user_id` | xoá | cả dòng và mọi thứ bên trong; thẻ người khác đã chép là dòng của họ |
| `vocabulary.missing_term` | xoá | theo bài biến ý thành câu |
| `vocabulary.review_log` | xoá | theo lịch ôn |
| `vocabulary.review_state.user_id` | xoá | cả dòng và mọi thứ bên trong; thẻ người khác đã chép là dòng của họ |
| `vocabulary.saved_word.owner_id` | xoá | cả dòng: từ, câu chứa nó và trạng thái |
| `vocabulary.vocab_import.object_key` | xoá | file, khi không còn dòng nào khác dùng |
| `vocabulary.vocab_import.user_id` | xoá | cả dòng và mọi thứ bên trong; thẻ người khác đã chép là dòng của họ |
| `vocabulary.vocab_item.audio_key` | xoá | file, khi không còn dòng nào khác dùng |
| `vocabulary.vocab_item.owner_id` | xoá | cả dòng và mọi thứ bên trong; thẻ người khác đã chép là dòng của họ |
| `vocabulary.deck_flag.reporter_id` | bỏ mã | báo cáo đã đóng ở lại và mất lời nhắn, báo cáo đang mở thì xoá |
| `vocabulary.deck_flag.resolved_by` | bỏ mã | cách xử lý báo cáo ở lại |
| `vocabulary.deck_review.actor_id` | bỏ mã | bước duyệt bộ thẻ của người khác ở lại |
| `vocabulary.deck.intake_item_id` | không phải người | mã mục trong lô |
| `vocabulary.deck.test_id` | không phải người | mã đề |
| `vocabulary.deck_submission.test_id` | không phải người | mã đề |
| `vocabulary.saved_word.attempt_id` | không phải người | mã bài làm; dòng đi theo `owner_id` |
| `vocabulary.saved_word.test_id` | không phải người | mã đề |
| `vocabulary.dictionary_word` | không phải người | từ điển dùng chung |
| `vocabulary.word_sound` | không phải người | file đọc từ của bộ thẻ công khai, không ghi ai tạo hay học |
| `vocabulary.word_sound.said` | không phải người | phiên âm của từ có hai cách đọc |
| `vocabulary.word_sound.sound_id` | không phải người | mã file đang phát |
| `vocabulary.word_sound.making_id` | không phải người | mã yêu cầu và file đang làm |
| `vocabulary.idea_exercise.background_job_id` | không phải người | mã việc nền |
| `vocabulary.idea_question` | không phải người | dữ liệu tham chiếu |
| `vocabulary.idea_question.intake_item_id` | không phải người | mã mục trong lô |
| `vocabulary.review_log.answer_id` | không phải người | mã kỹ thuật |
| `vocabulary.vocab_item.topic_id` | không phải người | mã chủ đề |

## `analytics`

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `analytics.attempt_analysis.user_id` | xoá | cả dòng |
| `analytics.attempt_event.user_id` | xoá | cả dòng |
| `analytics.question_signal.user_id` | xoá | cả dòng |
| `analytics.reported_score.user_id` | xoá | cả dòng |
| `analytics.skill_progress.user_id` | xoá | cả dòng |
| `analytics.user_baseline.user_id` | xoá | cả dòng |
| `analytics.question_stat` | giữ | số tổng của câu hỏi |
| `analytics.attempt_analysis.attempt_id` | không phải người | mã bài làm |
| `analytics.attempt_analysis.test_id` | không phải người | mã đề |
| `analytics.attempt_event.attempt_id` | không phải người | mã bài làm |
| `analytics.attempt_event.event_type` | không phải người | loại việc |
| `analytics.attempt_event.question_id` | không phải người | mã câu hỏi |
| `analytics.attempt_event.section_id` | không phải người | mã phần |
| `analytics.attempt_event.session_id` | không phải người | mã phiên trong trình duyệt, đi theo dòng của người đó |
| `analytics.question_signal.attempt_id` | không phải người | mã bài làm |
| `analytics.question_signal.question_id` | không phải người | mã câu hỏi |
| `analytics.question_stat.question_id` | không phải người | mã câu hỏi |
| `analytics.skill_progress.attempt_id` | không phải người | mã bài làm |

## `engagement`

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `engagement.activity.user_id` | xoá | cả dòng |
| `engagement.badge.user_id` | xoá | cả dòng |
| `engagement.daily_activity.user_id` | xoá | cả dòng |
| `engagement.friend_pair.other_id` | xoá | cả dòng |
| `engagement.friend_pair.user_id` | xoá | cả dòng |
| `engagement.goal_setting.user_id` | xoá | cả dòng |
| `engagement.league_member.user_id` | xoá | cả dòng |
| `engagement.league_place.user_id` | xoá | cả dòng |
| `engagement.notification.person_id` | xoá | lời mời người đó đã gửi nằm trong thông báo của người khác, xoá cả dòng vì có tên |
| `engagement.notification.person_name` | xoá | lời mời người đó đã gửi nằm trong thông báo của người khác, xoá cả dòng vì có tên |
| `engagement.notification.user_id` | xoá | cả dòng |
| `engagement.notification_comment.user_id` | xoá | cả dòng |
| `engagement.push_device.user_id` | xoá | cả dòng |
| `engagement.reminder.user_id` | xoá | cả dòng |
| `engagement.xp_item.user_id` | xoá | cả dòng |
| `engagement.xp_total.user_id` | xoá | cả dòng |
| `engagement.activity.source_id` | không phải người | mã kỹ thuật |
| `engagement.league_week` | không phải người | dữ liệu tham chiếu |
| `engagement.notification.deck_id` | không phải người | mã bộ thẻ |
| `engagement.notification.package_id` | không phải người | mã lô |
| `engagement.notification.post_id` | không phải người | mã bài viết |
| `engagement.notification.room_id` | không phải người | mã phòng |
| `engagement.notification.test_id` | không phải người | mã đề |
| `engagement.notification_comment.comment_id` | không phải người | mã bình luận |

## `room`

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `room.alley_choice.user_id` | xoá | cả dòng |
| `room.call_hidden.hidden_id` | xoá | cả dòng |
| `room.call_hidden.user_id` | xoá | cả dòng |
| `room.call_lock.user_id` | xoá | cả dòng |
| `room.call_minutes.user_id` | xoá | cả dòng |
| `room.call_seat.user_id` | xoá | cả dòng |
| `room.call_track` | xoá | theo chỗ ngồi |
| `room.call_view` | xoá | theo chỗ ngồi |
| `room.message_reaction.user_id` | xoá | cả dòng |
| `room.plan_reminder.user_id` | xoá | cả dòng |
| `room.plan_score.user_id` | xoá | cả dòng |
| `room.room.host_id` | xoá | phòng còn người thì giao cho người khác theo luật rời phòng, không còn ai thì xoá phòng. Hẻm không có chủ |
| `room.room_ban.user_id` | xoá | cả dòng |
| `room.room_invite.invited_by` | xoá | cả dòng |
| `room.room_invite.user_id` | xoá | cả dòng |
| `room.room_member.user_id` | xoá | cả dòng |
| `room.room_message.user_id` | xoá | cả dòng |
| `room.room_report.user_id` | xoá | báo cáo về người đó có chép tin nhắn của họ |
| `room.study_interval.user_id` | xoá | cả dòng |
| `room.study_session.user_id` | xoá | cả dòng |
| `room.study_task.user_id` | xoá | cả dòng |
| `room.study_timer.user_id` | xoá | cả dòng |
| `room.call_lock.locked_by` | bỏ mã | người bị khoá gọi vẫn bị khoá. Trống khi khoá tự động |
| `room.room_report.handled_by` | bỏ mã | cách xử lý báo cáo ở lại |
| `room.room_report.reporter_id` | bỏ mã | báo cáo đã đóng ở lại và mất lời nhắn, báo cáo đang mở thì xoá |
| `room.study_plan.created_by` | bỏ mã | lịch của phòng còn người vẫn ở lại |
| `room.call_measure` | giữ | số tổng theo tháng |
| `room.call_usage` | giữ | số tổng theo giờ |
| `room.call_track.mid` | không phải người | số của luồng |
| `room.call_view.mid` | không phải người | số của luồng |
| `room.plan_score.attempt_id` | không phải người | mã bài làm |
| `room.room_member.last_read_id` | không phải người | mã tin nhắn |
| `room.alley_gate` | không phải người | một dòng để khoá |
| `room.room_message.client_id` | không phải người | mã kỹ thuật |
| `room.room_report.message_id` | không phải người | mã tin nhắn |
| `room.study_plan.test_id` | không phải người | mã đề |

## `community`

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `community.block.blocked_id` | xoá | cả dòng |
| `community.block.blocker_id` | xoá | cả dòng |
| `community.friendship.addressee_id` | xoá | cả dòng |
| `community.friendship.requester_id` | xoá | cả dòng |
| `community.post.author_id` | xoá | cả bài, kèm ảnh, bình luận, cảm xúc và báo cáo của bài |
| `community.post_day_view` | xoá | theo bài viết |
| `community.post_image.object_key` | xoá | file ảnh trong bài |
| `community.post_publication.author_id` | xoá | cả bài, kèm ảnh, bình luận, cảm xúc và báo cáo của bài |
| `community.post_reaction.user_id` | xoá | cả dòng |
| `community.post_slug` | xoá | theo bài viết |
| `community.post_tag` | xoá | theo bài viết |
| `community.saved_post.user_id` | xoá | cả dòng |
| `community.comment.author_id` | bỏ mã | bình luận không có trả lời thì xoá, có trả lời thì xoá chữ và giữ chỗ trống |
| `community.post_review.actor_id` | bỏ mã | bước duyệt bài của người khác ở lại |
| `community.report.closed_by` | bỏ mã | cách xử lý báo cáo ở lại |
| `community.report.reporter_id` | bỏ mã | báo cáo đã đóng ở lại và mất lời nhắn, báo cáo đang mở thì xoá |
| `community.post_view.viewer` | hết hạn | mã băm với khoá đổi mỗi ngày, xoá sau một ngày |
| `community.comment.test_id` | không phải người | mã đề |
| `community.post.cover_image_id` | không phải người | mã ảnh |
| `community.post.intake_item_id` | không phải người | mã mục trong lô |
| `community.post.tag_ids` | không phải người | mã thẻ chủ đề |
| `community.post_publication.cover_image_id` | không phải người | mã ảnh |
| `community.post_publication.image_ids` | không phải người | mã ảnh |
| `community.post_view_key` | không phải người | dữ liệu tham chiếu |
| `community.tag` | không phải người | dữ liệu tham chiếu |

## `monitor`

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `monitor.failure.user_id` | xoá | cả dòng, số tổng theo ngày ở lại |
| `monitor.user_day.user_id` | xoá | cả dòng, số tổng theo ngày ở lại |
| `monitor.visit.user_id` | xoá | cả dòng, số tổng theo ngày ở lại |
| `monitor.day_total` | giữ | số tổng theo ngày |
| `monitor.route_hour` | giữ | số tổng theo giờ |
| `monitor.alert` | không phải người | dịch vụ, route và con số |
| `monitor.alert.subject` | không phải người | dịch vụ hoặc route |
| `monitor.failure.request_id` | không phải người | mã lần gọi |

## `town`

| Cột hoặc bảng | Cách | Lý do |
|---|---|---|
| `town.visit.user_id` | xoá | cả dòng |
| `town.visit.request_ids` | không phải người | mã của từng câu, không có lời nào |

JobRunr tự tạo bảng `platform.jobrunr_*`. Việc nào có mã của người đó trong tham số thì bị xoá cùng `platform.event_publication`.

## File trong kho lưu trữ

| Tiền tố | Cách | Lý do |
|---|---|---|
| `tmp/` | hết hạn | file tải lên dở, kho tự xoá sau 1 ngày |
| `erasures/` | giữ | danh sách đã xoá, chỉ có mã và ngày, kho tự xoá sau 100 ngày |
| `media/avatar/` | xoá | identity |
| `media/cover/` | xoá | identity |
| `media/post-image/` | xoá | community |
| `media/deck-cover/` | xoá | vocabulary, khi không bộ thẻ nào khác dùng |
| `media/content-audio/` | xoá | content, khi không đề nào khác dùng |
| `media/content-image/` | xoá | content, như trên |
| `media/content-cover/` | xoá | content, như trên |
| `media/generated-speech/` | xoá | content, tiếng của lần sinh đề |
| `media/test-source/` | xoá | content, file gốc của lần nhập đề |
| `media/lesson-video/` | xoá | content |
| `media/lesson-audio/` | xoá | content |
| `media/lesson-poster/` | xoá | content |
| `media/examiner-source/` | xoá | practice |
| `media/examiner/` | xoá | practice |
| `media/examiner-portrait/` | xoá | practice |
| `media/speaking-recording/` | xoá | practice |
| `media/speaking-try/` | xoá | practice, một câu nói lại |
| `media/speaking-better/` | xoá | practice, câu nói hay hơn đọc thành tiếng |
| `media/speaking-voice/` | không phải người | giọng đọc mẫu dùng chung |
| `media/word-sounds/` | không phải người | từ của bộ thẻ công khai, đọc thành tiếng |

## Ngoài database và kho file

- Redis: không khoá nào chứa mã người dùng. Backend chưa cache gì ở đó, và bộ đếm tần suất nằm trong bộ nhớ của backend, tự mất sau một ngày.
- Log: chỉ có mã, giữ theo hạn của máy chủ.
- Bản sao lưu: xem [quy trình xoá tài khoản](../operations/delete-account.md).
