-- BAND-54: learners report a question, or without one the whole test.

ALTER TABLE content.question_flag
  ADD COLUMN test_id uuid,
  ADD COLUMN reporter_id uuid,
  ADD COLUMN note text,
  ALTER COLUMN question_id DROP NOT NULL;

UPDATE content.question_flag f
SET test_id = s.test_id
FROM content.question q
JOIN content.question_group g ON g.id = q.group_id
JOIN content.section s ON s.id = g.section_id
WHERE q.id = f.question_id;

ALTER TABLE content.question_flag
  ALTER COLUMN test_id SET NOT NULL,
  ADD CONSTRAINT fk_question_flag_test_id FOREIGN KEY (test_id) REFERENCES content.test (id),
  DROP CONSTRAINT ck_question_flag_reason,
  ADD CONSTRAINT ck_question_flag_reason
    CHECK (reason IN ('LOW_CORRECT_RATE', 'HIGH_CORRECT_RATE', 'DISTRACTOR_TRAP', 'USER_REPORT',
                      'WRONG_ANSWER', 'TYPO', 'BROKEN_MEDIA', 'COPYRIGHT', 'INAPPROPRIATE')),
  ADD CONSTRAINT ck_question_flag_reporter
    CHECK (reporter_id IS NOT NULL
           OR reason NOT IN ('WRONG_ANSWER', 'TYPO', 'BROKEN_MEDIA', 'COPYRIGHT', 'INAPPROPRIATE')),
  ADD CONSTRAINT ck_question_flag_question
    CHECK (question_id IS NOT NULL
           OR reason IN ('TYPO', 'BROKEN_MEDIA', 'COPYRIGHT', 'INAPPROPRIATE')),
  ADD CONSTRAINT ck_question_flag_note CHECK (char_length(note) <= 500);

CREATE INDEX ix_question_flag_test_id ON content.question_flag (test_id);

-- One learner has one open report per question and reason.
CREATE UNIQUE INDEX uq_question_flag_open
  ON content.question_flag (reporter_id, test_id, question_id, reason) NULLS NOT DISTINCT
  WHERE status = 'OPEN' AND reporter_id IS NOT NULL;
