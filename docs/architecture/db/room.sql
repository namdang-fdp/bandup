-- Module room — schema "room", as it is after V6 (ADR-014).
CREATE TABLE room.room (
  id              uuid PRIMARY KEY,
  kind            text NOT NULL DEFAULT 'STUDY', -- STUDY | ALLEY
  code            text NOT NULL UNIQUE,
  name            text NOT NULL,
  description     text,
  privacy         text NOT NULL,         -- PUBLIC | FRIENDS | PRIVATE
  host_id         uuid,                  -- null in an alley, and only there
  max_members     int NOT NULL,          -- 2 to 50
  status          text NOT NULL,         -- OPEN | CLOSED
  created_at      timestamptz NOT NULL,
  updated_at      timestamptz NOT NULL,
  last_active_at  timestamptz NOT NULL   -- 60 quiet days close a room
);

-- One row, locked by everybody who enters or leaves an alley, before any room.
CREATE TABLE room.alley_gate (
  id  int PRIMARY KEY CHECK (id = 1)
);

CREATE TABLE room.alley_choice (
  user_id    uuid PRIMARY KEY,
  name_only  boolean NOT NULL       -- the others see no streak, division, plan or link
);

CREATE TABLE room.room_member (
  id            uuid PRIMARY KEY,
  room_id       uuid NOT NULL REFERENCES room.room(id),
  user_id       uuid NOT NULL,
  role          text NOT NULL,         -- HOST | GUEST
  joined_at     timestamptz NOT NULL,
  left_at       timestamptz,
  last_seen_at  timestamptz NOT NULL,  -- a seat is kept for 24 hours while the room is full
  last_read_id  uuid                   -- the last message read
);

CREATE TABLE room.room_message (
  id           uuid PRIMARY KEY,
  room_id      uuid NOT NULL REFERENCES room.room(id),
  user_id      uuid NOT NULL,
  content      text,           -- text only, empty once deleted, kept for 90 days
  created_at   timestamptz NOT NULL,
  client_id    uuid NOT NULL,  -- set by the browser, UNIQUE (user_id, client_id)
  reply_to_id  uuid REFERENCES room.room_message(id) ON DELETE SET NULL,
  edited_at    timestamptz,
  deleted_at   timestamptz
);

CREATE TABLE room.study_session (
  id              uuid PRIMARY KEY,
  user_id         uuid NOT NULL,
  room_id         uuid REFERENCES room.room(id),  -- empty while studying alone
  status          text NOT NULL,                  -- RUNNING | ENDED
  started_at      timestamptz NOT NULL,
  ended_at        timestamptz,
  last_seen_at    timestamptz NOT NULL,
  last_active_at  timestamptz NOT NULL,
  focus_seconds   int NOT NULL DEFAULT 0          -- worked out by the server
);

CREATE TABLE room.study_interval (
  id                uuid PRIMARY KEY,
  study_session_id  uuid NOT NULL REFERENCES room.study_session(id),
  started_at        timestamptz NOT NULL,
  ended_at          timestamptz,
  user_id           uuid NOT NULL,
  announced         boolean NOT NULL DEFAULT false   -- the event went out, streaks follow it
);

CREATE TABLE room.study_task (
  id            uuid PRIMARY KEY,
  user_id       uuid NOT NULL,
  title         text NOT NULL,
  created_at    timestamptz NOT NULL,
  updated_at    timestamptz NOT NULL,
  day           date NOT NULL,                  -- the learner's day
  completed_at  timestamptz,
  room_id       uuid REFERENCES room.room(id)   -- the room that may see it
);

CREATE TABLE room.room_ban (
  room_id     uuid NOT NULL REFERENCES room.room(id),
  user_id     uuid NOT NULL,
  created_at  timestamptz NOT NULL,
  PRIMARY KEY (room_id, user_id)
);

CREATE TABLE room.room_invite (
  room_id     uuid NOT NULL REFERENCES room.room(id),
  user_id     uuid NOT NULL,
  invited_by  uuid NOT NULL,
  created_at  timestamptz NOT NULL,
  expires_at  timestamptz NOT NULL,  -- 7 days
  PRIMARY KEY (room_id, user_id)
);

CREATE TABLE room.study_timer (
  id                   uuid PRIMARY KEY,
  room_id              uuid UNIQUE REFERENCES room.room(id),  -- one of a room or of a learner
  user_id              uuid UNIQUE,
  mode                 text NOT NULL,                         -- POMODORO | FREE
  status               text NOT NULL,                         -- IDLE | RUNNING | PAUSED
  phase                text NOT NULL,                         -- FOCUS | SHORT_BREAK | LONG_BREAK
  round                int NOT NULL,
  phase_seconds        int NOT NULL,
  elapsed_millis       bigint NOT NULL,
  running_since        timestamptz,
  ends_at              timestamptz,                           -- when the server moves on
  focus_minutes        int NOT NULL,
  short_break_minutes  int NOT NULL,
  long_break_minutes   int NOT NULL,
  rounds               int NOT NULL,
  guests_control       boolean NOT NULL,
  version              int NOT NULL                           -- of two presses at once one counts
);

