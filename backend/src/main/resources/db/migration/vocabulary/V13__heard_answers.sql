-- BAND-112: the word was read aloud and written down. It stays a TYPING answer, because the version
-- before this one does not know a new activity.
ALTER TABLE vocabulary.review_log
  ADD COLUMN heard boolean NOT NULL DEFAULT false;
