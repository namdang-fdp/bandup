-- BAND-28: planned study times with reminders and shared scores, and reports for administrators.

CREATE TABLE room.study_plan (
  id uuid NOT NULL,
  room_id uuid NOT NULL,
  created_by uuid NOT NULL,
  title text NOT NULL,
  repeats text NOT NULL,
  first_at timestamptz NOT NULL,
  zone text NOT NULL,
  minutes int NOT NULL,
  test_id uuid,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  remind_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_study_plan PRIMARY KEY (id),
  CONSTRAINT fk_study_plan_room_id FOREIGN KEY (room_id) REFERENCES room.room (id),
  CONSTRAINT ck_study_plan_repeats CHECK (repeats IN ('NONE', 'DAILY', 'WEEKLY')),
  CONSTRAINT ck_study_plan_minutes CHECK (minutes BETWEEN 10 AND 480),
  CONSTRAINT ck_study_plan_order CHECK (ends_at > starts_at)
);

CREATE INDEX ix_study_plan_room_id ON room.study_plan (room_id);
CREATE INDEX ix_study_plan_ends_at ON room.study_plan (ends_at);
CREATE INDEX ix_study_plan_remind_at ON room.study_plan (remind_at) WHERE remind_at IS NOT NULL;

CREATE TABLE room.plan_reminder (
  plan_id uuid NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_plan_reminder PRIMARY KEY (plan_id, user_id),
  CONSTRAINT fk_plan_reminder_plan_id FOREIGN KEY (plan_id)
    REFERENCES room.study_plan (id) ON DELETE CASCADE
);

-- Each time a plan comes round it has a board of its own.
CREATE TABLE room.plan_score (
  plan_id uuid NOT NULL,
  starts_at timestamptz NOT NULL,
  user_id uuid NOT NULL,
  attempt_id uuid NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_plan_score PRIMARY KEY (plan_id, starts_at, user_id),
  CONSTRAINT fk_plan_score_plan_id FOREIGN KEY (plan_id)
    REFERENCES room.study_plan (id) ON DELETE CASCADE
);

-- message_id has no foreign key: a report outlives the message it is about.
CREATE TABLE room.room_report (
  id uuid NOT NULL,
  kind text NOT NULL,
  room_id uuid NOT NULL,
  user_id uuid,
  message_id uuid,
  message_text text,
  reporter_id uuid,
  reason text NOT NULL,
  note text,
  status text NOT NULL,
  handled_by uuid,
  handled_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_room_report PRIMARY KEY (id),
  CONSTRAINT fk_room_report_room_id FOREIGN KEY (room_id) REFERENCES room.room (id),
  CONSTRAINT ck_room_report_kind CHECK (kind IN ('ROOM', 'USER', 'MESSAGE')),
  CONSTRAINT ck_room_report_target CHECK (
    (kind = 'ROOM') = (user_id IS NULL) AND (kind = 'MESSAGE') = (message_id IS NOT NULL)),
  CONSTRAINT ck_room_report_reason CHECK (
    reason IN ('HARASSMENT', 'SEXUAL', 'HATE_OR_VIOLENCE', 'SPAM', 'OTHER')),
  CONSTRAINT ck_room_report_status CHECK (status IN ('OPEN', 'RESOLVED', 'DISMISSED')),
  CONSTRAINT ck_room_report_handled CHECK ((status = 'OPEN') = (handled_at IS NULL))
);

CREATE INDEX ix_room_report_room_id ON room.room_report (room_id);
CREATE INDEX ix_room_report_status ON room.room_report (status, id);
CREATE UNIQUE INDEX uq_room_report_open
  ON room.room_report (reporter_id, kind, room_id, user_id, message_id) NULLS NOT DISTINCT
  WHERE status = 'OPEN';