CREATE TABLE room.message_reaction (
  message_id  uuid NOT NULL REFERENCES room.room_message(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL,
  kind        text NOT NULL,  -- LIKE | LOVE | LAUGH | WOW | SAD | CHEER
  created_at  timestamptz NOT NULL,
  PRIMARY KEY (message_id, user_id)
);

CREATE TABLE room.call_seat (
  id            uuid PRIMARY KEY,
  room_id       uuid NOT NULL REFERENCES room.room(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL,
  session_hash  text NOT NULL,  -- of the sign-in that sits here, so signing out ends it
  line          text,           -- the provider's session, never sent to anyone
  entered_at    timestamptz NOT NULL,
  seen_at       timestamptz NOT NULL,
  left_at       timestamptz     -- kept for 30 days
);

CREATE TABLE room.call_track (
  id         uuid PRIMARY KEY,
  seat_id    uuid NOT NULL REFERENCES room.call_seat(id) ON DELETE CASCADE,
  source     text NOT NULL,  -- MIC | CAMERA | SCREEN
  mid        text NOT NULL,
  live       boolean NOT NULL,
  muted      boolean NOT NULL,
  opened_at  timestamptz NOT NULL,
  closed_at  timestamptz,
  cut        text            -- DUE | DONE: ended without the help of the browser
);

CREATE TABLE room.call_view (
  id         uuid PRIMARY KEY,
  seat_id    uuid NOT NULL REFERENCES room.call_seat(id) ON DELETE CASCADE,
  track_id   uuid NOT NULL REFERENCES room.call_track(id) ON DELETE CASCADE,
  mid        text,
  quality    text NOT NULL,  -- HIGH | LOW
  opened_at  timestamptz NOT NULL,
  closed_at  timestamptz,
  cut        text            -- DUE | DONE
);

CREATE TABLE room.call_hidden (
  user_id     uuid NOT NULL,
  hidden_id   uuid NOT NULL,  -- neither heard nor seen, in every room
  created_at  timestamptz NOT NULL,
  PRIMARY KEY (user_id, hidden_id)
);

CREATE TABLE room.call_lock (
  user_id     uuid PRIMARY KEY,
  locked_by   uuid,           -- null: three people reported them, only the alley is silent
  created_at  timestamptz NOT NULL
);

CREATE TABLE room.call_usage (
  hour   timestamptz NOT NULL,
  kind   text NOT NULL,    -- AUDIO | VIDEO
  bytes  bigint NOT NULL,  -- an estimate of what went down
  PRIMARY KEY (hour, kind)
);

CREATE TABLE room.call_measure (
  month        date PRIMARY KEY,
  bytes        bigint NOT NULL,  -- what the provider counted
  measured_at  timestamptz NOT NULL
);

CREATE TABLE room.call_minutes (
  user_id  uuid NOT NULL,
  day      date NOT NULL,
  minutes  int NOT NULL,  -- with a picture, for the limit of a day
  PRIMARY KEY (user_id, day)
);

CREATE TABLE room.study_plan (
  id          uuid PRIMARY KEY,
  room_id     uuid NOT NULL REFERENCES room.room(id),
  created_by  uuid NOT NULL,
  title       text NOT NULL,
  repeats     text NOT NULL,         -- NONE | DAILY | WEEKLY
  first_at    timestamptz NOT NULL,  -- every other time is worked out from it
  zone        text NOT NULL,         -- of whoever made it
  minutes     int NOT NULL,
  test_id     uuid,                  -- content.test
  starts_at   timestamptz NOT NULL,  -- the one that runs now or comes next
  ends_at     timestamptz NOT NULL,
  remind_at   timestamptz,           -- 10 minutes before, empty once told
  created_at  timestamptz NOT NULL,
  updated_at  timestamptz NOT NULL
);

CREATE TABLE room.plan_reminder (
  plan_id     uuid NOT NULL REFERENCES room.study_plan(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL,
  created_at  timestamptz NOT NULL,
  PRIMARY KEY (plan_id, user_id)
);

CREATE TABLE room.plan_score (
  plan_id     uuid NOT NULL REFERENCES room.study_plan(id) ON DELETE CASCADE,
  starts_at   timestamptz NOT NULL,  -- which time of a repeating plan
  user_id     uuid NOT NULL,
  attempt_id  uuid NOT NULL,         -- practice.attempt; the score is read from there
  created_at  timestamptz NOT NULL,
  PRIMARY KEY (plan_id, starts_at, user_id)
);

CREATE TABLE room.room_report (
  id            uuid PRIMARY KEY,
  kind          text NOT NULL,  -- ROOM | USER | MESSAGE
  room_id       uuid NOT NULL REFERENCES room.room(id),
  user_id       uuid,
  message_id    uuid,
  message_text  text,           -- as it was when reported
  reporter_id   uuid,           -- this, the text and the note go 90 days after it was handled
  reason        text NOT NULL,  -- HARASSMENT | SEXUAL | HATE_OR_VIOLENCE | SPAM | OTHER
  note          text,
  status        text NOT NULL,  -- OPEN | RESOLVED | DISMISSED
  handled_by    uuid,
  handled_at    timestamptz,
  created_at    timestamptz NOT NULL,
  updated_at    timestamptz NOT NULL
);
