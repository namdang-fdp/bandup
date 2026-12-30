INSERT INTO practice.examiner (id, owner_id, name, voice, shared, status, source_key, model_key, model_bytes, portrait_key, created_at, updated_at)
VALUES ('{id:examiner}', '{me}', 'Examiner', 'voice', true, 'READY', 'media/examiner-source/{id:examiner}', 'media/examiner/{id:examiner}', 9, 'media/examiner-portrait/{id:examiner}', now(), now());
INSERT INTO practice.attempt (id, user_id, test_id, exam_code, mode, status, started_at, submitted_at, graded_at, created_at, updated_at)
VALUES ('{id:attempt}', '{me}', '{id:test}', 'VSTEP', 'PRACTICE', 'GRADED', now(), now(), now(), now(), now());
INSERT INTO practice.attempt_section (id, attempt_id, section_id, order_index, skill, part_code, status, created_at, updated_at) VALUES ('{id:attempt-section}', '{id:attempt}', '{id:section}', 0, 'READING', 'READING_1', 'SUBMITTED', now(), now());
INSERT INTO practice.section_marks (id, attempt_section_id, revision, content, created_at, updated_at) VALUES ('{id:marks}', '{id:attempt-section}', 1, '{"scratch": "Notes of {key}"}', now(), now());
INSERT INTO practice.answer (id, attempt_section_id, question_id, response, is_correct, points_awarded, marked_for_review, created_at, updated_at) VALUES ('{id:answer}', '{id:attempt-section}', '{id:question}', '{"text": "Answer of {key}"}', true, 1, false, now(), now());
INSERT INTO practice.score_result (id, attempt_id, attempt_section_id, scoring_policy, raw_score, max_score, is_estimate, computed_at) VALUES ('{id:score}', '{id:attempt}', '{id:attempt-section}', 'VSTEP_V1', 1, 1, false, now());
INSERT INTO practice.speaking_session (id, user_id, attempt_section_id, exam_code, mode, status, started_at, ended_at, created_at, updated_at, test_id, section_ids, examiner_id, voice, max_seconds, seconds, end_reason)
VALUES ('{id:talk}', '{me}', '{id:attempt-section}', 'VSTEP', 'PRACTICE', 'ENDED', now(), now(), now(), now(), '{id:test}', '[]', '{id:examiner}', 'voice', 60, 9, 'COMPLETED');
INSERT INTO practice.speaking_queue (session_id, user_id, joined_at, rank_at, head_start_seconds, locked, missed, busy, pass_id) VALUES ('{id:talk}', '{me}', now(), now(), 0, false, 0, 0, '{id:pass}');
INSERT INTO practice.speaking_answer (id, session_id, turn, part_code, follow_up, question, seconds, recording_key, recording_expires_at, better_voice_key, created_at, updated_at)
VALUES ('{id:said}', '{id:talk}', 1, 'SPEAKING_1', false, 'Why?', 3, 'media/speaking-recording/{id:said}', now() + interval '30 days', 'media/speaking-better/{id:said}', now(), now());
INSERT INTO practice.speaking_try (id, answer_id, upload_id, status, seconds, phrases, improved, missing, recording_key, recording_expires_at, created_at, updated_at)
VALUES ('{id:again}', '{id:said}', '{id:upload}', 'SUCCEEDED', 3, '[]', 'Better, {key}', 'More, {key}', 'media/speaking-try/{id:again}', now() + interval '30 days', now(), now());
INSERT INTO practice.mock_exam_run (id, attempt_id, audio_played, created_at, updated_at, speaking_session_id) VALUES ('{id:run}', '{id:attempt}', '[]', now(), now(), '{id:talk}');
INSERT INTO practice.ai_grading (id, answer_id, speaking_session_id, kind, status, rubric_code, requested_at, language) VALUES
  ('{id:writing-grade}', '{id:answer}', NULL, 'WRITING', 'SUCCEEDED', 'R', now(), 'vi'),
  ('{id:speaking-grade}', NULL, '{id:talk}', 'SPEAKING', 'SUCCEEDED', 'R', now(), 'vi');
