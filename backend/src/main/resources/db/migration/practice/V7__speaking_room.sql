-- BAND-76: the speaking room. A session belongs to one test and every answer has a row of its own.
-- Nothing wrote to speaking_session before, so it has no rows to carry over.

ALTER TABLE practice.speaking_session
  DROP COLUMN recording_key,
  DROP COLUMN transcript,
  DROP COLUMN duration_ms,
  ADD COLUMN test_id uuid NOT NULL,
  -- The parts of the test that are asked, in the order of the paper.
  ADD COLUMN section_ids jsonb NOT NULL,
  ADD COLUMN examiner_id uuid,
  ADD COLUMN voice text NOT NULL,
  ADD COLUMN max_seconds int NOT NULL,
  ADD COLUMN seconds int,
  -- The use of the plan that the session holds. Null when somebody else settles that.
  ADD COLUMN feature_code text,
  ADD COLUMN end_reason text,
  -- SHA-256 of the ticket that opens the room once. The ticket itself is never stored.
  ADD COLUMN ticket_hash text,
  ADD COLUMN ticket_expires_at timestamptz,
  -- The sign-in that asked for the ticket, to notice when it ends. Forgotten with the session.
  ADD COLUMN login_id text,
  ADD CONSTRAINT ck_speaking_session_seconds CHECK (max_seconds > 0 AND seconds >= 0),
  ADD CONSTRAINT ck_speaking_session_feature CHECK (feature_code IN ('AI_SPEAKING_LIVE', 'AI_SPEAKING_TRIAL')),
  ADD CONSTRAINT ck_speaking_session_end_reason CHECK (
    end_reason IN ('COMPLETED', 'TIME_UP', 'LEFT', 'DISCONNECTED', 'REVOKED', 'BUSY', 'FAILED', 'EXPIRED')
  ),
  ADD CONSTRAINT ck_speaking_session_over CHECK (
    (status IN ('ENDED', 'FAILED')) = (end_reason IS NOT NULL)
    AND (status IN ('ENDED', 'FAILED')) = (ended_at IS NOT NULL)
  ),
  ADD CONSTRAINT ck_speaking_session_ticket CHECK (
    num_nonnulls(ticket_hash, ticket_expires_at) IN (0, 2)
    AND (ticket_hash IS NULL OR status IN ('CREATED', 'LIVE'))
  );

CREATE UNIQUE INDEX uq_speaking_session_ticket_hash ON practice.speaking_session (ticket_hash);
-- One room at a time for everybody.
CREATE UNIQUE INDEX uq_speaking_session_open_user
  ON practice.speaking_session (user_id)
  WHERE status IN ('CREATED', 'LIVE');
CREATE INDEX ix_speaking_session_user_id ON practice.speaking_session (user_id, id);

CREATE TABLE practice.speaking_answer (
  id uuid NOT NULL,
  session_id uuid NOT NULL,
  -- The number that the room gave the question. Gaps are lines without an answer.
  turn int NOT NULL,
  part_code text NOT NULL,
  -- Null for a question that the examiner made up.
  question_id uuid,
  follow_up boolean NOT NULL,
  question text NOT NULL,
  seconds numeric(6,1) NOT NULL,
  -- What was understood, with times and accuracy by word. Empty: silence. Null: nobody could tell.
  phrases jsonb,
  recording_key text,
  recording_expires_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_speaking_answer PRIMARY KEY (id),
  CONSTRAINT fk_speaking_answer_session_id FOREIGN KEY (session_id) REFERENCES practice.speaking_session (id),
  CONSTRAINT uq_speaking_answer_session_turn UNIQUE (session_id, turn),
  CONSTRAINT ck_speaking_answer_turn CHECK (turn > 0),
  CONSTRAINT ck_speaking_answer_seconds CHECK (seconds >= 0),
  CONSTRAINT ck_speaking_answer_recording CHECK (num_nonnulls(recording_key, recording_expires_at) IN (0, 2))
);

CREATE INDEX ix_speaking_answer_recording_expires_at
  ON practice.speaking_answer (recording_expires_at)
  WHERE recording_key IS NOT NULL;
