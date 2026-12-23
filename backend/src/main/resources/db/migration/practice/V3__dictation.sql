-- BAND-22: the last try of each dictated sentence. It never counts towards an exam score.

CREATE TABLE practice.dictation_sentence (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  test_id uuid NOT NULL,
  clip_id uuid NOT NULL,
  sentence_index int NOT NULL,
  response text NOT NULL,
  correct_words int NOT NULL,
  total_words int NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_dictation_sentence PRIMARY KEY (id),
  CONSTRAINT uq_dictation_sentence_user_clip_index UNIQUE (user_id, clip_id, sentence_index),
  CONSTRAINT ck_dictation_sentence_index CHECK (sentence_index >= 0),
  CONSTRAINT ck_dictation_sentence_words CHECK (correct_words BETWEEN 0 AND total_words)
);
