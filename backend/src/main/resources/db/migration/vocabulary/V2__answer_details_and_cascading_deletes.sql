-- BAND-25: a learner lists their own decks, every answer keeps how it was given, and deleting a deck
-- or a word takes its review history along.

CREATE INDEX ix_deck_owner_id ON vocabulary.deck (owner_id);

ALTER TABLE vocabulary.vocab_item
  DROP CONSTRAINT fk_vocab_item_deck_id,
  ADD CONSTRAINT fk_vocab_item_deck_id
    FOREIGN KEY (deck_id) REFERENCES vocabulary.deck (id) ON DELETE CASCADE;

ALTER TABLE vocabulary.review_state
  DROP CONSTRAINT fk_review_state_vocab_item_id,
  ADD CONSTRAINT fk_review_state_vocab_item_id
    FOREIGN KEY (vocab_item_id) REFERENCES vocabulary.vocab_item (id) ON DELETE CASCADE;

ALTER TABLE vocabulary.review_log
  DROP CONSTRAINT fk_review_log_review_state_id,
  ADD CONSTRAINT fk_review_log_review_state_id
    FOREIGN KEY (review_state_id) REFERENCES vocabulary.review_state (id) ON DELETE CASCADE,
  ADD COLUMN activity text NOT NULL,
  ADD COLUMN confused_item_id uuid,
  ADD CONSTRAINT ck_review_log_activity CHECK (activity IN ('FLASHCARD', 'CHOICE', 'TYPING')),
  ADD CONSTRAINT fk_review_log_confused_item_id
    FOREIGN KEY (confused_item_id) REFERENCES vocabulary.vocab_item (id) ON DELETE SET NULL;

CREATE INDEX ix_review_log_confused_item_id ON vocabulary.review_log (confused_item_id);
