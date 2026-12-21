-- Module engagement — schema "engagement".
CREATE TABLE engagement.goal_setting (
  user_id           uuid PRIMARY KEY,
  target_minutes    int NOT NULL,
  target_reviews    int NOT NULL,
  reminder_enabled  boolean NOT NULL,
  reminder_time     time,
  reminder_channel  text NOT NULL,            -- EMAIL | PUSH
  updated_at        timestamptz NOT NULL
);

CREATE TABLE engagement.daily_activity (
  id              uuid PRIMARY KEY,
  user_id         uuid NOT NULL,
  activity_date   date NOT NULL,
  minutes         int NOT NULL,
  reviews_done    int NOT NULL,
  exercises_done  int NOT NULL,
  goal_met        boolean NOT NULL,
  updated_at      timestamptz NOT NULL
);

CREATE TABLE engagement.streak (
  user_id           uuid PRIMARY KEY,
  current_length    int NOT NULL,
  longest_length    int NOT NULL,
  last_active_date  date,
  freeze_count      int NOT NULL,
  updated_at        timestamptz NOT NULL
);

CREATE TABLE engagement.reminder (
  id                   uuid PRIMARY KEY,
  user_id              uuid NOT NULL,
  kind                 text NOT NULL,         -- REVIEW_DUE | STREAK_RISK | GOAL_UNMET
  channel              text NOT NULL,         -- EMAIL | PUSH
  message_key          text NOT NULL,
  status               text NOT NULL,         -- SCHEDULED | SENT | SKIPPED | FAILED
  scheduled_for        timestamptz NOT NULL,
  sent_at              timestamptz,
  provider_message_id  text,
  created_at           timestamptz NOT NULL
);

CREATE TABLE engagement.push_device (
  id            uuid PRIMARY KEY,
  user_id       uuid NOT NULL,
  platform      text NOT NULL,                -- ANDROID | WEB
  token         text NOT NULL UNIQUE,
  last_seen_at  timestamptz,
  revoked_at    timestamptz,
  created_at    timestamptz NOT NULL
);
