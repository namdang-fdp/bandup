-- BAND-27: what counts as studying, the goal of each day and one reminder a day.

-- One source on one day of the learner. Only added to; daily_activity is summed up from it.
CREATE TABLE engagement.activity (
  source text NOT NULL,
  source_id uuid NOT NULL,
  activity_date date NOT NULL,
  user_id uuid NOT NULL,
  seconds int NOT NULL,
  answers int NOT NULL,
  received_at timestamptz NOT NULL,
  CONSTRAINT pk_activity PRIMARY KEY (source, source_id, activity_date),
  CONSTRAINT ck_activity_source CHECK (source IN ('WORDS', 'SENTENCE', 'ATTEMPT')),
  CONSTRAINT ck_activity_seconds CHECK (seconds >= 0),
  CONSTRAINT ck_activity_answers CHECK (answers > 0)
);

CREATE INDEX ix_activity_user_id_activity_date ON engagement.activity (user_id, activity_date);

-- The goal the learner had on that day; null without one.
ALTER TABLE engagement.daily_activity
  ADD COLUMN target_minutes int;

-- Worked out from daily_activity when it is read: a stored length goes wrong at midnight and when
-- answers arrive days later. Nothing ever wrote to this table.
DROP TABLE engagement.streak;

ALTER TABLE engagement.goal_setting
  DROP COLUMN target_reviews,
  DROP COLUMN reminder_channel,
  ALTER COLUMN reminder_time SET NOT NULL,
  ADD COLUMN reminder_since timestamptz,
  ADD COLUMN next_reminder_at timestamptz,
  ADD COLUMN unsubscribe_token text NOT NULL,
  DROP CONSTRAINT ck_goal_setting_target_minutes,
  ADD CONSTRAINT ck_goal_setting_target_minutes CHECK (target_minutes IN (10, 20, 40)),
  ADD CONSTRAINT ck_goal_setting_reminder
    CHECK (NOT reminder_enabled OR reminder_since IS NOT NULL AND next_reminder_at IS NOT NULL),
  ADD CONSTRAINT uq_goal_setting_unsubscribe_token UNIQUE (unsubscribe_token);

CREATE INDEX ix_goal_setting_next_reminder_at ON engagement.goal_setting (next_reminder_at)
  WHERE reminder_enabled;

-- What a reminder says is fixed when it is made, so sending it again sends the same mail.
ALTER TABLE engagement.reminder
  DROP COLUMN message_key,
  DROP COLUMN provider_message_id,
  DROP CONSTRAINT ck_reminder_kind,
  ADD CONSTRAINT ck_reminder_kind CHECK (kind IN ('STREAK_RISK', 'GOAL_UNMET', 'START', 'LAST')),
  ADD COLUMN reminder_date date NOT NULL,
  ADD COLUMN streak int NOT NULL,
  ADD COLUMN minutes int NOT NULL,
  ADD COLUMN target_minutes int NOT NULL,
  ADD CONSTRAINT uq_reminder_user_id_reminder_date UNIQUE (user_id, reminder_date);

CREATE INDEX ix_reminder_scheduled ON engagement.reminder (scheduled_for) WHERE status = 'SCHEDULED';
CREATE INDEX ix_reminder_sent_at ON engagement.reminder (sent_at);
