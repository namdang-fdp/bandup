-- BAND-59: authors take a submitted test back.

ALTER TABLE content.test_review
  DROP CONSTRAINT ck_test_review_action,
  ADD CONSTRAINT ck_test_review_action
    CHECK (action IN ('SUBMIT', 'APPROVE', 'REQUEST_CHANGES', 'PUBLISH', 'ARCHIVE', 'WITHDRAW'));
