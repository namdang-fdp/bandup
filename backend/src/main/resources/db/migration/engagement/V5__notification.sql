-- BAND-55: what happened to a learner's tests and plan, shown in the web app for 90 days.

-- The id is the one of what happened, so an event that arrives twice adds one row.
CREATE TABLE engagement.notification (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  type text NOT NULL,
  test_id uuid,
  title text,
  note text,
  plan_name text,
  ends_at timestamptz,
  occurred_at timestamptz NOT NULL,
  read_at timestamptz,
  CONSTRAINT pk_notification PRIMARY KEY (id),
  CONSTRAINT ck_notification_type
    CHECK (type IN ('TEST_PUBLISHED', 'TEST_RETURNED', 'TEST_ARCHIVED', 'PLAN_ENDING')),
  CONSTRAINT ck_notification_about CHECK (
    CASE WHEN type = 'PLAN_ENDING'
      THEN num_nonnulls(plan_name, ends_at) = 2 AND num_nonnulls(test_id, title, note) = 0
      ELSE num_nonnulls(test_id, title) = 2 AND num_nonnulls(plan_name, ends_at) = 0
    END
  )
);

CREATE INDEX ix_notification_user_id_occurred_at ON engagement.notification (user_id, occurred_at DESC);
