-- BAND-102: questions can arrive in a package and wait for a person before learners see them.

-- Everything that is there already is what learners see today.
ALTER TABLE vocabulary.idea_question
  ADD COLUMN status text NOT NULL DEFAULT 'PUBLISHED',
  ADD COLUMN intake_item_id uuid,
  ADD CONSTRAINT uq_idea_question_intake_item_id UNIQUE (intake_item_id),
  ADD CONSTRAINT ck_idea_question_status
    CHECK (status IN ('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'));

ALTER TABLE vocabulary.idea_question
  ALTER COLUMN status DROP DEFAULT;
