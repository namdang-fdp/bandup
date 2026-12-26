-- BAND-101: one notification for a decision about many items of a package.

ALTER TABLE engagement.notification
  ADD COLUMN package_id uuid,
  ADD COLUMN item_count int;

ALTER TABLE engagement.notification DROP CONSTRAINT ck_notification_type;

ALTER TABLE engagement.notification ADD CONSTRAINT ck_notification_type CHECK (
  type IN (
    'TEST_PUBLISHED', 'TEST_RETURNED', 'TEST_ARCHIVED',
    'PACKAGE_PUBLISHED', 'PACKAGE_RETURNED', 'PACKAGE_RETRACTED',
    'PLAN_ENDING'
  )
);

ALTER TABLE engagement.notification DROP CONSTRAINT ck_notification_about;

ALTER TABLE engagement.notification ADD CONSTRAINT ck_notification_about CHECK (
  CASE
    WHEN type = 'PLAN_ENDING'
      THEN num_nonnulls(plan_name, ends_at) = 2
        AND num_nonnulls(test_id, title, note, package_id, item_count) = 0
    WHEN type LIKE 'PACKAGE_%'
      THEN num_nonnulls(package_id, title, item_count) = 3
        AND num_nonnulls(test_id, plan_name, ends_at) = 0
    ELSE num_nonnulls(test_id, title) = 2
      AND num_nonnulls(plan_name, ends_at, package_id, item_count) = 0
  END
);
