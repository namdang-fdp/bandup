-- Module practice — schema "practice". Bản thiết kế (BAND-6), chưa phải migration Flyway.
-- test_id, section_id, question_id, user_id trỏ sang module khác: chỉ lưu ID, không FK.

-- ===== attempt =====
CREATE TABLE practice.attempt (
  id                  uuid PRIMARY KEY,
  user_id             uuid NOT NULL,
  test_id             uuid NOT NULL,
  exam_code           text NOT NULL,
  mode                text NOT NULL,            -- PRACTICE | MOCK_EXAM
  status              text NOT NULL,            -- IN_PROGRESS | SUBMITTED | GRADING | GRADED | ABANDONED
  time_limit_seconds  int,
  started_at          timestamptz NOT NULL,
  submitted_at        timestamptz,
  graded_at           timestamptz,
  created_at          timestamptz NOT NULL,
  updated_at          timestamptz NOT NULL
);

CREATE TABLE practice.attempt_section (
  id             uuid PRIMARY KEY,
  attempt_id     uuid NOT NULL REFERENCES practice.attempt(id),
  section_id     uuid NOT NULL,
  order_index    int NOT NULL,
  skill          text NOT NULL,
  part_code      text NOT NULL,
  status         text NOT NULL,                 -- NOT_STARTED | IN_PROGRESS | SUBMITTED
  started_at     timestamptz,
  submitted_at   timestamptz,
  time_spent_ms  bigint,
  created_at     timestamptz NOT NULL,
  updated_at     timestamptz NOT NULL
);

CREATE TABLE practice.answer (
  id                  uuid PRIMARY KEY,
  attempt_section_id  uuid NOT NULL REFERENCES practice.attempt_section(id),
  question_id         uuid NOT NULL,
  response            jsonb,                    -- lựa chọn, chữ, object_key audio
  is_correct          boolean,
  points_awarded      numeric(6,2),
  marked_for_review   boolean NOT NULL,
  answered_at         timestamptz,
  created_at          timestamptz NOT NULL,
  updated_at          timestamptz NOT NULL
);

-- ===== mockexam =====
CREATE TABLE practice.mock_exam_run (
  id                  uuid PRIMARY KEY,
  attempt_id          uuid NOT NULL UNIQUE REFERENCES practice.attempt(id),
  current_section_id  uuid,
  section_started_at  timestamptz,
  section_deadline_at timestamptz,
  audio_played        jsonb,                    -- audio đã phát (chỉ phát 1 lần)
  created_at          timestamptz NOT NULL,
  updated_at          timestamptz NOT NULL
);

-- ===== scoring =====
CREATE TABLE practice.score_result (
  id                  uuid PRIMARY KEY,
  attempt_id          uuid NOT NULL REFERENCES practice.attempt(id),
  attempt_section_id  uuid REFERENCES practice.attempt_section(id),
  skill               text,                     -- null = điểm tổng
  scoring_policy      text NOT NULL,            -- IELTS_V1 | VSTEP_V1
  raw_score           numeric(8,2),
  max_score           numeric(8,2),
  scaled_score        numeric(5,2),             -- null khi chỉ có điểm thô (BAND-22), cùng null với scale
  scale               text,                     -- IELTS_BAND_9 | VSTEP_10
  level               text,                     -- B1 | B2 | C1 (VSTEP)
  is_estimate         boolean NOT NULL,
  computed_at         timestamptz NOT NULL
);

CREATE TABLE practice.ai_grading (
  id                  uuid PRIMARY KEY,
  answer_id           uuid REFERENCES practice.answer(id),
  speaking_session_id uuid REFERENCES practice.speaking_session(id),
  kind                text NOT NULL,            -- WRITING | SPEAKING
  status              text NOT NULL,            -- QUEUED | RUNNING | SUCCEEDED | FAILED
  rubric_code         text NOT NULL,            -- VSTEP_W1_V1, VSTEP_SPEAKING_V1, IELTS_W2_V1 ...
  model               text,
  criteria            jsonb,                    -- điểm từng tiêu chí
  feedback            jsonb,                    -- sửa lỗi, bản nâng cấp, cụm từ gợi ý
  overall_score       numeric(5,2),
  background_job_id   uuid,
  error               text,
  requested_at        timestamptz NOT NULL,
  completed_at        timestamptz
  -- CHECK (num_nonnulls(answer_id, speaking_session_id) = 1)
);

