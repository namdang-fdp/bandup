-- BAND-65: every word gets a real next date. The schedule can always be computed again from
-- review_log, so review_state only says which version of the rules it holds; 0 is none yet.

ALTER TABLE vocabulary.review_state
  ADD COLUMN schedule_version int NOT NULL DEFAULT 0;

CREATE INDEX ix_review_state_user_id_direction_due_at
  ON vocabulary.review_state (user_id, direction, due_at);

CREATE INDEX ix_vocab_item_owner_id ON vocabulary.vocab_item (owner_id);

-- What the rules said at each answer, to compare the prediction with what happened. Answers from
-- before this migration stay empty.
ALTER TABLE vocabulary.review_log
  ADD COLUMN schedule_version int,
  ADD COLUMN predicted_recall numeric(5,4),
  ADD COLUMN stability numeric(10,4),
  ADD COLUMN difficulty numeric(6,4),
  ADD COLUMN due_at timestamptz;
