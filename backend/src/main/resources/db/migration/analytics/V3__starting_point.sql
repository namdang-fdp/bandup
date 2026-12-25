-- BAND-95: placement tests, and scores learners bring from an earlier exam.

ALTER TABLE analytics.skill_progress
  DROP CONSTRAINT ck_skill_progress_mode,
  ADD CONSTRAINT ck_skill_progress_mode CHECK (mode IN ('PRACTICE', 'MOCK_EXAM', 'PLACEMENT'));

-- Rows are only added. Those with the newest reported_at of an exam count.
CREATE TABLE analytics.reported_score (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  exam_code text NOT NULL,
  skill text NOT NULL,
  score numeric(4,2) NOT NULL,
  taken_on date NOT NULL,
  reported_at timestamptz NOT NULL,
  CONSTRAINT pk_reported_score PRIMARY KEY (id),
  CONSTRAINT uq_reported_score_skill UNIQUE (user_id, exam_code, reported_at, skill),
  CONSTRAINT ck_reported_score_exam_code CHECK (exam_code IN ('IELTS', 'VSTEP')),
  CONSTRAINT ck_reported_score_skill CHECK (skill IN ('LISTENING', 'READING', 'WRITING', 'SPEAKING')),
  CONSTRAINT ck_reported_score_score CHECK (score BETWEEN 0 AND 10)
);
