-- BAND-105: what a word list from a book also says about a word. source_ref has been in vocab_item
-- since V1 and was never filled. A server that is still on the old version leaves the lists out.
ALTER TABLE vocabulary.vocab_item
  ADD COLUMN word_family jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN synonyms jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN antonyms jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN level text,
  ADD COLUMN topic text,
  ADD COLUMN source_sentence text,
  ADD CONSTRAINT ck_vocab_item_level CHECK (level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2'));

ALTER TABLE vocabulary.deck_submission_card
  ADD COLUMN word_family jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN synonyms jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN antonyms jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN level text,
  ADD COLUMN topic text,
  ADD COLUMN source_sentence text,
  ADD COLUMN source_ref text,
  ADD CONSTRAINT ck_deck_submission_card_level
    CHECK (level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2'));
