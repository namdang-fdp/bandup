-- BAND-53: the full mock exam. V1 planned this table, and nothing has written to it before.

ALTER TABLE practice.mock_exam_run
  DROP COLUMN current_section_id,
  -- The skill that is open or comes after the break. Empty once the papers are handed in.
  ADD COLUMN current_skill text,
  ADD COLUMN speaking_session_id uuid,
  ADD COLUMN speaking_deadline_at timestamptz,
  ADD COLUMN speaking_skipped_at timestamptz,
  ADD COLUMN spoken_at timestamptz,
  ADD CONSTRAINT fk_mock_exam_run_speaking_session_id
    FOREIGN KEY (speaking_session_id) REFERENCES practice.speaking_session (id),
  ADD CONSTRAINT ck_mock_exam_run_current_skill
    CHECK (current_skill IN ('LISTENING', 'READING', 'WRITING')),
  -- A start in the future is a break.
  ADD CONSTRAINT ck_mock_exam_run_clock
    CHECK (current_skill IS NULL OR section_started_at < section_deadline_at),
  ADD CONSTRAINT ck_mock_exam_run_speaking
    CHECK (spoken_at IS NULL OR speaking_skipped_at IS NULL);

UPDATE practice.mock_exam_run SET audio_played = '[]' WHERE audio_played IS NULL;

ALTER TABLE practice.mock_exam_run ALTER COLUMN audio_played SET NOT NULL;

CREATE INDEX ix_mock_exam_run_deadline
  ON practice.mock_exam_run (section_deadline_at)
  WHERE current_skill IS NOT NULL;

CREATE INDEX ix_mock_exam_run_speaking_session_id
  ON practice.mock_exam_run (speaking_session_id);

-- One exam at a time.
CREATE UNIQUE INDEX uq_attempt_running_mock_exam
  ON practice.attempt (user_id)
  WHERE mode = 'MOCK_EXAM' AND status = 'IN_PROGRESS';
