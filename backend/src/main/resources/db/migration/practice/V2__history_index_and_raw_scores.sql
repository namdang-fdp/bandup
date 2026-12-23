-- BAND-22: a learner lists their own attempts, and part practice has a raw score only.

CREATE INDEX ix_attempt_user_id ON practice.attempt (user_id);

ALTER TABLE practice.score_result
  ALTER COLUMN scaled_score DROP NOT NULL,
  ALTER COLUMN scale DROP NOT NULL,
  ADD CONSTRAINT ck_score_result_scaled_with_scale
    CHECK ((scaled_score IS NULL) = (scale IS NULL)),
  ADD CONSTRAINT ck_score_result_has_score
    CHECK (scaled_score IS NOT NULL OR (raw_score IS NOT NULL AND max_score IS NOT NULL));
