-- BAND-54: a closed report forgets who sent it after 90 days. An open one always has a reporter.
ALTER TABLE content.question_flag
  DROP CONSTRAINT ck_question_flag_reporter,
  ADD CONSTRAINT ck_question_flag_reporter
    CHECK (reporter_id IS NOT NULL
           OR status <> 'OPEN'
           OR reason NOT IN ('WRONG_ANSWER', 'TYPO', 'BROKEN_MEDIA', 'COPYRIGHT', 'INAPPROPRIATE'));