INSERT INTO practice.clip (id, source_id, source_version, source, title, test_title, source_name, source_url, media_kind, burned_in_captions, transcript_hash, timing, preparation_id, open, published_at, created_at, updated_at)
VALUES ('{id:clip}', '{id:lesson}', now(), 'LESSON', 'Lesson {key}', NULL, 'Source', 'https://example.test', 'VIDEO', false, 'hash', 'READY', '{id:preparation}', true, now(), now(), now());
INSERT INTO practice.clip_sentence (id, clip_id, sentence_index, text, word_count, created_at, updated_at) VALUES ('{id:sentence}', '{id:clip}', 0, 'Written by {key}.', 3, now(), now());
INSERT INTO practice.sentence_practice (id, user_id, clip_id, sentence_index, kind, last_score, best_score, tries, last_result, created_at, updated_at) VALUES ('{id:practised}', '{me}', '{id:clip}', 0, 'DICTATION', 50, 50, 1, '{}', now(), now());
INSERT INTO practice.sentence_try (id, user_id, clip_id, sentence_index, text, kind, score, result, result_version, received_at) VALUES ('{id:tried}', '{me}', '{id:clip}', 0, 'typed', 'DICTATION', 50, '{}', 1, now());
-- on the things of others
INSERT INTO practice.attempt (id, user_id, test_id, exam_code, mode, status, started_at, submitted_at, graded_at, created_at, updated_at) VALUES
  ('{new:attempt-there}', '{me}', '{their:test}', 'VSTEP', 'PRACTICE', 'GRADED', now(), now(), now(), now(), now()),
  ('{new:open-there}', '{me}', '{their:test}', 'VSTEP', 'PRACTICE', 'IN_PROGRESS', now(), NULL, NULL, now(), now());
INSERT INTO practice.attempt_section (id, attempt_id, section_id, order_index, skill, part_code, status, created_at, updated_at) VALUES ('{new:section-there}', '{new:attempt-there}', '{their:section}', 0, 'READING', 'READING_1', 'SUBMITTED', now(), now());
INSERT INTO practice.section_marks (id, attempt_section_id, revision, content, created_at, updated_at) VALUES ('{new:marks-there}', '{new:section-there}', 1, '{"scratch": "Notes of {key}"}', now(), now());
INSERT INTO practice.answer (id, attempt_section_id, question_id, response, is_correct, points_awarded, marked_for_review, created_at, updated_at) VALUES ('{new:answer-there}', '{new:section-there}', '{their:question}', '{"text": "Answer of {key}"}', true, 1, false, now(), now());
INSERT INTO practice.score_result (id, attempt_id, attempt_section_id, scoring_policy, raw_score, max_score, is_estimate, computed_at) VALUES ('{new:score-there}', '{new:attempt-there}', '{new:section-there}', 'VSTEP_V1', 1, 1, false, now());
INSERT INTO practice.speaking_session (id, user_id, exam_code, mode, status, started_at, ended_at, created_at, updated_at, test_id, section_ids, examiner_id, voice, max_seconds, seconds, end_reason)
VALUES ('{new:talk-there}', '{me}', 'VSTEP', 'PRACTICE', 'ENDED', now(), now(), now(), now(), '{their:test}', '[]', '{their:examiner}', 'voice', 60, 9, 'COMPLETED');
INSERT INTO practice.sentence_practice (id, user_id, clip_id, sentence_index, kind, last_score, best_score, tries, last_result, created_at, updated_at) VALUES ('{new:practised-there}', '{me}', '{their:clip}', 0, 'DICTATION', 50, 50, 1, '{}', now(), now());
INSERT INTO practice.sentence_try (id, user_id, clip_id, sentence_index, text, kind, score, result, result_version, received_at) VALUES ('{new:tried-there}', '{me}', '{their:clip}', 0, 'typed', 'DICTATION', 50, '{}', 1, now());
