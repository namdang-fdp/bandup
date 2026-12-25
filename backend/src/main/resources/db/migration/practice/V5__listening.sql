-- BAND-85: clips to write down or repeat sentence by sentence. The text comes from content, the
-- times, translations and sounds from ai-service. No recording is ever stored.

CREATE TABLE practice.clip (
  -- The id that content uses: a section, a question group or a lesson.
  id uuid NOT NULL,
  -- The test or the lesson.
  source_id uuid NOT NULL,
  source_version timestamptz NOT NULL,
  source text NOT NULL,
  title text,
  test_title text,
  part_code text,
  topic text,
  level text,
  source_name text,
  source_url text,
  media_kind text NOT NULL,
  burned_in_captions boolean NOT NULL,
  transcript_hash text NOT NULL,
  duration_ms int,
  -- NONE: the sentences have no times, so learners get the player for the whole file.
  timing text NOT NULL,
  -- The request id for ai-service. A changed transcript gets a new one.
  preparation_id uuid NOT NULL,
  open boolean NOT NULL,
  published_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_clip PRIMARY KEY (id),
  CONSTRAINT ck_clip_source CHECK (source IN ('VSTEP', 'IELTS', 'LESSON')),
  CONSTRAINT ck_clip_media_kind CHECK (media_kind IN ('AUDIO', 'VIDEO')),
  CONSTRAINT ck_clip_timing CHECK (timing IN ('WAITING', 'READY', 'NONE')),
  CONSTRAINT ck_clip_duration_ms CHECK (duration_ms > 0)
);

CREATE INDEX ix_clip_source_id ON practice.clip (source_id);

CREATE TABLE practice.clip_sentence (
  id uuid NOT NULL,
  clip_id uuid NOT NULL,
  sentence_index int NOT NULL,
  text text NOT NULL,
  word_count int NOT NULL,
  start_ms int,
  end_ms int,
  translation text,
  -- One entry per word, null for a word the dictionary does not have.
  ipa jsonb,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_clip_sentence PRIMARY KEY (id),
  CONSTRAINT fk_clip_sentence_clip_id FOREIGN KEY (clip_id) REFERENCES practice.clip (id),
  CONSTRAINT uq_clip_sentence_clip_index UNIQUE (clip_id, sentence_index),
  CONSTRAINT ck_clip_sentence_index CHECK (sentence_index >= 0),
  CONSTRAINT ck_clip_sentence_word_count CHECK (word_count > 0),
  CONSTRAINT ck_clip_sentence_times CHECK (
    num_nonnulls(start_ms, end_ms) = 0
    OR (num_nonnulls(start_ms, end_ms) = 2 AND start_ms >= 0 AND end_ms > start_ms)
  )
);

CREATE TABLE practice.sentence_practice (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  clip_id uuid NOT NULL,
  sentence_index int NOT NULL,
  kind text NOT NULL,
  last_score int NOT NULL,
  best_score int NOT NULL,
  tries int NOT NULL,
  -- What the learner typed, or the scores of every word and sound. Never audio.
  last_result jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_sentence_practice PRIMARY KEY (id),
  CONSTRAINT fk_sentence_practice_clip_id FOREIGN KEY (clip_id) REFERENCES practice.clip (id),
  CONSTRAINT uq_sentence_practice_user_sentence UNIQUE (user_id, clip_id, kind, sentence_index),
  CONSTRAINT ck_sentence_practice_index CHECK (sentence_index >= 0),
  CONSTRAINT ck_sentence_practice_kind CHECK (kind IN ('DICTATION', 'SHADOWING')),
  CONSTRAINT ck_sentence_practice_scores CHECK (
    last_score BETWEEN 0 AND 100
    AND best_score BETWEEN last_score AND 100
  ),
  CONSTRAINT ck_sentence_practice_tries CHECK (tries > 0)
);

CREATE INDEX ix_sentence_practice_clip_id ON practice.sentence_practice (clip_id);

-- Every try, only ever added: raw learning data for ADR-008. sentence_practice is the summary that
-- the screens read. A changed transcript removes the summary but not these rows.
CREATE TABLE practice.sentence_try (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  clip_id uuid NOT NULL,
  sentence_index int NOT NULL,
  -- What was heard at the time. The sentence at this place may be another one later.
  text text NOT NULL,
  kind text NOT NULL,
  score int NOT NULL,
  -- As in sentence_practice.last_result. Never audio.
  result jsonb NOT NULL,
  result_version int NOT NULL,
  received_at timestamptz NOT NULL,
  CONSTRAINT pk_sentence_try PRIMARY KEY (id),
  CONSTRAINT fk_sentence_try_clip_id FOREIGN KEY (clip_id) REFERENCES practice.clip (id),
  CONSTRAINT ck_sentence_try_index CHECK (sentence_index >= 0),
  CONSTRAINT ck_sentence_try_kind CHECK (kind IN ('DICTATION', 'SHADOWING')),
  CONSTRAINT ck_sentence_try_score CHECK (score BETWEEN 0 AND 100)
);

CREATE INDEX ix_sentence_try_clip_id ON practice.sentence_try (clip_id);

-- BAND-22 kept the last try of each sentence here. sentence_practice does that now.
DROP TABLE practice.dictation_sentence;
