-- BAND-107: what a learner went through or was shown, one row for each. Only added to.

CREATE TABLE identity.onboarding_mark (
  user_id uuid NOT NULL,
  mark text NOT NULL,
  marked_at timestamptz NOT NULL,
  CONSTRAINT pk_onboarding_mark PRIMARY KEY (user_id, mark),
  CONSTRAINT fk_onboarding_mark_user_id
    FOREIGN KEY (user_id) REFERENCES identity.app_user (id) ON DELETE CASCADE,
  CONSTRAINT ck_onboarding_mark_mark CHECK (
    mark IN (
      'GOAL',
      'HABIT',
      'START',
      'PRACTICE',
      'MOCK_EXAM',
      'LISTENING',
      'SPEAKING',
      'REVIEW',
      'DECKS',
      'IDEAS',
      'ROOMS',
      'LEAGUE'
    )
  )
);

-- Whoever is here already does not answer the first questions again.
INSERT INTO identity.onboarding_mark (user_id, mark, marked_at)
SELECT
  u.id,
  m.mark,
  now()
FROM identity.app_user u
CROSS JOIN (VALUES ('GOAL'), ('HABIT'), ('START')) AS m (mark);
