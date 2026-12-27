-- BAND-100: a hash of the words of each question of a published test, to find the same question in
-- a new test. prints_version tells which rules made them; 0 is a test published before this.
ALTER TABLE content.test ADD COLUMN prints_version int NOT NULL DEFAULT 0;

CREATE TABLE content.question_print (
  test_id uuid NOT NULL,
  hash uuid NOT NULL,
  CONSTRAINT pk_question_print PRIMARY KEY (test_id, hash),
  CONSTRAINT fk_question_print_test_id
    FOREIGN KEY (test_id) REFERENCES content.test (id) ON DELETE CASCADE
);

CREATE INDEX ix_question_print_hash ON content.question_print (hash);
