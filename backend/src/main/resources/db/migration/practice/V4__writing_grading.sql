-- BAND-24: which language and prompt produced a grading, and one live grading per answer.

ALTER TABLE practice.ai_grading
  ADD COLUMN language text NOT NULL DEFAULT 'vi',
  ADD COLUMN prompt_version int,
  ADD CONSTRAINT ck_ai_grading_language CHECK (language IN ('vi', 'en'));

ALTER TABLE practice.ai_grading
  ALTER COLUMN language DROP DEFAULT;

-- A failed grading may be followed by a new one.
CREATE UNIQUE INDEX uq_ai_grading_live_answer
  ON practice.ai_grading (answer_id)
  WHERE status IN ('QUEUED', 'RUNNING', 'SUCCEEDED');

CREATE INDEX ix_ai_grading_waiting
  ON practice.ai_grading (requested_at)
  WHERE status = 'QUEUED';
