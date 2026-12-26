-- BAND-28: study rooms reach the bell, and focus on their clock keeps the streak alive.

ALTER TABLE engagement.notification
  ADD COLUMN room_id uuid,
  ADD COLUMN room_name text,
  ADD COLUMN person_name text,
  ADD COLUMN starts_at timestamptz,
  DROP CONSTRAINT ck_notification_type,
  DROP CONSTRAINT ck_notification_about;

ALTER TABLE engagement.notification
  ADD CONSTRAINT ck_notification_type CHECK (
    type IN (
      'TEST_PUBLISHED',
      'TEST_RETURNED',
      'TEST_ARCHIVED',
      'PLAN_ENDING',
      'ROOM_INVITATION',
      'STUDY_REMINDER'
    )
  ),
  ADD CONSTRAINT ck_notification_about CHECK (
    CASE type
      WHEN 'PLAN_ENDING' THEN num_nonnulls(plan_name, ends_at) = 2
        AND num_nonnulls(test_id, title, note, room_id, room_name, person_name, starts_at) = 0
      WHEN 'ROOM_INVITATION' THEN num_nonnulls(room_id, room_name, person_name, ends_at) = 4
        AND num_nonnulls(test_id, title, note, plan_name, starts_at) = 0
      WHEN 'STUDY_REMINDER' THEN num_nonnulls(room_id, room_name, title, starts_at) = 4
        AND num_nonnulls(test_id, note, plan_name, ends_at, person_name) = 0
      ELSE num_nonnulls(test_id, title) = 2
        AND num_nonnulls(plan_name, ends_at, room_id, room_name, person_name, starts_at) = 0
    END
  );

-- Focus has no answers.
ALTER TABLE engagement.activity
  DROP CONSTRAINT ck_activity_source,
  DROP CONSTRAINT ck_activity_answers;

ALTER TABLE engagement.activity
  ADD CONSTRAINT ck_activity_source CHECK (source IN ('WORDS', 'SENTENCE', 'ATTEMPT', 'FOCUS')),
  ADD CONSTRAINT ck_activity_answers CHECK (answers > 0 OR (source = 'FOCUS' AND answers = 0));
