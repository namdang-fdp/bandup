-- BAND-66: filling a gap is one more way to answer. A matching game is timed and counts for no
-- review, so a deck only keeps its owner's best time.
ALTER TABLE vocabulary.review_log
  DROP CONSTRAINT ck_review_log_activity,
  ADD CONSTRAINT ck_review_log_activity
    CHECK (activity IN ('FLASHCARD', 'CHOICE', 'TYPING', 'CLOZE'));

-- BAND-97: the picture of a deck. Copies share the file, so it goes with the last deck that has it.
ALTER TABLE vocabulary.deck
  ADD COLUMN match_best_ms int,
  ADD COLUMN cover_object_key text,
  ADD CONSTRAINT ck_deck_match_best_ms CHECK (match_best_ms > 0);

CREATE INDEX ix_deck_cover_object_key
  ON vocabulary.deck (cover_object_key) WHERE cover_object_key IS NOT NULL;
