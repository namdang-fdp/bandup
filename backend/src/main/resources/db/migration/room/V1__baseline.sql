-- BAND-12 V1 baseline for schema "room". Source: docs/architecture/db/room.sql (BAND-6 design).
-- Rules: no cross-schema foreign keys, text + CHECK instead of enums, every in-schema FK is indexed.

CREATE TABLE room.room (
  id uuid NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  description text,
  privacy text NOT NULL,
  host_id uuid NOT NULL,
  max_members int,
  status text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_room PRIMARY KEY (id),
  CONSTRAINT uq_room_code UNIQUE (code),
  CONSTRAINT ck_room_privacy CHECK (privacy IN ('PUBLIC', 'PRIVATE')),
  CONSTRAINT ck_room_status CHECK (status IN ('OPEN', 'CLOSED')),
  CONSTRAINT ck_room_max_members CHECK (max_members IS NULL OR max_members > 0)
);

CREATE TABLE room.room_member (
  id uuid NOT NULL,
  room_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role text NOT NULL,
  joined_at timestamptz NOT NULL,
  left_at timestamptz,
  CONSTRAINT pk_room_member PRIMARY KEY (id),
  CONSTRAINT fk_room_member_room_id FOREIGN KEY (room_id) REFERENCES room.room (id),
  CONSTRAINT ck_room_member_role CHECK (role IN ('HOST', 'GUEST'))
);

CREATE INDEX ix_room_member_room_id ON room.room_member (room_id);

CREATE TABLE room.room_message (
  id uuid NOT NULL,
  room_id uuid NOT NULL,
  user_id uuid NOT NULL,
  content text NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_room_message PRIMARY KEY (id),
  CONSTRAINT fk_room_message_room_id FOREIGN KEY (room_id) REFERENCES room.room (id)
);

CREATE INDEX ix_room_message_room_id ON room.room_message (room_id);

CREATE TABLE room.study_session (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  room_id uuid,
  mode text NOT NULL,
  status text NOT NULL,
  started_at timestamptz NOT NULL,
  ended_at timestamptz,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_study_session PRIMARY KEY (id),
  CONSTRAINT fk_study_session_room_id FOREIGN KEY (room_id) REFERENCES room.room (id),
  CONSTRAINT ck_study_session_mode CHECK (mode IN ('POMODORO', 'FREE')),
  CONSTRAINT ck_study_session_status CHECK (status IN ('RUNNING', 'PAUSED', 'ENDED'))
);

CREATE INDEX ix_study_session_room_id ON room.study_session (room_id);

CREATE TABLE room.study_interval (
  id uuid NOT NULL,
  study_session_id uuid NOT NULL,
  order_index int NOT NULL,
  type text NOT NULL,
  status text NOT NULL,
  started_at timestamptz NOT NULL,
  ended_at timestamptz,
  paused_seconds int NOT NULL,
  CONSTRAINT pk_study_interval PRIMARY KEY (id),
  CONSTRAINT fk_study_interval_study_session_id FOREIGN KEY (study_session_id) REFERENCES room.study_session (id),
  CONSTRAINT ck_study_interval_type CHECK (type IN ('FOCUS', 'SHORT_BREAK', 'LONG_BREAK')),
  CONSTRAINT ck_study_interval_paused_seconds CHECK (paused_seconds >= 0)
);

CREATE INDEX ix_study_interval_study_session_id ON room.study_interval (study_session_id);

CREATE TABLE room.study_task (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  title text NOT NULL,
  description text,
  completed boolean NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_study_task PRIMARY KEY (id)
);

-- A user is in a room at most once at a time.
CREATE UNIQUE INDEX uq_room_member_active ON room.room_member (room_id, user_id) WHERE left_at IS NULL;
