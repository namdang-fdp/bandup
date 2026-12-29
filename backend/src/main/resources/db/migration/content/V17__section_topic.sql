-- BAND-118: learners choose parts, not tests, so each part says what it is about. It may be missing.
ALTER TABLE content.section
  ADD COLUMN topic text,
  ADD CONSTRAINT ck_section_topic CHECK (topic IN (
    'EDUCATION', 'ENVIRONMENT', 'TECHNOLOGY', 'HEALTH', 'TRAVEL', 'FAMILY', 'WORK', 'SOCIETY',
    'CULTURE', 'SCIENCE', 'HISTORY', 'NATURE', 'OTHER'
  ));
