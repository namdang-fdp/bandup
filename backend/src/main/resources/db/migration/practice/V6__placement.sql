-- BAND-95: a short test that tells learners where they start. V5 belongs to BAND-85.

ALTER TABLE practice.attempt
  DROP CONSTRAINT ck_attempt_mode,
  ADD CONSTRAINT ck_attempt_mode CHECK (mode IN ('PRACTICE', 'MOCK_EXAM', 'PLACEMENT'));

-- Whoever took a paper once knows its answers. Giving up does not count.
CREATE UNIQUE INDEX uq_attempt_placement
  ON practice.attempt (user_id, test_id)
  WHERE mode = 'PLACEMENT' AND status <> 'ABANDONED';

ALTER TABLE practice.score_result
  DROP CONSTRAINT ck_score_result_scoring_policy,
  ADD CONSTRAINT ck_score_result_scoring_policy
    CHECK (scoring_policy IN ('IELTS_V1', 'VSTEP_V1', 'VSTEP_PLACEMENT_V1'));

-- The published test that stands for each skill now.
CREATE TABLE practice.placement_paper (
  skill text NOT NULL,
  test_id uuid NOT NULL,
  chosen_by uuid NOT NULL,
  chosen_at timestamptz NOT NULL,
  CONSTRAINT pk_placement_paper PRIMARY KEY (skill),
  CONSTRAINT ck_placement_paper_skill CHECK (skill IN ('LISTENING', 'READING'))
);
