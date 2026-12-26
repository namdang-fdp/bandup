-- BAND-28: one clock per room or lonely learner, focus minutes, tasks of a day and a fuller chat.

CREATE TABLE room.study_timer (
  id uuid NOT NULL,
  room_id uuid,
  user_id uuid,
  mode text NOT NULL,
  status text NOT NULL,
  phase text NOT NULL,
  round int NOT NULL,
  phase_seconds int NOT NULL,
  elapsed_millis bigint NOT NULL,
  running_since timestamptz,
  ends_at timestamptz,
  focus_minutes int NOT NULL,
  short_break_minutes int NOT NULL,
  long_break_minutes int NOT NULL,
  rounds int NOT NULL,
  guests_control boolean NOT NULL,
  version int NOT NULL,
  CONSTRAINT pk_study_timer PRIMARY KEY (id),
  CONSTRAINT fk_study_timer_room_id FOREIGN KEY (room_id) REFERENCES room.room (id),
  CONSTRAINT uq_study_timer_room_id UNIQUE (room_id),
  CONSTRAINT uq_study_timer_user_id UNIQUE (user_id),
  CONSTRAINT ck_study_timer_owner CHECK (num_nonnulls(room_id, user_id) = 1),
  CONSTRAINT ck_study_timer_mode CHECK (mode IN ('POMODORO', 'FREE')),
  CONSTRAINT ck_study_timer_status CHECK (status IN ('IDLE', 'RUNNING', 'PAUSED')),
  CONSTRAINT ck_study_timer_phase CHECK (phase IN ('FOCUS', 'SHORT_BREAK', 'LONG_BREAK')),
  CONSTRAINT ck_study_timer_running CHECK ((status = 'RUNNING') = (running_since IS NOT NULL)),
  CONSTRAINT ck_study_timer_focus CHECK (focus_minutes BETWEEN 5 AND 120),
  CONSTRAINT ck_study_timer_short CHECK (short_break_minutes BETWEEN 1 AND 30),
  CONSTRAINT ck_study_timer_long CHECK (long_break_minutes BETWEEN 1 AND 60),
  CONSTRAINT ck_study_timer_rounds CHECK (rounds BETWEEN 1 AND 12)
);

CREATE INDEX ix_study_timer_ends_at ON room.study_timer (ends_at) WHERE ends_at IS NOT NULL;

-- A session is one learner's. The clock knows about pauses, so the session does not repeat them.
ALTER TABLE room.study_session
  DROP CONSTRAINT ck_study_session_status,
  DROP COLUMN mode,
  DROP COLUMN created_at,
  ADD COLUMN last_seen_at timestamptz NOT NULL,
  ADD COLUMN last_active_at timestamptz NOT NULL,
  ADD COLUMN focus_seconds int NOT NULL DEFAULT 0,
  ADD CONSTRAINT ck_study_session_status CHECK (status IN ('RUNNING', 'ENDED')),
  ADD CONSTRAINT ck_study_session_ended CHECK ((status = 'ENDED') = (ended_at IS NOT NULL));

-- Whoever has two rooms open still studies once.
CREATE UNIQUE INDEX uq_study_session_running ON room.study_session (user_id) WHERE status = 'RUNNING';
CREATE INDEX ix_study_session_user_id ON room.study_session (user_id);

-- Only stretches of focus are kept, breaks count for nobody.
ALTER TABLE room.study_interval
  DROP CONSTRAINT ck_study_interval_type,
  DROP CONSTRAINT ck_study_interval_paused_seconds,
  DROP COLUMN order_index,
  DROP COLUMN type,
  DROP COLUMN status,
  DROP COLUMN paused_seconds,
  ADD COLUMN user_id uuid NOT NULL,
  ADD COLUMN announced boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT ck_study_interval_order CHECK (ended_at IS NULL OR ended_at > started_at);

CREATE UNIQUE INDEX uq_study_interval_open ON room.study_interval (study_session_id) WHERE ended_at IS NULL;
CREATE INDEX ix_study_interval_user_id ON room.study_interval (user_id, started_at);
CREATE INDEX ix_study_interval_unannounced ON room.study_interval (ended_at) WHERE NOT announced;

ALTER TABLE room.study_task
  DROP COLUMN description,
  DROP COLUMN completed,
  ADD COLUMN day date NOT NULL,
  ADD COLUMN completed_at timestamptz,
  ADD COLUMN room_id uuid,
  ADD CONSTRAINT fk_study_task_room_id FOREIGN KEY (room_id) REFERENCES room.room (id);

CREATE INDEX ix_study_task_user_id ON room.study_task (user_id, day);
CREATE INDEX ix_study_task_room_id ON room.study_task (room_id);

ALTER TABLE room.room_message
  ALTER COLUMN content DROP NOT NULL,
  ADD COLUMN client_id uuid NOT NULL,
  ADD COLUMN reply_to_id uuid,
  ADD COLUMN edited_at timestamptz,
  ADD COLUMN deleted_at timestamptz,
  ADD CONSTRAINT fk_room_message_reply_to_id FOREIGN KEY (reply_to_id)
    REFERENCES room.room_message (id) ON DELETE SET NULL,
  ADD CONSTRAINT uq_room_message_client_id UNIQUE (user_id, client_id),
  ADD CONSTRAINT ck_room_message_deleted CHECK ((deleted_at IS NULL) = (content IS NOT NULL));

DROP INDEX room.ix_room_message_room_id;
CREATE INDEX ix_room_message_room_id ON room.room_message (room_id, id);
CREATE INDEX ix_room_message_reply_to_id ON room.room_message (reply_to_id);
CREATE INDEX ix_room_message_created_at ON room.room_message (created_at);

CREATE TABLE room.message_reaction (
  message_id uuid NOT NULL,
  user_id uuid NOT NULL,
  kind text NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_message_reaction PRIMARY KEY (message_id, user_id),
  CONSTRAINT fk_message_reaction_message_id FOREIGN KEY (message_id)
    REFERENCES room.room_message (id) ON DELETE CASCADE,
  CONSTRAINT ck_message_reaction_kind CHECK (kind IN ('LIKE', 'LOVE', 'LAUGH', 'WOW', 'SAD', 'CHEER'))
);

ALTER TABLE room.room_member
  ADD COLUMN last_read_id uuid;
