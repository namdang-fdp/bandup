-- BAND-117: what a learner marked in one part of a test. It leaves together with that part.

CREATE TABLE practice.section_marks (
  id uuid NOT NULL,
  attempt_section_id uuid NOT NULL,
  -- Goes up with every save, so an older copy never replaces a newer one.
  revision int NOT NULL,
  -- Highlights with notes, the scratch pad, options that were ruled out and words to learn.
  content jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_section_marks PRIMARY KEY (id),
  CONSTRAINT uq_section_marks_attempt_section_id UNIQUE (attempt_section_id),
  CONSTRAINT fk_section_marks_attempt_section_id
    FOREIGN KEY (attempt_section_id) REFERENCES practice.attempt_section (id) ON DELETE CASCADE,
  CONSTRAINT ck_section_marks_revision CHECK (revision > 0)
);
