-- Module analytics — schema "analytics". Mọi ID bài làm/câu hỏi trỏ sang practice/content: chỉ lưu ID.
CREATE TABLE analytics.attempt_event (
  id                  uuid PRIMARY KEY,
  user_id             uuid NOT NULL,
  attempt_id          uuid NOT NULL,
  attempt_section_id  uuid,
  question_id         uuid,
  event_type          text NOT NULL,          -- QUESTION_VIEW | OPTION_SELECT | OPTION_CHANGE | QUESTION_REVISIT | AUDIO_PLAY | WRITING_PAUSE | WRITING_REWRITE | SPEAKING_PAUSE | SPEAKING_FILLER | SPEAKING_SELF_CORRECT
  payload             jsonb,
  client_ts           timestamptz NOT NULL,
  received_at         timestamptz NOT NULL
);

CREATE TABLE analytics.question_signal (
  id                    uuid PRIMARY KEY,
  user_id               uuid NOT NULL,
  attempt_id            uuid NOT NULL,
  question_id           uuid NOT NULL,
  skill                 text NOT NULL,
  question_type         text NOT NULL,
  time_to_first_ms      int,
  total_time_ms         int,
  change_count          int NOT NULL,
  revisit_count         int NOT NULL,
  is_correct            boolean,
  inferred_confidence   text NOT NULL,        -- SURE | UNSURE
  confirmed_confidence  text,                 -- người dùng xác nhận ở trang kết quả
  rule_version          text NOT NULL,
  computed_at           timestamptz NOT NULL,
  confirmed_at          timestamptz
);

CREATE TABLE analytics.user_baseline (
  id              uuid PRIMARY KEY,
  user_id         uuid NOT NULL,
  skill           text NOT NULL,
  question_type   text NOT NULL,
  median_time_ms  int NOT NULL,
  sample_size     int NOT NULL,
  updated_at      timestamptz NOT NULL
);

CREATE TABLE analytics.skill_progress (
  id            uuid PRIMARY KEY,
  user_id       uuid NOT NULL,
  attempt_id    uuid NOT NULL,
  exam_code     text NOT NULL,
  mode          text NOT NULL,
  skill         text NOT NULL,
  scaled_score  numeric(5,2),
  sure_ratio    numeric(5,4),
  recorded_at   timestamptz NOT NULL
);

CREATE TABLE analytics.question_stat (
  id                   uuid PRIMARY KEY,
  question_id          uuid NOT NULL UNIQUE,
  attempt_count        int NOT NULL,
  correct_count        int NOT NULL,
  option_distribution  jsonb,
  updated_at           timestamptz NOT NULL
);

-- Điểm thi cũ do người học nhập (BAND-95). Chỉ thêm dòng, bộ mới nhất của một kỳ thi được dùng.
CREATE TABLE analytics.reported_score (
  id            uuid PRIMARY KEY,
  user_id       uuid NOT NULL,
  exam_code     text NOT NULL,        -- IELTS | VSTEP
  skill         text NOT NULL,
  score         numeric(4,2) NOT NULL,
  taken_on      date NOT NULL,
  reported_at   timestamptz NOT NULL,
  UNIQUE (user_id, exam_code, reported_at, skill)
);
