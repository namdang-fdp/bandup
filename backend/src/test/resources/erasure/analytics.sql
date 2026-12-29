INSERT INTO analytics.attempt_analysis (attempt_id, user_id, test_id, exam_code, confirmation) VALUES ('{id:attempt}', '{me}', '{id:test}', 'VSTEP', 'OPEN');
INSERT INTO analytics.attempt_event (id, user_id, attempt_id, event_type, payload, client_ts, received_at, schema_version, session_id, seq, elapsed_ms)
VALUES ('{id:event}', '{me}', '{id:attempt}', 'ATTEMPT_OPEN', '{}', now(), now(), 1, '{id:tab}', 0, 0);
INSERT INTO analytics.question_signal (id, user_id, attempt_id, question_id, skill, question_type, change_count, revisit_count, rule_version, computed_at, part_code)
VALUES ('{id:signal}', '{me}', '{id:attempt}', '{id:question}', 'READING', 'MULTIPLE_CHOICE', 0, 0, 'V1', now(), 'READING_1');
INSERT INTO analytics.reported_score (id, user_id, exam_code, skill, score, taken_on, reported_at) VALUES ('{id:reported}', '{me}', 'VSTEP', 'READING', 6, current_date, now());
INSERT INTO analytics.skill_progress (id, user_id, attempt_id, exam_code, mode, skill, scaled_score, recorded_at)
VALUES ('{id:progress}', '{me}', '{id:attempt}', 'VSTEP', 'PRACTICE', 'READING', 6, now());
INSERT INTO analytics.user_baseline (id, user_id, skill, question_type, median_time_ms, sample_size, updated_at)
VALUES ('{id:baseline}', '{me}', 'READING', 'MULTIPLE_CHOICE', 1000, 3, now());
INSERT INTO analytics.question_stat (id, question_id, attempt_count, correct_count, updated_at) VALUES ('{shared:stat}', '{shared:question}', 5, 3, now()) ON CONFLICT DO NOTHING;
