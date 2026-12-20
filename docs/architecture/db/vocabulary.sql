-- Module vocabulary — schema "vocabulary".
CREATE TABLE vocabulary.deck (
  id           uuid PRIMARY KEY,
  owner_id     uuid NOT NULL,
  title        text NOT NULL,
  description  text,
  visibility   text NOT NULL,                 -- PRIVATE | PUBLIC
  created_at   timestamptz NOT NULL,
  updated_at   timestamptz NOT NULL
);

CREATE TABLE vocabulary.vocab_item (
  id              uuid PRIMARY KEY,
  owner_id        uuid NOT NULL,
  deck_id         uuid REFERENCES vocabulary.deck(id),
  term            text NOT NULL,
  part_of_speech  text,
  meaning_vi      text NOT NULL,
  ipa             text,
  audio_key       text,
  example_en      text,
  example_vi      text,
  collocations    jsonb,
  topic_id        uuid,                       -- content.topic, chỉ lưu ID
  source          text NOT NULL,              -- MANUAL | FILE_IMPORT | PHRASE_SAVED | AI
  source_ref      text,
  created_at      timestamptz NOT NULL,
  updated_at      timestamptz NOT NULL
);

CREATE TABLE vocabulary.review_state (
  id                uuid PRIMARY KEY,
  user_id           uuid NOT NULL,
  vocab_item_id     uuid NOT NULL REFERENCES vocabulary.vocab_item(id),
  direction         text NOT NULL,            -- EN_VI | VI_EN
  state             text NOT NULL,            -- NEW | LEARNING | REVIEW | RELEARNING
  due_at            timestamptz NOT NULL,
  stability         numeric(10,4),
  difficulty        numeric(6,4),
  reps              int NOT NULL,
  lapses            int NOT NULL,
  last_reviewed_at  timestamptz,
  created_at        timestamptz NOT NULL,
  updated_at        timestamptz NOT NULL
);

CREATE TABLE vocabulary.review_log (
  id               uuid PRIMARY KEY,
  review_state_id  uuid NOT NULL REFERENCES vocabulary.review_state(id),
  rating           text NOT NULL,             -- AGAIN | HARD | GOOD | EASY
  typed_answer     text,
  is_correct       boolean,
  duration_ms      int,
  reviewed_at      timestamptz NOT NULL
);

CREATE TABLE vocabulary.vocab_import (
  id              uuid PRIMARY KEY,
  user_id         uuid NOT NULL,
  deck_id         uuid REFERENCES vocabulary.deck(id),
  object_key      text NOT NULL,
  column_mapping  jsonb,
  status          text NOT NULL,              -- UPLOADED | MAPPING | IMPORTING | COMPLETED | FAILED
  imported_count  int,
  error           text,
  created_at      timestamptz NOT NULL,
  updated_at      timestamptz NOT NULL
);

CREATE TABLE vocabulary.idea_exercise (
  id                 uuid PRIMARY KEY,
  user_id            uuid NOT NULL,
  topic_prompt_id    uuid NOT NULL,           -- content.topic_prompt, chỉ lưu ID
  target_level       text NOT NULL,
  answer_text        text NOT NULL,           -- được trộn tiếng Việt
  answer_audio_key   text,
  status             text NOT NULL,           -- SUBMITTED | FEEDBACK_READY | FAILED
  feedback           jsonb,                   -- phần đúng, sửa lỗi, câu mẫu, bản nâng cấp, dịch, giải thích
  background_job_id  uuid,
  created_at         timestamptz NOT NULL,
  completed_at       timestamptz
);

CREATE TABLE vocabulary.missing_term (
  id                uuid PRIMARY KEY,
  idea_exercise_id  uuid NOT NULL REFERENCES vocabulary.idea_exercise(id),
  term_vi           text NOT NULL,
  suggested_en      text NOT NULL,
  vocab_item_id     uuid REFERENCES vocabulary.vocab_item(id),
  created_at        timestamptz NOT NULL
);
