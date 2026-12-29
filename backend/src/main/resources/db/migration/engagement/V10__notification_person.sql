-- BAND-79: an invitation shows the name of whoever sent it. The id finds it again when that
-- account is deleted. Older invitations have none and leave with their 90 days.

ALTER TABLE engagement.notification
  ADD COLUMN person_id uuid,
  ADD CONSTRAINT ck_notification_person CHECK (person_id IS NULL OR type = 'ROOM_INVITATION');

CREATE INDEX ix_notification_person_id ON engagement.notification (person_id)
  WHERE person_id IS NOT NULL;
