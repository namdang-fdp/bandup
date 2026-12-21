-- BAND-12 V1 baseline for schema "vocabulary". Source: docs/architecture/db/vocabulary.sql (BAND-6 design).
-- Rules: no cross-schema foreign keys, text + CHECK instead of enums, every in-schema FK is indexed.

CREATE TABLE vocabulary.deck (
  id uuid NOT NULL,
  owner_id uuid NOT NULL,
  title text NOT NULL,
  description text,
  visibility text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_deck PRIMARY KEY (id),
  CONSTRAINT ck_deck_visibility CHECK (visibility IN ('PRIVATE', 'PUBLIC'))
);

CREATE TABLE vocabulary.vocab_item (
  id uuid NOT NULL,
  owner_id uuid NOT NULL,
  deck_id uuid,
  term text NOT NULL,
  part_of_speech text,
  meaning_vi text NOT NULL,
  ipa text,
  audio_key text,
  example_en text,
  example_vi text,
  collocations jsonb,
  topic_id uuid,
  source text NOT NULL,
  source_ref text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_vocab_item PRIMARY KEY (id),
  CONSTRAINT fk_vocab_item_deck_id FOREIGN KEY (deck_id) REFERENCES vocabulary.deck (id),
  CONSTRAINT ck_vocab_item_source CHECK (source IN ('MANUAL', 'FILE_IMPORT', 'PHRASE_SAVED', 'AI'))
);

CREATE INDEX ix_vocab_item_deck_id ON vocabulary.vocab_item (deck_id);

CREATE TABLE vocabulary.review_state (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  vocab_item_id uuid NOT NULL,
  direction text NOT NULL,
  state text NOT NULL,
  due_at timestamptz NOT NULL,
  stability numeric(10,4),
  difficulty numeric(6,4),
  reps int NOT NULL,
  lapses int NOT NULL,
  last_reviewed_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_review_state PRIMARY KEY (id),
  CONSTRAINT uq_review_state_card UNIQUE (user_id, vocab_item_id, direction),
  CONSTRAINT fk_review_state_vocab_item_id FOREIGN KEY (vocab_item_id) REFERENCES vocabulary.vocab_item (id),
  CONSTRAINT ck_review_state_direction CHECK (direction IN ('EN_VI', 'VI_EN')),
  CONSTRAINT ck_review_state_state CHECK (state IN ('NEW', 'LEARNING', 'REVIEW', 'RELEARNING')),
  CONSTRAINT ck_review_state_reps CHECK (reps >= 0),
  CONSTRAINT ck_review_state_lapses CHECK (lapses >= 0)
);

CREATE INDEX ix_review_state_vocab_item_id ON vocabulary.review_state (vocab_item_id);

CREATE TABLE vocabulary.review_log (
  id uuid NOT NULL,
  review_state_id uuid NOT NULL,
  rating text NOT NULL,
  typed_answer text,
  is_correct boolean,
  duration_ms int,
  reviewed_at timestamptz NOT NULL,
  CONSTRAINT pk_review_log PRIMARY KEY (id),
  CONSTRAINT fk_review_log_review_state_id FOREIGN KEY (review_state_id) REFERENCES vocabulary.review_state (id),
  CONSTRAINT ck_review_log_rating CHECK (rating IN ('AGAIN', 'HARD', 'GOOD', 'EASY'))
);

CREATE INDEX ix_review_log_review_state_id ON vocabulary.review_log (review_state_id);

CREATE TABLE vocabulary.vocab_import (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  deck_id uuid,
  object_key text NOT NULL,
  column_mapping jsonb,
  status text NOT NULL,
  imported_count int,
  error text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_vocab_import PRIMARY KEY (id),
  CONSTRAINT fk_vocab_import_deck_id FOREIGN KEY (deck_id) REFERENCES vocabulary.deck (id),
  CONSTRAINT ck_vocab_import_status CHECK (status IN ('UPLOADED', 'MAPPING', 'IMPORTING', 'COMPLETED', 'FAILED')),
  CONSTRAINT ck_vocab_import_imported_count CHECK (imported_count IS NULL OR imported_count >= 0)
);

CREATE INDEX ix_vocab_import_deck_id ON vocabulary.vocab_import (deck_id);

CREATE TABLE vocabulary.idea_exercise (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  topic_prompt_id uuid NOT NULL,
  target_level text NOT NULL,
  answer_text text NOT NULL,
  answer_audio_key text,
  status text NOT NULL,
  feedback jsonb,
  background_job_id uuid,
  created_at timestamptz NOT NULL,
  completed_at timestamptz,
  CONSTRAINT pk_idea_exercise PRIMARY KEY (id),
  CONSTRAINT ck_idea_exercise_status CHECK (status IN ('SUBMITTED', 'FEEDBACK_READY', 'FAILED'))
);

CREATE TABLE vocabulary.missing_term (
  id uuid NOT NULL,
  idea_exercise_id uuid NOT NULL,
  term_vi text NOT NULL,
  suggested_en text NOT NULL,
  vocab_item_id uuid,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_missing_term PRIMARY KEY (id),
  CONSTRAINT fk_missing_term_idea_exercise_id FOREIGN KEY (idea_exercise_id) REFERENCES vocabulary.idea_exercise (id),
  CONSTRAINT fk_missing_term_vocab_item_id FOREIGN KEY (vocab_item_id) REFERENCES vocabulary.vocab_item (id)
);

CREATE INDEX ix_missing_term_idea_exercise_id ON vocabulary.missing_term (idea_exercise_id);
CREATE INDEX ix_missing_term_vocab_item_id ON vocabulary.missing_term (vocab_item_id);
