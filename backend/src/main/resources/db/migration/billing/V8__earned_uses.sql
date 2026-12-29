-- Uses that learners earn by studying, and passes that shorten the wait for the speaking room.
-- V7 belongs to BAND-79.

-- Null when nobody gave the uses: then source says what they were earned with.
ALTER TABLE billing.bonus_use
  ALTER COLUMN granted_by DROP NOT NULL,
  ADD COLUMN source text,
  ADD CONSTRAINT ck_bonus_use_origin CHECK (num_nonnulls(granted_by, source) = 1),
  -- The same milestone counts once, however often it is worked out.
  ADD CONSTRAINT uq_bonus_use_source UNIQUE (user_id, feature_code, source);

INSERT INTO billing.plan_feature (id, plan_id, feature_code, quota, quota_period, created_at) VALUES
  ('00000000-0000-7000-8000-000000000516', '00000000-0000-7000-8000-000000000403', 'SPEAKING_FAST_PASS', 1, 'MONTH', now()),
  ('00000000-0000-7000-8000-000000000517', '00000000-0000-7000-8000-000000000402', 'SPEAKING_FAST_PASS', 2, 'MONTH', now()),
  ('00000000-0000-7000-8000-000000000518', '00000000-0000-7000-8000-000000000404', 'SPEAKING_FAST_PASS', 4, 'MONTH', now()),
  ('00000000-0000-7000-8000-000000000519', '00000000-0000-7000-8000-000000000405', 'SPEAKING_FAST_PASS', 4, 'MONTH', now());
