-- BAND-29: what became of a learner's articles, and who wrote below them. Whoever changes
-- ck_notification_type later keeps the types that are already in it.

ALTER TABLE engagement.notification
  DROP CONSTRAINT ck_notification_type,
  DROP CONSTRAINT ck_notification_about,
  ADD COLUMN post_id uuid,
  ADD COLUMN post_slug text,
  -- Comments nobody has read about yet share one row.
  ADD COLUMN amount int NOT NULL DEFAULT 1,
  ADD CONSTRAINT ck_notification_type CHECK (type IN (
    'TEST_PUBLISHED', 'TEST_RETURNED', 'TEST_ARCHIVED', 'PLAN_ENDING',
    'ROOM_INVITATION', 'STUDY_REMINDER',
    'POST_PUBLISHED', 'POST_RETURNED', 'POST_REMOVED', 'POST_COMMENTED', 'COMMENT_ANSWERED'
  )),
  ADD CONSTRAINT ck_notification_about CHECK (
    CASE
      WHEN type = 'PLAN_ENDING'
        THEN num_nonnulls(plan_name, ends_at) = 2
          AND num_nonnulls(test_id, post_id, title, note, room_id, room_name, person_name, starts_at) = 0
      WHEN type = 'ROOM_INVITATION'
        THEN num_nonnulls(room_id, room_name, person_name, ends_at) = 4
          AND num_nonnulls(test_id, post_id, title, note, plan_name, starts_at) = 0
      WHEN type = 'STUDY_REMINDER'
        THEN num_nonnulls(room_id, room_name, title, starts_at) = 4
          AND num_nonnulls(test_id, post_id, note, plan_name, ends_at, person_name) = 0
      WHEN type IN ('TEST_PUBLISHED', 'TEST_RETURNED', 'TEST_ARCHIVED')
        THEN num_nonnulls(test_id, title) = 2
          AND num_nonnulls(post_id, plan_name, ends_at, room_id, room_name, person_name, starts_at) = 0
      WHEN type = 'COMMENT_ANSWERED'
        THEN num_nonnulls(test_id, post_id) = 1 AND title IS NOT NULL
          AND num_nonnulls(note, plan_name, ends_at, room_id, room_name, person_name, starts_at) = 0
      ELSE num_nonnulls(post_id, title) = 2
        AND num_nonnulls(test_id, plan_name, ends_at, room_id, room_name, person_name, starts_at) = 0
    END
  ),
  ADD CONSTRAINT ck_notification_post_slug CHECK (post_slug IS NULL OR post_id IS NOT NULL),
  ADD CONSTRAINT ck_notification_amount
    CHECK (amount = 1 OR amount > 1 AND type IN ('POST_COMMENTED', 'COMMENT_ANSWERED'));

CREATE UNIQUE INDEX uq_notification_unread_comments
  ON engagement.notification (user_id, type, post_id, test_id) NULLS NOT DISTINCT
  WHERE read_at IS NULL AND type IN ('POST_COMMENTED', 'COMMENT_ANSWERED');

-- Which comments a learner was told about, so an event that arrives twice counts once.
CREATE TABLE engagement.notification_comment (
  user_id uuid NOT NULL,
  comment_id uuid NOT NULL,
  occurred_at timestamptz NOT NULL,
  CONSTRAINT pk_notification_comment PRIMARY KEY (user_id, comment_id)
);
