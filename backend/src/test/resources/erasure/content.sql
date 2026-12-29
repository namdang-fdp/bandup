INSERT INTO content.test (id, exam_code, kind, title, status, source_type, created_by, published_at, created_at, updated_at) VALUES
  ('{id:test}', 'VSTEP', 'PART', 'Test {key}', 'PUBLISHED', 'COMMUNITY', '{me}', now(), now(), now());
INSERT INTO content.section (id, test_id, order_index, skill, part_code, created_at, updated_at) VALUES ('{id:section}', '{id:test}', 0, 'READING', 'READING_1', now(), now());
INSERT INTO content.question_group (id, section_id, order_index, question_type, created_at, updated_at) VALUES ('{id:group}', '{id:section}', 0, 'MULTIPLE_CHOICE', now(), now());
INSERT INTO content.question (id, group_id, order_index, number, prompt, answer_key, points, created_at, updated_at) VALUES ('{id:question}', '{id:group}', 0, 1, '{}', '{}', 1, now(), now());
INSERT INTO content.media_asset (id, section_id, group_id, question_id, kind, object_key, mime_type, order_index, created_at) VALUES
  ('{id:section-media}', '{id:section}', NULL, NULL, 'AUDIO', 'media/content-audio/{shared:audio}', 'audio/mpeg', 0, now()),
  ('{id:group-media}', NULL, '{id:group}', NULL, 'IMAGE', 'media/content-image/{id:group-media}', 'image/png', 0, now()),
  ('{id:question-media}', NULL, NULL, '{id:question}', 'IMAGE', 'media/content-image/{id:question-media}', 'image/png', 0, now());
INSERT INTO content.test_snapshot (id, test_id, content, created_at) VALUES ('{id:snapshot}', '{id:test}', '{}', now());
INSERT INTO content.test_snapshot_file (snapshot_id, object_key) VALUES ('{id:snapshot}', 'media/content-image/{id:old-media}'), ('{id:snapshot}', 'media/content-image/{id:group-media}');
INSERT INTO content.question_print (test_id, hash) VALUES ('{id:test}', '{id:print}');
INSERT INTO content.test_review (id, test_id, action, actor_id, created_at) VALUES ('{id:own-step}', '{id:test}', 'SUBMIT', '{me}', now());
INSERT INTO content.import_job (id, source_type, status, test_id, requested_by, created_at, updated_at) VALUES ('{id:import}', 'PDF', 'COMPLETED', '{id:test}', '{me}', now(), now());
INSERT INTO content.import_file (id, import_job_id, order_index, object_key, mime_type, created_at, updated_at, name, role)
VALUES ('{id:import-file}', '{id:import}', 0, 'media/test-source/{id:import-file}', 'application/pdf', now(), now(), 'mine.pdf', 'TEST');
INSERT INTO content.generation_job (id, exam_code, spec, status, test_id, requested_by, created_at, updated_at, limited, attempt) VALUES ('{id:generation}', 'VSTEP', '{}', 'COMPLETED', '{id:test}', '{me}', now(), now(), false, 1);
INSERT INTO content.generation_audio (id, generation_id, kind, order_index, pause_ms, object_key, created_at, updated_at) VALUES ('{id:speech}', '{id:generation}', 'JOINED', 0, 0, 'media/generated-speech/{id:speech}', now(), now());
INSERT INTO content.generation_try (id, user_id, created_at) VALUES ('{id:try}', '{me}', now());
INSERT INTO content.running_ai_work (user_id, job_id, started_at) VALUES ('{me}', '{id:generation}', now());
INSERT INTO content.lesson (id, title, topic, level, source_name, source_url, media_kind, media_object_key, poster_object_key, burned_in_captions, transcript, transcript_status, status, created_by, created_at, updated_at)
VALUES ('{id:lesson}', 'Lesson {key}', 'SCIENCE', 'B1', 'Source', 'https://example.test', 'VIDEO', 'media/lesson-video/{id:lesson}', 'media/lesson-poster/{id:lesson}', false, 'Hi.', 'IDLE', 'DRAFT', '{me}', now(), now());
-- on the things of others
INSERT INTO content.question_flag (id, question_id, reason, status, resolved_by, resolved_at, created_at, test_id, reporter_id, note) VALUES
  ('{new:flag-open}', '{their:question}', 'WRONG_ANSWER', 'OPEN', NULL, NULL, now(), '{their:test}', '{me}', 'Note of {key}'),
  ('{new:flag-closed}', '{their:question}', 'WRONG_ANSWER', 'RESOLVED', '{me}', now(), now(), '{their:test}', '{me}', 'Note of {key}');
INSERT INTO content.test_review (id, test_id, action, actor_id, created_at) VALUES ('{new:step}', '{their:test}', 'APPROVE', '{me}', now());
INSERT INTO content.test (id, exam_code, kind, title, status, source_type, derived_from_test_id, created_by, created_at, updated_at) VALUES
  ('{new:version}', 'VSTEP', 'PART', 'Version by {key}', 'DRAFT', 'COMMUNITY', '{their:test}', '{me}', now(), now());
