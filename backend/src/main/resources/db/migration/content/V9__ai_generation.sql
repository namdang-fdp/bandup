-- One row is one part of a test that AI writes. A second try keeps the row and what is already done.
ALTER TABLE content.generation_job
  DROP CONSTRAINT fk_generation_job_test_id,
  DROP CONSTRAINT ck_generation_job_status,
  DROP COLUMN model,
  DROP COLUMN prompt_version,
  DROP COLUMN background_job_id,
  ADD COLUMN limited boolean NOT NULL,
  ADD COLUMN attempt int NOT NULL,
  ADD COLUMN step text,
  ADD COLUMN steps_done int NOT NULL DEFAULT 0,
  ADD COLUMN steps_total int NOT NULL DEFAULT 0,
  ADD COLUMN part jsonb,
  ADD COLUMN marks jsonb,
  ADD CONSTRAINT fk_generation_job_test_id
    FOREIGN KEY (test_id) REFERENCES content.test (id) ON DELETE SET NULL,
  ADD CONSTRAINT ck_generation_job_status CHECK (status IN ('RUNNING', 'COMPLETED', 'FAILED')),
  ADD CONSTRAINT ck_generation_job_step CHECK (step IN ('WRITING', 'SOLVING', 'SPEAKING', 'JOINING')),
  ADD CONSTRAINT ck_generation_job_steps CHECK (steps_done >= 0 AND steps_total >= steps_done);

CREATE INDEX ix_generation_job_requested_by ON content.generation_job (requested_by);

-- Counts what a reviewer started today. It outlives the job, so deleting one gives nothing back.
CREATE TABLE content.generation_try (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_generation_try PRIMARY KEY (id)
);

CREATE INDEX ix_generation_try_user_id ON content.generation_try (user_id, created_at);
