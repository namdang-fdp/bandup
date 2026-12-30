-- BAND-115: feedback on every answer of a speaking session, and questions that are said again.

ALTER TABLE practice.ai_grading
  -- One entry for each answer that got feedback. Null for gradings from before this.
  ADD COLUMN answers jsonb,
  -- The turn of the answer to look at first.
  ADD COLUMN weakest_turn int,
  -- Set while feedback that was missing is asked for again. The score is not touched by that.
  ADD COLUMN answers_request_id uuid,
  ADD COLUMN answers_requested_at timestamptz,
  ADD CONSTRAINT ck_ai_grading_answers_request CHECK (
    num_nonnulls(answers_request_id, answers_requested_at) = 0
    OR num_nonnulls(answers_request_id, answers_requested_at) = 2 AND status = 'SUCCEEDED'
  );

-- The better version read aloud. Null until somebody wants to hear it.
ALTER TABLE practice.speaking_answer ADD COLUMN better_voice_key text;

CREATE TABLE practice.speaking_try (
  id uuid NOT NULL,
  answer_id uuid NOT NULL,
  -- The upload it came from, so that sending it twice makes one try.
  upload_id uuid NOT NULL,
  status text NOT NULL,
  -- These five are null until it SUCCEEDED. No phrases is silence, which is not compared.
  seconds numeric(6,1),
  phrases jsonb,
  improved text,
  missing text,
  model text,
  prompt_version int,
  -- A short code, never content.
  error text,
  recording_key text,
  recording_expires_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_speaking_try PRIMARY KEY (id),
  CONSTRAINT fk_speaking_try_answer_id FOREIGN KEY (answer_id) REFERENCES practice.speaking_answer (id),
  CONSTRAINT uq_speaking_try_upload_id UNIQUE (upload_id),
  CONSTRAINT ck_speaking_try_status CHECK (status IN ('QUEUED', 'SUCCEEDED', 'FAILED')),
  CONSTRAINT ck_speaking_try_heard CHECK (status <> 'SUCCEEDED' OR num_nonnulls(seconds, phrases) = 2),
  CONSTRAINT ck_speaking_try_recording CHECK (num_nonnulls(recording_key, recording_expires_at) IN (0, 2))
);

CREATE INDEX ix_speaking_try_answer_id ON practice.speaking_try (answer_id);

-- Two tabs that send at once make one try.
CREATE UNIQUE INDEX uq_speaking_try_waiting ON practice.speaking_try (answer_id) WHERE status = 'QUEUED';

CREATE INDEX ix_speaking_try_recording_expires_at
  ON practice.speaking_try (recording_expires_at)
  WHERE recording_key IS NOT NULL;
