-- Module room — schema "room". Refactor xong để đó, chưa phát triển thêm.
CREATE TABLE room.room (
  id           uuid PRIMARY KEY,
  code         text NOT NULL UNIQUE,
  name         text NOT NULL,
  description  text,
  privacy      text NOT NULL,                 -- PUBLIC | PRIVATE
  host_id      uuid NOT NULL,
  max_members  int,
  status       text NOT NULL,                 -- OPEN | CLOSED
  created_at   timestamptz NOT NULL,
  updated_at   timestamptz NOT NULL
);

CREATE TABLE room.room_member (
  id         uuid PRIMARY KEY,
  room_id    uuid NOT NULL REFERENCES room.room(id),
  user_id    uuid NOT NULL,
  role       text NOT NULL,                   -- HOST | GUEST
  joined_at  timestamptz NOT NULL,
  left_at    timestamptz
);

CREATE TABLE room.room_message (
  id          uuid PRIMARY KEY,
  room_id     uuid NOT NULL REFERENCES room.room(id),
  user_id     uuid NOT NULL,
  content     text NOT NULL,
  created_at  timestamptz NOT NULL
);

CREATE TABLE room.study_session (
  id          uuid PRIMARY KEY,
  user_id     uuid NOT NULL,
  room_id     uuid REFERENCES room.room(id),
  mode        text NOT NULL,                  -- POMODORO | FREE
  status      text NOT NULL,                  -- RUNNING | PAUSED | ENDED
  started_at  timestamptz NOT NULL,
  ended_at    timestamptz,
  created_at  timestamptz NOT NULL
);

CREATE TABLE room.study_interval (
  id                uuid PRIMARY KEY,
  study_session_id  uuid NOT NULL REFERENCES room.study_session(id),
  order_index       int NOT NULL,
  type              text NOT NULL,            -- FOCUS | SHORT_BREAK | LONG_BREAK
  status            text NOT NULL,
  started_at        timestamptz NOT NULL,
  ended_at          timestamptz,
  paused_seconds    int NOT NULL
);

CREATE TABLE room.study_task (
  id           uuid PRIMARY KEY,
  user_id      uuid NOT NULL,
  title        text NOT NULL,
  description  text,
  completed    boolean NOT NULL,
  created_at   timestamptz NOT NULL,
  updated_at   timestamptz NOT NULL
);
