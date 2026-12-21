-- BAND-12 V1 baseline for schema "engagement". Source: docs/architecture/db/engagement.sql (BAND-6 design).
-- Rules: no cross-schema foreign keys, text + CHECK instead of enums, every in-schema FK is indexed.

CREATE TABLE engagement.goal_setting (
  user_id uuid NOT NULL,
  target_minutes int NOT NULL,
  target_reviews int NOT NULL,
  reminder_enabled boolean NOT NULL,
  reminder_time time,
  reminder_channel text NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_goal_setting PRIMARY KEY (user_id),
  CONSTRAINT ck_goal_setting_reminder_channel CHECK (reminder_channel IN ('EMAIL', 'PUSH')),
  CONSTRAINT ck_goal_setting_target_minutes CHECK (target_minutes >= 0),
  CONSTRAINT ck_goal_setting_target_reviews CHECK (target_reviews >= 0)
);

CREATE TABLE engagement.daily_activity (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  activity_date date NOT NULL,
  minutes int NOT NULL,
  reviews_done int NOT NULL,
  exercises_done int NOT NULL,
  goal_met boolean NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_daily_activity PRIMARY KEY (id),
  CONSTRAINT uq_daily_activity_day UNIQUE (user_id, activity_date),
  CONSTRAINT ck_daily_activity_minutes CHECK (minutes >= 0),
  CONSTRAINT ck_daily_activity_reviews_done CHECK (reviews_done >= 0),
  CONSTRAINT ck_daily_activity_exercises_done CHECK (exercises_done >= 0)
);

CREATE TABLE engagement.streak (
  user_id uuid NOT NULL,
  current_length int NOT NULL,
  longest_length int NOT NULL,
  last_active_date date,
  freeze_count int NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_streak PRIMARY KEY (user_id),
  CONSTRAINT ck_streak_current_length CHECK (current_length >= 0),
  CONSTRAINT ck_streak_longest_length CHECK (longest_length >= 0),
  CONSTRAINT ck_streak_freeze_count CHECK (freeze_count >= 0)
);

CREATE TABLE engagement.reminder (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  kind text NOT NULL,
  channel text NOT NULL,
  message_key text NOT NULL,
  status text NOT NULL,
  scheduled_for timestamptz NOT NULL,
  sent_at timestamptz,
  provider_message_id text,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_reminder PRIMARY KEY (id),
  CONSTRAINT ck_reminder_kind CHECK (kind IN ('REVIEW_DUE', 'STREAK_RISK', 'GOAL_UNMET')),
  CONSTRAINT ck_reminder_channel CHECK (channel IN ('EMAIL', 'PUSH')),
  CONSTRAINT ck_reminder_status CHECK (status IN ('SCHEDULED', 'SENT', 'SKIPPED', 'FAILED'))
);

CREATE TABLE engagement.push_device (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  platform text NOT NULL,
  token text NOT NULL,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_push_device PRIMARY KEY (id),
  CONSTRAINT uq_push_device_token UNIQUE (token),
  CONSTRAINT ck_push_device_platform CHECK (platform IN ('ANDROID', 'WEB'))
);
