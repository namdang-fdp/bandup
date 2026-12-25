-- BAND-85: short videos and recordings to practise sentence by sentence. They are not exam papers.

CREATE TABLE content.lesson (
  id uuid NOT NULL,
  title text NOT NULL,
  topic text NOT NULL,
  level text NOT NULL,
  source_name text NOT NULL,
  source_url text NOT NULL,
  media_kind text NOT NULL,
  media_object_key text NOT NULL,
  poster_object_key text,
  -- The picture shows the words, so the player has to cover them.
  burned_in_captions boolean NOT NULL,
  transcript text NOT NULL,
  transcript_status text NOT NULL,
  status text NOT NULL,
  created_by uuid NOT NULL,
  published_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_lesson PRIMARY KEY (id),
  CONSTRAINT ck_lesson_topic CHECK (topic IN ('IDIOM', 'DAILY_LIFE', 'FILM', 'SCIENCE', 'GRAMMAR')),
  CONSTRAINT ck_lesson_level CHECK (level IN ('A2', 'B1', 'B2', 'C1')),
  CONSTRAINT ck_lesson_media_kind CHECK (media_kind IN ('AUDIO', 'VIDEO')),
  CONSTRAINT ck_lesson_transcript_status CHECK (transcript_status IN ('IDLE', 'DRAFTING', 'FAILED')),
  CONSTRAINT ck_lesson_status CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
  CONSTRAINT ck_lesson_published CHECK (
    status <> 'PUBLISHED' OR (published_at IS NOT NULL AND transcript <> '' AND transcript_status <> 'DRAFTING')
  )
);
