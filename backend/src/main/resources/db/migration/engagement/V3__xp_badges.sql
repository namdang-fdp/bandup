-- BAND-93: XP of each day, badges and personal bests.

-- What one card, sentence or test was worth on one day of the learner. The key makes it count once a
-- day; doing the same test again keeps the better result.
CREATE TABLE engagement.xp_item (
  user_id uuid NOT NULL,
  activity_date date NOT NULL,
  source text NOT NULL,
  item text NOT NULL,
  xp int NOT NULL,
  CONSTRAINT pk_xp_item PRIMARY KEY (user_id, activity_date, source, item),
  CONSTRAINT ck_xp_item_source CHECK (source IN ('WORDS', 'SENTENCE', 'ATTEMPT')),
  CONSTRAINT ck_xp_item_xp CHECK (xp > 0)
);

-- The sum of xp_item, up to the most a day can give.
ALTER TABLE engagement.daily_activity
  ADD COLUMN xp int NOT NULL DEFAULT 0,
  ADD CONSTRAINT ck_daily_activity_xp CHECK (xp >= 0);

-- Also the row that is locked while a learner's activity is written.
CREATE TABLE engagement.xp_total (
  user_id uuid NOT NULL,
  xp int NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_xp_total PRIMARY KEY (user_id),
  CONSTRAINT ck_xp_total_xp CHECK (xp >= 0)
);

-- Only added to: a badge stays, whatever happens to the numbers behind it.
CREATE TABLE engagement.badge (
  user_id uuid NOT NULL,
  code text NOT NULL,
  earned_on date NOT NULL,
  CONSTRAINT pk_badge PRIMARY KEY (user_id, code),
  CONSTRAINT ck_badge_code CHECK (code IN (
    'STREAK_3', 'STREAK_7', 'STREAK_30', 'STREAK_100',
    'WORDS_50', 'WORDS_200', 'WORDS_1000',
    'TESTS_1', 'TESTS_10', 'TESTS_50',
    'SENTENCES_20', 'SENTENCES_100', 'SENTENCES_500',
    'XP_500', 'XP_2000', 'XP_10000'
  ))
);
