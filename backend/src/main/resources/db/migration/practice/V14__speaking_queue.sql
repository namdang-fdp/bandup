-- The queue of the speaking room. A session that waits stays CREATED and has a row here.

CREATE TABLE practice.speaking_queue (
  session_id uuid NOT NULL,
  user_id uuid NOT NULL,
  joined_at timestamptz NOT NULL,
  -- joined_at less the head start. The smallest one goes first.
  rank_at timestamptz NOT NULL,
  -- What the plan and a fast pass are worth. Never falls while somebody waits.
  head_start_seconds int NOT NULL,
  -- Reached the head of the queue, and nobody goes past any more.
  locked boolean NOT NULL,
  -- Set while the learner is called: the place is kept until then.
  called_until timestamptz,
  -- Set when the room was busy after all: not called again before.
  rests_until timestamptz,
  -- The session is LIVE, but ai-service has not shown yet that the room works. Until then a room
  -- that turns out to be busy can put the learner back, with the pass.
  entered_at timestamptz,
  missed int NOT NULL,
  busy int NOT NULL,
  -- Since when no page of the learner is connected.
  absent_since timestamptz,
  -- The request id of the fast pass in billing. Null without one.
  pass_id uuid,
  CONSTRAINT pk_speaking_queue PRIMARY KEY (session_id),
  CONSTRAINT uq_speaking_queue_user UNIQUE (user_id),
  CONSTRAINT fk_speaking_queue_session
    FOREIGN KEY (session_id) REFERENCES practice.speaking_session (id) ON DELETE CASCADE,
  CONSTRAINT ck_speaking_queue_counts
    CHECK (head_start_seconds >= 0 AND missed >= 0 AND busy >= 0),
  CONSTRAINT ck_speaking_queue_entered CHECK (entered_at IS NULL OR called_until IS NULL)
);

-- One row that every change of the queue locks first, so that two learners never get the last place.
CREATE TABLE practice.speaking_queue_gate (
  id int NOT NULL,
  CONSTRAINT pk_speaking_queue_gate PRIMARY KEY (id),
  CONSTRAINT ck_speaking_queue_gate_one CHECK (id = 1)
);

INSERT INTO practice.speaking_queue_gate (id) VALUES (1);
