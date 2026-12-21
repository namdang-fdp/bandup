-- BAND-12 V1 baseline for schema "practice". Source: docs/architecture/db/practice.sql (BAND-6 design).
-- Rules: no cross-schema foreign keys, text + CHECK instead of enums, every in-schema FK is indexed.

CREATE TABLE practice.attempt (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  test_id uuid NOT NULL,
  exam_code text NOT NULL,
  mode text NOT NULL,
  status text NOT NULL,
  time_limit_seconds int,
  started_at timestamptz NOT NULL,
  submitted_at timestamptz,
  graded_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_attempt PRIMARY KEY (id),
  CONSTRAINT ck_attempt_mode CHECK (mode IN ('PRACTICE', 'MOCK_EXAM')),
  CONSTRAINT ck_attempt_status CHECK (status IN ('IN_PROGRESS', 'SUBMITTED', 'GRADING', 'GRADED', 'ABANDONED')),
  CONSTRAINT ck_attempt_time_limit_seconds CHECK (time_limit_seconds IS NULL OR time_limit_seconds > 0),
  CONSTRAINT ck_attempt_exam_code CHECK (exam_code IN ('IELTS', 'VSTEP'))
);

CREATE TABLE practice.attempt_section (
  id uuid NOT NULL,
  attempt_id uuid NOT NULL,
  section_id uuid NOT NULL,
  order_index int NOT NULL,
  skill text NOT NULL,
  part_code text NOT NULL,
  status text NOT NULL,
  started_at timestamptz,
  submitted_at timestamptz,
  time_spent_ms bigint,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_attempt_section PRIMARY KEY (id),
  CONSTRAINT uq_attempt_section_order UNIQUE (attempt_id, order_index),
  CONSTRAINT fk_attempt_section_attempt_id FOREIGN KEY (attempt_id) REFERENCES practice.attempt (id),
  CONSTRAINT ck_attempt_section_status CHECK (status IN ('NOT_STARTED', 'IN_PROGRESS', 'SUBMITTED')),
  CONSTRAINT ck_attempt_section_time_spent_ms CHECK (time_spent_ms IS NULL OR time_spent_ms >= 0),
  CONSTRAINT ck_attempt_section_skill CHECK (skill IN ('LISTENING', 'READING', 'WRITING', 'SPEAKING'))
);

CREATE TABLE practice.answer (
  id uuid NOT NULL,
  attempt_section_id uuid NOT NULL,
  question_id uuid NOT NULL,
  response jsonb,
  is_correct boolean,
  points_awarded numeric(6,2),
  marked_for_review boolean NOT NULL,
  answered_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_answer PRIMARY KEY (id),
  CONSTRAINT uq_answer_question UNIQUE (attempt_section_id, question_id),
  CONSTRAINT fk_answer_attempt_section_id FOREIGN KEY (attempt_section_id) REFERENCES practice.attempt_section (id),
  CONSTRAINT ck_answer_points_awarded CHECK (points_awarded IS NULL OR points_awarded >= 0)
);

CREATE TABLE practice.mock_exam_run (
  id uuid NOT NULL,
  attempt_id uuid NOT NULL,
  current_section_id uuid,
  section_started_at timestamptz,
  section_deadline_at timestamptz,
  audio_played jsonb,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_mock_exam_run PRIMARY KEY (id),
  CONSTRAINT uq_mock_exam_run_attempt_id UNIQUE (attempt_id),
  CONSTRAINT fk_mock_exam_run_attempt_id FOREIGN KEY (attempt_id) REFERENCES practice.attempt (id)
);

CREATE TABLE practice.score_result (
  id uuid NOT NULL,
  attempt_id uuid NOT NULL,
  attempt_section_id uuid,
  skill text,
  scoring_policy text NOT NULL,
  raw_score numeric(8,2),
  max_score numeric(8,2),
  scaled_score numeric(5,2) NOT NULL,
  scale text NOT NULL,
  level text,
  is_estimate boolean NOT NULL,
  computed_at timestamptz NOT NULL,
  CONSTRAINT pk_score_result PRIMARY KEY (id),
  CONSTRAINT uq_score_result_scope UNIQUE NULLS NOT DISTINCT (attempt_id, attempt_section_id, skill, scoring_policy),
  CONSTRAINT fk_score_result_attempt_id FOREIGN KEY (attempt_id) REFERENCES practice.attempt (id),
  CONSTRAINT fk_score_result_attempt_section_id FOREIGN KEY (attempt_section_id) REFERENCES practice.attempt_section (id),
  CONSTRAINT ck_score_result_scoring_policy CHECK (scoring_policy IN ('IELTS_V1', 'VSTEP_V1')),
  CONSTRAINT ck_score_result_scale CHECK (scale IN ('IELTS_BAND_9', 'VSTEP_10')),
  CONSTRAINT ck_score_result_level CHECK (level IS NULL OR level IN ('B1', 'B2', 'C1')),
  CONSTRAINT ck_score_result_scaled_score CHECK (scaled_score >= 0),
  CONSTRAINT ck_score_result_skill CHECK (skill IN ('LISTENING', 'READING', 'WRITING', 'SPEAKING'))
);

CREATE INDEX ix_score_result_attempt_section_id ON practice.score_result (attempt_section_id);

CREATE TABLE practice.speaking_session (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  attempt_section_id uuid,
  exam_code text NOT NULL,
  mode text NOT NULL,
  status text NOT NULL,
  recording_key text,
  transcript jsonb,
  duration_ms bigint,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_speaking_session PRIMARY KEY (id),
  CONSTRAINT fk_speaking_session_attempt_section_id FOREIGN KEY (attempt_section_id) REFERENCES practice.attempt_section (id),
  CONSTRAINT ck_speaking_session_mode CHECK (mode IN ('PRACTICE', 'EXAM')),
  CONSTRAINT ck_speaking_session_status CHECK (status IN ('CREATED', 'LIVE', 'ENDED', 'FAILED')),
  CONSTRAINT ck_speaking_session_duration_ms CHECK (duration_ms IS NULL OR duration_ms >= 0),
  CONSTRAINT ck_speaking_session_exam_code CHECK (exam_code IN ('IELTS', 'VSTEP'))
);

CREATE INDEX ix_speaking_session_attempt_section_id ON practice.speaking_session (attempt_section_id);

CREATE TABLE practice.ai_grading (
  id uuid NOT NULL,
  answer_id uuid,
  speaking_session_id uuid,
  kind text NOT NULL,
  status text NOT NULL,
  rubric_code text NOT NULL,
  model text,
  criteria jsonb,
  feedback jsonb,
  overall_score numeric(5,2),
  background_job_id uuid,
  error text,
  requested_at timestamptz NOT NULL,
  completed_at timestamptz,
  CONSTRAINT pk_ai_grading PRIMARY KEY (id),
  CONSTRAINT fk_ai_grading_answer_id FOREIGN KEY (answer_id) REFERENCES practice.answer (id),
  CONSTRAINT fk_ai_grading_speaking_session_id FOREIGN KEY (speaking_session_id) REFERENCES practice.speaking_session (id),
  CONSTRAINT ck_ai_grading_kind CHECK (kind IN ('WRITING', 'SPEAKING')),
  CONSTRAINT ck_ai_grading_status CHECK (status IN ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED')),
  CONSTRAINT ck_ai_grading_subject CHECK (num_nonnulls(answer_id, speaking_session_id) = 1)
);

CREATE INDEX ix_ai_grading_answer_id ON practice.ai_grading (answer_id);
CREATE INDEX ix_ai_grading_speaking_session_id ON practice.ai_grading (speaking_session_id);
