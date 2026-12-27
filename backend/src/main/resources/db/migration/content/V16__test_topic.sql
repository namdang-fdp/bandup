-- BAND-105: learners look for tests by topic and difficulty. Both are what the author says and may be
-- missing. difficulty has been here since V1 and was never filled.
ALTER TABLE content.test
  ADD COLUMN topic text,
  ADD CONSTRAINT ck_test_topic CHECK (topic IN (
    'EDUCATION', 'ENVIRONMENT', 'TECHNOLOGY', 'HEALTH', 'TRAVEL', 'FAMILY', 'WORK', 'SOCIETY',
    'CULTURE', 'SCIENCE', 'HISTORY', 'NATURE', 'OTHER'
  )),
  ADD CONSTRAINT ck_test_difficulty CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD'));
