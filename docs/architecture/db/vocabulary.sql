-- Module vocabulary — schema "vocabulary".
CREATE TABLE vocabulary.deck (
  id           uuid PRIMARY KEY,
  owner_id     uuid NOT NULL,
  title        text NOT NULL,
  description  text,
  kind         text,                          -- READING | COLLOCATION | PARAPHRASE | SPELLING
  topic        text,                          -- cùng mã với content.test.topic
  source       text,                          -- sách và phần, người học không thấy
  copied_from  uuid REFERENCES vocabulary.deck(id) ON DELETE SET NULL, -- lưu từ bộ nào trong kho
  visibility   text NOT NULL,                 -- PRIVATE | PUBLIC
  match_best_ms int,                          -- kỷ lục ghép cặp của chủ bộ thẻ
  cover_object_key text,                      -- bản chép dùng chung file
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

-- Câu hỏi tự soạn, chỉ migration ghi. Câu đã có không sửa chữ (BAND-82).
CREATE TABLE vocabulary.idea_question (
  id          uuid PRIMARY KEY,
  position    int NOT NULL UNIQUE,
  topic       text NOT NULL,                  -- ENVIRONMENT | EDUCATION | TECHNOLOGY | HEALTH | TRAVEL | FAMILY
  kind        text NOT NULL,                  -- SPEAKING_1 | SPEAKING_3 | WRITING
  prompt_en   text NOT NULL,
  prompt_vi   text NOT NULL,
  created_at  timestamptz NOT NULL
);

CREATE TABLE vocabulary.idea_exercise (
  id                 uuid PRIMARY KEY,
  user_id            uuid NOT NULL,           -- tối đa một dòng SUBMITTED mỗi người
  question_id        uuid NOT NULL REFERENCES vocabulary.idea_question(id),
  target_level       text NOT NULL,           -- B1 | B2 | C1
  language           text NOT NULL,           -- vi | en, ngôn ngữ giải thích lúc nộp
  answer_text        text NOT NULL,           -- được trộn tiếng Việt
  answer_audio_key   text,                    -- chưa dùng, để cho phần nói
  status             text NOT NULL,           -- SUBMITTED | FEEDBACK_READY | FAILED
  feedback           jsonb,                   -- khen, các mảnh của bài, câu mẫu, bản nâng bậc
  model              text,
  prompt_version     int,
  error              text,                    -- mã ngắn, không có nội dung
  background_job_id  uuid,                    -- chưa dùng, mã job tính từ id
  created_at         timestamptz NOT NULL,
  completed_at       timestamptz
);

CREATE TABLE vocabulary.missing_term (
  id                uuid PRIMARY KEY,
  idea_exercise_id  uuid NOT NULL REFERENCES vocabulary.idea_exercise(id) ON DELETE CASCADE,
  term_vi           text NOT NULL,
  suggested_en      text NOT NULL,
  vocab_item_id     uuid REFERENCES vocabulary.vocab_item(id) ON DELETE SET NULL,
  created_at        timestamptz NOT NULL
);