-- ===== speaking =====
CREATE TABLE practice.speaking_session (
  id                  uuid PRIMARY KEY,
  user_id             uuid NOT NULL,
  attempt_section_id  uuid REFERENCES practice.attempt_section(id),
  exam_code           text NOT NULL,
  mode                text NOT NULL,            -- PRACTICE | EXAM
  status              text NOT NULL,            -- CREATED | LIVE | ENDED | FAILED
  recording_key       text,
  transcript          jsonb,                    -- các lượt nói + thời điểm từng từ
  duration_ms         bigint,
  started_at          timestamptz,
  ended_at            timestamptz,
  created_at          timestamptz NOT NULL,
  updated_at          timestamptz NOT NULL
);

-- ===== dictation (BAND-22) =====
-- Lần chép gần nhất của mỗi câu, tách khỏi điểm thi.
CREATE TABLE practice.dictation_sentence (
  id                  uuid PRIMARY KEY,
  user_id             uuid NOT NULL,
  test_id             uuid NOT NULL,
  clip_id             uuid NOT NULL,            -- section hoặc question_group có audio
  sentence_index      int NOT NULL,             -- câu đầu là 0
  response            text NOT NULL,
  correct_words       int NOT NULL,
  total_words         int NOT NULL,
  created_at          timestamptz NOT NULL,
  updated_at          timestamptz NOT NULL,
  UNIQUE (user_id, clip_id, sentence_index)
);

-- ===== listening (BAND-85) =====
-- Đoạn nghe để chép và nói theo từng câu. id là section, question_group hoặc lesson của content.
CREATE TABLE practice.clip (
  id                  uuid PRIMARY KEY,
  source_id           uuid NOT NULL,            -- đề hoặc bài ngắn
  source_version      timestamptz NOT NULL,
  source              text NOT NULL,            -- VSTEP | IELTS | LESSON
  title               text,
  test_title          text,
  part_code           text,
  topic               text,
  level               text,
  source_name         text,
  source_url          text,
  media_kind          text NOT NULL,            -- AUDIO | VIDEO
  burned_in_captions  boolean NOT NULL,
  transcript_hash     text NOT NULL,
  duration_ms         int,
  timing              text NOT NULL,            -- WAITING | READY | NONE
  preparation_id      uuid NOT NULL,            -- khoá yêu cầu gửi ai-service
  open                boolean NOT NULL,
  published_at        timestamptz NOT NULL,
  created_at          timestamptz NOT NULL,
  updated_at          timestamptz NOT NULL
);

CREATE TABLE practice.clip_sentence (
  id              uuid PRIMARY KEY,
  clip_id         uuid NOT NULL REFERENCES practice.clip(id),
  sentence_index  int NOT NULL,                 -- câu đầu là 0
  text            text NOT NULL,
  word_count      int NOT NULL,
  start_ms        int,                          -- hai mốc cùng có hoặc cùng trống
  end_ms          int,
  translation     text,
  ipa             jsonb,                        -- một phần tử cho mỗi từ
  created_at      timestamptz NOT NULL,
  updated_at      timestamptz NOT NULL,
  UNIQUE (clip_id, sentence_index)
);

CREATE TABLE practice.sentence_practice (
  id              uuid PRIMARY KEY,
  user_id         uuid NOT NULL,
  clip_id         uuid NOT NULL REFERENCES practice.clip(id),
  sentence_index  int NOT NULL,
  kind            text NOT NULL,                -- DICTATION | SHADOWING
  last_score      int NOT NULL,                 -- 0 tới 100
  best_score      int NOT NULL,
  tries           int NOT NULL,
  last_result     jsonb NOT NULL,               -- chữ đã gõ hoặc điểm từng âm, không có âm thanh
  created_at      timestamptz NOT NULL,
  updated_at      timestamptz NOT NULL,
  UNIQUE (user_id, clip_id, kind, sentence_index)
);

CREATE TABLE practice.sentence_try (            -- dữ liệu thô, chỉ thêm không sửa (ADR-008)
  id              uuid PRIMARY KEY,
  user_id         uuid NOT NULL,
  clip_id         uuid NOT NULL REFERENCES practice.clip(id),
  sentence_index  int NOT NULL,
  text            text NOT NULL,                -- lời của câu lúc luyện
  kind            text NOT NULL,                -- DICTATION | SHADOWING
  score           int NOT NULL,                 -- 0 tới 100
  result          jsonb NOT NULL,               -- như sentence_practice.last_result
  result_version  int NOT NULL,
  received_at     timestamptz NOT NULL
);
