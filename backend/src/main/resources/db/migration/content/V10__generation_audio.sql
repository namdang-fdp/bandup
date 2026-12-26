-- The recording of a listening part that AI writes: every piece that is read aloud, and all of them
-- as one file. The keys are known before anything is stored, so no object is without a row. A row
-- outlives its generation: GenerationUpkeepJob deletes the stored object first, then the row.
CREATE TABLE content.generation_audio (
  id uuid NOT NULL,
  generation_id uuid,
  kind text NOT NULL,
  order_index int NOT NULL,
  speaker text,
  text text,
  pause_ms int NOT NULL,
  object_key text NOT NULL,
  size_bytes bigint,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_generation_audio PRIMARY KEY (id),
  CONSTRAINT fk_generation_audio_generation_id
    FOREIGN KEY (generation_id) REFERENCES content.generation_job (id) ON DELETE SET NULL,
  CONSTRAINT uq_generation_audio_order UNIQUE (generation_id, kind, order_index),
  CONSTRAINT uq_generation_audio_object_key UNIQUE (object_key),
  CONSTRAINT ck_generation_audio_kind CHECK (kind IN ('PIECE', 'JOINED')),
  CONSTRAINT ck_generation_audio_piece CHECK (kind = 'JOINED' OR speaker IS NOT NULL AND text IS NOT NULL)
);
