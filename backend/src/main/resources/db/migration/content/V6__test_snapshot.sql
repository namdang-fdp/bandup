-- BAND-60: what a test looked like each time it was submitted, so reviewers see what changed since.

CREATE TABLE content.test_snapshot (
  id uuid NOT NULL,
  test_id uuid NOT NULL,
  content jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_test_snapshot PRIMARY KEY (id),
  CONSTRAINT fk_test_snapshot_test_id
    FOREIGN KEY (test_id) REFERENCES content.test (id) ON DELETE CASCADE
);

CREATE INDEX ix_test_snapshot_test_id ON content.test_snapshot (test_id);

-- A stored file stays as long as a snapshot shows it, even when the draft has dropped it.
CREATE TABLE content.test_snapshot_file (
  snapshot_id uuid NOT NULL,
  object_key text NOT NULL,
  CONSTRAINT pk_test_snapshot_file PRIMARY KEY (snapshot_id, object_key),
  CONSTRAINT fk_test_snapshot_file_snapshot_id
    FOREIGN KEY (snapshot_id) REFERENCES content.test_snapshot (id) ON DELETE CASCADE
);

CREATE INDEX ix_test_snapshot_file_object_key ON content.test_snapshot_file (object_key);
