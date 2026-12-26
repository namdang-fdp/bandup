-- BAND-76: a session has at most one grading that is waiting or done. A failed one can be repeated.

CREATE UNIQUE INDEX uq_ai_grading_live_session
  ON practice.ai_grading (speaking_session_id)
  WHERE status IN ('QUEUED', 'RUNNING', 'SUCCEEDED');

ALTER TABLE practice.ai_grading
  ADD CONSTRAINT ck_ai_grading_kind_subject CHECK ((kind = 'SPEAKING') = (speaking_session_id IS NOT NULL));
