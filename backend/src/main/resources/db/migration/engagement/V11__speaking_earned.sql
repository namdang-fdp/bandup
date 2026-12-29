-- A free use of the speaking room that was earned by studying. All earlier types stay.

ALTER TABLE engagement.notification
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
      'DECK_PUBLISHED',
      'DECK_RETURNED',
      'DECK_ARCHIVED',
      'PLAN_ENDING',
      'ROOM_INVITATION',
      'STUDY_REMINDER',
      'POST_PUBLISHED',
      'POST_RETURNED',
      'POST_REMOVED',
      'POST_COMMENTED',
      'COMMENT_ANSWERED',
      'SPEAKING_EARNED'
    )
  ),
  ADD CONSTRAINT ck_notification_about CHECK (
    CASE
      WHEN type = 'SPEAKING_EARNED' THEN num_nonnulls(test_id, post_id, title, deck_id, note, package_id, item_count, plan_name, ends_at, room_id, room_name, person_name, starts_at) = 0
      WHEN type = 'PLAN_ENDING' THEN num_nonnulls(plan_name, ends_at) = 2
        AND num_nonnulls(test_id, post_id, title, deck_id, note, package_id, item_count, room_id, room_name, person_name, starts_at) = 0
      WHEN type = 'ROOM_INVITATION' THEN num_nonnulls(room_id, room_name, person_name, ends_at) = 4
        AND num_nonnulls(test_id, post_id, title, deck_id, note, package_id, item_count, plan_name, starts_at) = 0
      WHEN type = 'STUDY_REMINDER' THEN num_nonnulls(room_id, room_name, title, starts_at) = 4
        AND num_nonnulls(test_id, post_id, deck_id, note, package_id, item_count, plan_name, ends_at, person_name) = 0
      WHEN type LIKE 'PACKAGE_%' THEN num_nonnulls(package_id, title, item_count) = 3
        AND num_nonnulls(test_id, post_id, deck_id, plan_name, ends_at, room_id, room_name, person_name, starts_at) = 0
      WHEN type LIKE 'TEST_%' THEN num_nonnulls(test_id, title) = 2
        AND num_nonnulls(post_id, deck_id, package_id, item_count, plan_name, ends_at, room_id, room_name, person_name, starts_at) = 0
      WHEN type LIKE 'DECK_%' THEN num_nonnulls(deck_id, title) = 2
        AND num_nonnulls(test_id, post_id, package_id, item_count, plan_name, ends_at, room_id, room_name, person_name, starts_at) = 0
      WHEN type = 'COMMENT_ANSWERED' THEN num_nonnulls(test_id, post_id) = 1 AND title IS NOT NULL
        AND num_nonnulls(deck_id, note, package_id, item_count, plan_name, ends_at, room_id, room_name, person_name, starts_at) = 0
      ELSE num_nonnulls(post_id, title) = 2
        AND num_nonnulls(test_id, deck_id, package_id, item_count, plan_name, ends_at, room_id, room_name, person_name, starts_at) = 0
    END
  );
