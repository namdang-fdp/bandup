-- BAND-101: one notification for a decision about many items of a package. The types of V7 stay.

ALTER TABLE engagement.notification
  ADD COLUMN package_id uuid,
  ADD COLUMN item_count int,
  DROP CONSTRAINT ck_notification_type,
  DROP CONSTRAINT ck_notification_about;

ALTER TABLE engagement.notification
  ADD CONSTRAINT ck_notification_type CHECK (
    type IN (
      'TEST_PUBLISHED',
      'TEST_RETURNED',
      'TEST_ARCHIVED',
      'PACKAGE_PUBLISHED',
      'PACKAGE_RETURNED',
      'PACKAGE_RETRACTED',
      'PLAN_ENDING',
      'ROOM_INVITATION',
      'STUDY_REMINDER',
      'POST_PUBLISHED',
      'POST_RETURNED',
      'POST_REMOVED',
      'POST_COMMENTED',
      'COMMENT_ANSWERED'
    )
  ),
  ADD CONSTRAINT ck_notification_about CHECK (
    CASE
      WHEN type = 'PLAN_ENDING' THEN num_nonnulls(plan_name, ends_at) = 2
        AND num_nonnulls(test_id, post_id, title, note, package_id, item_count, room_id, room_name, person_name, starts_at) = 0
      WHEN type = 'ROOM_INVITATION' THEN num_nonnulls(room_id, room_name, person_name, ends_at) = 4
        AND num_nonnulls(test_id, post_id, title, note, package_id, item_count, plan_name, starts_at) = 0
      WHEN type = 'STUDY_REMINDER' THEN num_nonnulls(room_id, room_name, title, starts_at) = 4
        AND num_nonnulls(test_id, post_id, note, package_id, item_count, plan_name, ends_at, person_name) = 0
      WHEN type LIKE 'PACKAGE_%' THEN num_nonnulls(package_id, title, item_count) = 3
        AND num_nonnulls(test_id, post_id, plan_name, ends_at, room_id, room_name, person_name, starts_at) = 0
      WHEN type LIKE 'TEST_%' THEN num_nonnulls(test_id, title) = 2
        AND num_nonnulls(post_id, package_id, item_count, plan_name, ends_at, room_id, room_name, person_name, starts_at) = 0
      WHEN type = 'COMMENT_ANSWERED' THEN num_nonnulls(test_id, post_id) = 1 AND title IS NOT NULL
        AND num_nonnulls(note, package_id, item_count, plan_name, ends_at, room_id, room_name, person_name, starts_at) = 0
      ELSE num_nonnulls(post_id, title) = 2
        AND num_nonnulls(test_id, package_id, item_count, plan_name, ends_at, room_id, room_name, person_name, starts_at) = 0
    END
  );
