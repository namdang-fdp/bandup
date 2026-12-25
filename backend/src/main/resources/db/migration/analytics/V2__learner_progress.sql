-- BAND-26: what learners do in an attempt, how sure they were, and their progress.
-- Nothing has written to these tables before.

ALTER TABLE analytics.attempt_event
  RENAME COLUMN attempt_section_id TO section_id;

ALTER TABLE analytics.attempt_event
  ADD COLUMN schema_version int NOT NULL,
  ADD COLUMN session_id uuid NOT NULL,
  ADD COLUMN seq int NOT NULL,
  ADD COLUMN elapsed_ms bigint NOT NULL,
  ALTER COLUMN payload SET NOT NULL,
  DROP CONSTRAINT ck_attempt_event_event_type,
  ADD CONSTRAINT ck_attempt_event_event_type CHECK (event_type IN (
    'ATTEMPT_OPEN', 'TAB_HIDDEN', 'TAB_VISIBLE', 'PART_OPEN', 'QUESTION_VIEW', 'ANSWER_CHANGE',
    'QUESTION_FLAG', 'AUDIO_PLAY', 'AUDIO_PAUSE', 'AUDIO_SEEK', 'AUDIO_RATE', 'WRITING_DRAFT',
    'WRITING_PAUSE'
  )),
  ADD CONSTRAINT ck_attempt_event_seq CHECK (seq >= 0),
  ADD CONSTRAINT ck_attempt_event_elapsed_ms CHECK (elapsed_ms >= 0);

CREATE INDEX ix_attempt_event_attempt_id ON analytics.attempt_event (attempt_id);

-- One row per attempt. Locking it makes everything that computes the attempt take turns.
CREATE TABLE analytics.attempt_analysis (
  attempt_id uuid NOT NULL,
  user_id uuid NOT NULL,
  test_id uuid NOT NULL,
  exam_code text NOT NULL,
  submitted_at timestamptz,
  confirmation text NOT NULL,
  rule_version text,
  computed_at timestamptz,
  CONSTRAINT pk_attempt_analysis PRIMARY KEY (attempt_id),
  CONSTRAINT ck_attempt_analysis_exam_code CHECK (exam_code IN ('IELTS', 'VSTEP')),
  CONSTRAINT ck_attempt_analysis_confirmation CHECK (confirmation IN ('OPEN', 'CONFIRMED', 'SKIPPED')),
  CONSTRAINT ck_attempt_analysis_computed CHECK (computed_at IS NULL OR (submitted_at IS NOT NULL AND rule_version IS NOT NULL))
);

CREATE INDEX ix_attempt_analysis_user_id ON analytics.attempt_analysis (user_id);

-- Without enough events there is no guess, and the row still tells whether the answer was right.
ALTER TABLE analytics.question_signal
  ADD COLUMN part_code text NOT NULL,
  ADD COLUMN reasons jsonb,
  ALTER COLUMN inferred_confidence DROP NOT NULL;

CREATE INDEX ix_question_signal_user_id ON analytics.question_signal (user_id);
CREATE INDEX ix_skill_progress_user_id ON analytics.skill_progress (user_id);
