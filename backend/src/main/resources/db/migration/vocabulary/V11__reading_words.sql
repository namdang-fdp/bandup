-- BAND-131: a deck may belong to one part of a test. The ids are those of the content module, so
-- there is no foreign key. Both columns or neither.
ALTER TABLE vocabulary.deck
  ADD COLUMN test_id uuid,
  ADD COLUMN part_code text,
  -- A person chose the part, or chose that there is none. The job that reads source keeps off.
  ADD COLUMN reading_chosen boolean NOT NULL DEFAULT false,
  -- "Words I saved": made with the first word, and free of the limit on decks.
  ADD COLUMN saved_words boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT ck_deck_reading CHECK ((test_id IS NULL) = (part_code IS NULL));

CREATE INDEX ix_deck_test_id_part_code ON vocabulary.deck (test_id, part_code);
CREATE UNIQUE INDEX uq_deck_saved_words ON vocabulary.deck (owner_id) WHERE saved_words;

ALTER TABLE vocabulary.deck_submission
  ADD COLUMN test_id uuid,
  ADD COLUMN part_code text,
  ADD CONSTRAINT ck_deck_submission_reading CHECK ((test_id IS NULL) = (part_code IS NULL));

CREATE INDEX ix_deck_submission_test_id_part_code
  ON vocabulary.deck_submission (test_id, part_code);

-- A word saved while reading, once the attempt is handed in. The attempt belongs to practice.
CREATE TABLE vocabulary.saved_word (
  id uuid NOT NULL,
  owner_id uuid NOT NULL,
  attempt_id uuid NOT NULL,
  test_id uuid NOT NULL,
  part_code text NOT NULL,
  term text NOT NULL,
  sentence text NOT NULL,
  start integer NOT NULL,
  status text NOT NULL,
  -- The card made for it, or the one the learner had before.
  vocab_item_id uuid,
  -- When it was given to AI. Counts against the limits of a day.
  asked_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_saved_word PRIMARY KEY (id),
  CONSTRAINT uq_saved_word_place UNIQUE (attempt_id, part_code, start),
  CONSTRAINT fk_saved_word_vocab_item_id
    FOREIGN KEY (vocab_item_id) REFERENCES vocabulary.vocab_item (id) ON DELETE SET NULL,
  CONSTRAINT ck_saved_word_status
    CHECK (status IN ('WAITING', 'READY', 'NEEDS_MEANING', 'KNOWN_BEFORE'))
);

CREATE INDEX ix_saved_word_vocab_item_id ON vocabulary.saved_word (vocab_item_id);
CREATE INDEX ix_saved_word_owner_id_asked_at ON vocabulary.saved_word (owner_id, asked_at);
CREATE INDEX ix_saved_word_asked_at ON vocabulary.saved_word (asked_at);
