-- Module practice — schema "practice". Bản thiết kế (BAND-6), chưa phải migration Flyway.
-- test_id, section_id, question_id, user_id trỏ sang module khác: chỉ lưu ID, không FK.

-- ===== attempt =====
CREATE TABLE practice.attempt (
  id                  uuid PRIMARY KEY,
  user_id             uuid NOT NULL,
  test_id             uuid NOT NULL,
  exam_code           text NOT NULL,
  mode                text NOT NULL,            -- PRACTICE | MOCK_EXAM | PLACEMENT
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
  current_skill       text,                     -- LISTENING | READING | WRITING. Trống khi đã nộp ba phần
  section_started_at  timestamptz,              -- ở tương lai là đang nghỉ giữa hai phần
  section_deadline_at timestamptz,
  audio_played        jsonb NOT NULL,           -- [{mediaId, startedAtMs}] theo thứ tự phát, mỗi đoạn một lần
  speaking_session_id uuid REFERENCES practice.speaking_session(id), -- lần mở phòng nói gần nhất
  speaking_deadline_at timestamptz,             -- 24 giờ sau khi nộp Viết
  speaking_skipped_at timestamptz,
  spoken_at           timestamptz,              -- không cùng có với speaking_skipped_at
  created_at          timestamptz NOT NULL,
  updated_at          timestamptz NOT NULL
);

-- ===== scoring =====
CREATE TABLE practice.score_result (
  id                  uuid PRIMARY KEY,
  attempt_id          uuid NOT NULL REFERENCES practice.attempt(id),
  attempt_section_id  uuid REFERENCES practice.attempt_section(id),
  skill               text,                     -- null = điểm chung của bài thi thử (BAND-53)
  scoring_policy      text NOT NULL,            -- IELTS_V1 | VSTEP_V1 | VSTEP_PLACEMENT_V1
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

-- ===== speaking (BAND-76) =====
CREATE TABLE practice.examiner (
  id                  uuid PRIMARY KEY,
  owner_id            uuid NOT NULL,
  name                text NOT NULL,
  voice               text NOT NULL,            -- mã giọng của Azure
  shared              boolean NOT NULL,         -- mọi người học đều chọn được
  status              text NOT NULL,            -- CONVERTING | READY | FAILED
  source_key          text,                     -- file gốc, xoá khi đổi xong
  model_key           text,                     -- VRM
  model_bytes         bigint,
  portrait_key        text,                     -- ảnh chân dung, null khi chưa chụp được
  portrait_tries      int NOT NULL,
  error               text,
  created_at          timestamptz NOT NULL,
  updated_at          timestamptz NOT NULL
);

CREATE TABLE practice.speaking_session (
  id                  uuid PRIMARY KEY,
  user_id             uuid NOT NULL,
  attempt_section_id  uuid REFERENCES practice.attempt_section(id),
  test_id             uuid NOT NULL,
  section_ids         jsonb NOT NULL,
  examiner_id         uuid REFERENCES practice.examiner(id),
  voice               text NOT NULL,
  room                text NOT NULL,            -- EXAM | LIBRARY | CAFE
  exam_code           text NOT NULL,
  mode                text NOT NULL,            -- PRACTICE | EXAM
  status              text NOT NULL,            -- CREATED | LIVE | ENDED | FAILED
  end_reason          text,
  max_seconds         int NOT NULL,
  seconds             int,
  feature_code        text,                     -- AI_SPEAKING_LIVE | AI_SPEAKING_TRIAL, null khi bên gọi tự trừ lượt
  ticket_hash         text,                     -- SHA-256 của vé, không bao giờ giữ vé
  ticket_expires_at   timestamptz,
  login_id            text,                     -- xoá khi buổi kết thúc
  started_at          timestamptz,
  ended_at            timestamptz,
  created_at          timestamptz NOT NULL,
  updated_at          timestamptz NOT NULL
);

CREATE TABLE practice.speaking_answer (
  id                    uuid PRIMARY KEY,
  session_id            uuid NOT NULL REFERENCES practice.speaking_session(id),
  turn                  int NOT NULL,
  part_code             text NOT NULL,
  question_id           uuid,
  follow_up             boolean NOT NULL,
  question              text NOT NULL,
  seconds               numeric(6,1) NOT NULL,
  phrases               jsonb,                  -- chữ và điểm từng từ. Trống là im lặng, null là không nhận ra
  recording_key         text,
  recording_expires_at  timestamptz,            -- 30 ngày
  created_at            timestamptz NOT NULL,
  updated_at            timestamptz NOT NULL,
  UNIQUE (session_id, turn)
);

CREATE TABLE practice.voice_sample (            -- một câu mẫu cho mỗi giọng, đọc một lần rồi dùng chung
  voice               text PRIMARY KEY,
  object_key          text NOT NULL,
  created_at          timestamptz NOT NULL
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
  translation_tries   int NOT NULL DEFAULT 0,   -- số lượt dịch xong mà còn thiếu câu, đủ 5 thì dừng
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

-- ===== placement (BAND-95) =====
-- UNIQUE (user_id, test_id) trên attempt khi mode = PLACEMENT và chưa bỏ.
-- Đề đang dùng làm bài đầu vào của mỗi kỹ năng.
CREATE TABLE practice.placement_paper (
  skill               text PRIMARY KEY,         -- LISTENING | READING
  test_id             uuid NOT NULL,
  chosen_by           uuid NOT NULL,
  chosen_at           timestamptz NOT NULL
);

-- Hàng đợi phòng nói. Dòng còn lại sau khi vào phòng, tới lúc ai-service cho thấy phòng chạy được.
CREATE TABLE practice.speaking_queue (
  session_id          uuid PRIMARY KEY REFERENCES practice.speaking_session(id) ON DELETE CASCADE,
  user_id             uuid NOT NULL UNIQUE,
  joined_at           timestamptz NOT NULL,
  rank_at             timestamptz NOT NULL,   -- joined_at trừ head_start_seconds, nhỏ nhất vào trước
  head_start_seconds  int NOT NULL,           -- của gói và vé nhanh, không bao giờ giảm
  locked              boolean NOT NULL,       -- đứng đầu, không ai vượt được nữa
  called_until        timestamptz,            -- đang được gọi, giữ chỗ tới lúc này
  rests_until         timestamptz,            -- vừa bị BUSY, chưa gọi lại trước lúc này
  entered_at          timestamptz,            -- đã LIVE, chờ xác nhận
  missed              int NOT NULL,
  busy                int NOT NULL,
  absent_since        timestamptz,            -- không còn trang nào kết nối từ lúc này
  pass_id             uuid                    -- request_id của vé nhanh bên billing
);

CREATE TABLE practice.speaking_queue_gate (
  id  int PRIMARY KEY CHECK (id = 1)          -- một dòng, khoá trước khi đổi hàng
);
