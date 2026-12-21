-- BAND-12 V1 baseline for schema "analytics". Source: docs/architecture/db/analytics.sql (BAND-6 design).
-- Rules: no cross-schema foreign keys, text + CHECK instead of enums, every in-schema FK is indexed.

CREATE TABLE analytics.attempt_event (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  attempt_id uuid NOT NULL,
  attempt_section_id uuid,
  question_id uuid,
  event_type text NOT NULL,
  payload jsonb,
  client_ts timestamptz NOT NULL,
  received_at timestamptz NOT NULL,
  CONSTRAINT pk_attempt_event PRIMARY KEY (id),
  CONSTRAINT ck_attempt_event_event_type CHECK (event_type IN ('QUESTION_VIEW', 'OPTION_SELECT', 'OPTION_CHANGE', 'QUESTION_REVISIT', 'AUDIO_PLAY', 'WRITING_PAUSE', 'WRITING_REWRITE', 'SPEAKING_PAUSE', 'SPEAKING_FILLER', 'SPEAKING_SELF_CORRECT'))
);

CREATE TABLE analytics.question_signal (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  attempt_id uuid NOT NULL,
  question_id uuid NOT NULL,
  skill text NOT NULL,
  question_type text NOT NULL,
  time_to_first_ms int,
  total_time_ms int,
  change_count int NOT NULL,
  revisit_count int NOT NULL,
  is_correct boolean,
  inferred_confidence text NOT NULL,
  confirmed_confidence text,
  rule_version text NOT NULL,
  computed_at timestamptz NOT NULL,
  confirmed_at timestamptz,
  CONSTRAINT pk_question_signal PRIMARY KEY (id),
  CONSTRAINT uq_question_signal_question UNIQUE (attempt_id, question_id),
  CONSTRAINT ck_question_signal_inferred_confidence CHECK (inferred_confidence IN ('SURE', 'UNSURE')),
  CONSTRAINT ck_question_signal_confirmed_confidence CHECK (confirmed_confidence IS NULL OR confirmed_confidence IN ('SURE', 'UNSURE')),
  CONSTRAINT ck_question_signal_change_count CHECK (change_count >= 0),
  CONSTRAINT ck_question_signal_revisit_count CHECK (revisit_count >= 0),
  CONSTRAINT ck_question_signal_skill CHECK (skill IN ('LISTENING', 'READING', 'WRITING', 'SPEAKING'))
);

CREATE TABLE analytics.user_baseline (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  skill text NOT NULL,
  question_type text NOT NULL,
  median_time_ms int NOT NULL,
  sample_size int NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_user_baseline PRIMARY KEY (id),
  CONSTRAINT uq_user_baseline_skill_type UNIQUE (user_id, skill, question_type),
  CONSTRAINT ck_user_baseline_sample_size CHECK (sample_size >= 0),
  CONSTRAINT ck_user_baseline_skill CHECK (skill IN ('LISTENING', 'READING', 'WRITING', 'SPEAKING'))
);

CREATE TABLE analytics.skill_progress (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  attempt_id uuid NOT NULL,
  exam_code text NOT NULL,
  mode text NOT NULL,
  skill text NOT NULL,
  scaled_score numeric(5,2),
  sure_ratio numeric(5,4),
  recorded_at timestamptz NOT NULL,
  CONSTRAINT pk_skill_progress PRIMARY KEY (id),
  CONSTRAINT uq_skill_progress_skill UNIQUE (attempt_id, skill),
  CONSTRAINT ck_skill_progress_sure_ratio CHECK (sure_ratio IS NULL OR sure_ratio BETWEEN 0 AND 1),
  CONSTRAINT ck_skill_progress_exam_code CHECK (exam_code IN ('IELTS', 'VSTEP')),
  CONSTRAINT ck_skill_progress_mode CHECK (mode IN ('PRACTICE', 'MOCK_EXAM')),
  CONSTRAINT ck_skill_progress_skill CHECK (skill IN ('LISTENING', 'READING', 'WRITING', 'SPEAKING'))
);

CREATE TABLE analytics.question_stat (
  id uuid NOT NULL,
  question_id uuid NOT NULL,
  attempt_count int NOT NULL,
  correct_count int NOT NULL,
  option_distribution jsonb,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_question_stat PRIMARY KEY (id),
  CONSTRAINT uq_question_stat_question_id UNIQUE (question_id),
  CONSTRAINT ck_question_stat_attempt_count CHECK (attempt_count >= 0),
  CONSTRAINT ck_question_stat_correct_count CHECK (correct_count >= 0)
);
