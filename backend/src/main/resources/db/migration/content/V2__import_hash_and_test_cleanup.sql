-- BAND-21: each author imports the same content once, and a deleted draft takes its bookkeeping with it.

-- Every author's list and draft count filters on it.
CREATE INDEX ix_test_created_by ON content.test (created_by);

ALTER TABLE content.import_job
  ADD COLUMN content_hash text,
  ADD CONSTRAINT uq_import_job_requested_by_content_hash UNIQUE (requested_by, content_hash),
  DROP CONSTRAINT fk_import_job_test_id,
  ADD CONSTRAINT fk_import_job_test_id
    FOREIGN KEY (test_id) REFERENCES content.test (id) ON DELETE CASCADE;

ALTER TABLE content.test_review
  DROP CONSTRAINT fk_test_review_test_id,
  ADD CONSTRAINT fk_test_review_test_id
    FOREIGN KEY (test_id) REFERENCES content.test (id) ON DELETE CASCADE;
