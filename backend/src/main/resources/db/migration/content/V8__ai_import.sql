-- Rows with an exam code were read from files by AI. The others came as JSON and are done at once.
ALTER TABLE content.import_job
  ADD COLUMN exam_code text,
  ADD COLUMN title text,
  ADD COLUMN quota_held boolean NOT NULL DEFAULT false,
  ADD COLUMN step text,
  ADD COLUMN steps_done int NOT NULL DEFAULT 0,
  ADD COLUMN steps_total int NOT NULL DEFAULT 0,
  ADD COLUMN error_file text,
  ADD COLUMN marks jsonb,
  ADD CONSTRAINT ck_import_job_exam_code CHECK (exam_code IN ('IELTS', 'VSTEP')),
  ADD CONSTRAINT ck_import_job_step CHECK (step IN ('READING', 'TRANSCRIBING', 'OUTLINE', 'COPYING')),
  ADD CONSTRAINT ck_import_job_steps CHECK (steps_done >= 0 AND steps_total >= steps_done);

CREATE INDEX ix_import_job_requested_by ON content.import_job (requested_by);

-- A file outlives its import: ImportCleanupJob deletes the stored object first, then the row.
ALTER TABLE content.import_file
  DROP CONSTRAINT fk_import_file_import_job_id,
  ALTER COLUMN import_job_id DROP NOT NULL,
  ALTER COLUMN object_key DROP NOT NULL,
  ADD COLUMN updated_at timestamptz NOT NULL,
  ADD COLUMN name text NOT NULL,
  ADD COLUMN role text NOT NULL,
  ADD COLUMN from_page int,
  ADD COLUMN to_page int,
  ADD COLUMN pages jsonb,
  ADD CONSTRAINT fk_import_file_import_job_id
    FOREIGN KEY (import_job_id) REFERENCES content.import_job (id) ON DELETE SET NULL,
  ADD CONSTRAINT ck_import_file_role CHECK (role IN ('TEST', 'ANSWERS')),
  ADD CONSTRAINT ck_import_file_range CHECK (from_page >= 1 AND to_page >= from_page);

-- At most one row per person, for imports and generations together. It goes when the work ends.
CREATE TABLE content.running_ai_work (
  user_id uuid NOT NULL,
  job_id uuid NOT NULL,
  started_at timestamptz NOT NULL,
  CONSTRAINT pk_running_ai_work PRIMARY KEY (user_id)
);
