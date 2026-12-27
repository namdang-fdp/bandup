-- BAND-102: lessons can arrive in a package and wait for a review.

ALTER TABLE content.lesson
  -- Which item of a package it came from. No foreign key: intake is another module.
  ADD COLUMN intake_item_id uuid,
  -- Set while it waits for a review, and new after every edit, so nobody publishes what they did not
  -- read.
  ADD COLUMN review_revision uuid,
  ADD COLUMN edit_version int NOT NULL DEFAULT 0,
  ADD CONSTRAINT uq_lesson_intake_item_id UNIQUE (intake_item_id),
  ADD CONSTRAINT ck_lesson_review_revision CHECK (review_revision IS NULL OR status = 'DRAFT');
