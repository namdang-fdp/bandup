-- BAND-23: five plans, AI quotas with holds, the free AI allowance and refunds.

-- is_active means "on sale". Plans without a price are given by admins only.
ALTER TABLE billing.plan
  ADD CONSTRAINT ck_plan_priced_when_on_sale CHECK (price_vnd > 0 OR NOT is_active);

-- No plan is unlimited: every call to an AI service costs money.
ALTER TABLE billing.plan_feature RENAME COLUMN monthly_quota TO quota;
ALTER TABLE billing.plan_feature RENAME CONSTRAINT ck_plan_feature_monthly_quota TO ck_plan_feature_quota;
ALTER TABLE billing.plan_feature
  ALTER COLUMN quota SET NOT NULL,
  ADD COLUMN quota_period text NOT NULL,
  ADD CONSTRAINT ck_plan_feature_quota_period CHECK (quota_period IN ('MONTH', 'ONCE'));

-- A quota month starts when the plan started, so two plans on one day need their own rows.
ALTER TABLE billing.feature_usage
  ALTER COLUMN period_start TYPE timestamptz USING period_start::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh';

ALTER TABLE billing.payment_order
  DROP CONSTRAINT ck_payment_order_status,
  ADD CONSTRAINT ck_payment_order_status
    CHECK (status IN ('PENDING', 'PAID', 'CANCELLED', 'EXPIRED', 'FAILED', 'REFUNDED')),
  ADD COLUMN refunded_at timestamptz;

CREATE INDEX ix_payment_order_user_id ON billing.payment_order (user_id);
CREATE INDEX ix_payment_order_pending ON billing.payment_order (created_at) WHERE status = 'PENDING';

-- One paid AI request. The caller chooses the id, so a retry never takes a second use.
CREATE TABLE billing.feature_hold (
  request_id uuid NOT NULL,
  user_id uuid NOT NULL,
  feature_code text NOT NULL,
  period_start timestamptz NOT NULL,
  status text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_feature_hold PRIMARY KEY (request_id),
  CONSTRAINT ck_feature_hold_status CHECK (status IN ('HELD', 'COMMITTED', 'RELEASED'))
);

CREATE INDEX ix_feature_hold_held ON billing.feature_hold (created_at) WHERE status = 'HELD';

-- One free allowance per Google account. Only a hash of the Google id is kept.
CREATE TABLE billing.free_ai_claim (
  user_id uuid NOT NULL,
  google_hash text NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_free_ai_claim PRIMARY KEY (user_id),
  CONSTRAINT uq_free_ai_claim_google_hash UNIQUE (google_hash)
);

-- What all free users together used on one day in Vietnam.
CREATE TABLE billing.free_ai_day (
  day date NOT NULL,
  feature_code text NOT NULL,
  used_count int NOT NULL,
  CONSTRAINT pk_free_ai_day PRIMARY KEY (day, feature_code),
  CONSTRAINT ck_free_ai_day_used_count CHECK (used_count >= 0)
);

-- Nothing is on sale until the AI features work (BAND-24).
INSERT INTO billing.plan (id, code, name, price_vnd, period, is_active, created_at, updated_at) VALUES
  ('00000000-0000-7000-8000-000000000401', 'FREE', 'Free', 0, 'LIFETIME', false, now(), now()),
  ('00000000-0000-7000-8000-000000000402', 'PRO', 'Pro', 99000, 'MONTH', false, now(), now()),
  ('00000000-0000-7000-8000-000000000403', 'PRO_LITE', 'Pro Lite', 79000, 'MONTH', false, now(), now()),
  ('00000000-0000-7000-8000-000000000404', 'PRO_MAX', 'Pro Max', 129000, 'MONTH', false, now(), now()),
  ('00000000-0000-7000-8000-000000000405', 'PRO_LIFETIME', 'Pro Lifetime', 0, 'LIFETIME', false, now(), now());

INSERT INTO billing.plan_feature (id, plan_id, feature_code, quota, quota_period, created_at) VALUES
  ('00000000-0000-7000-8000-000000000501', '00000000-0000-7000-8000-000000000401', 'AI_WRITING_GRADING', 2, 'MONTH', now()),
  ('00000000-0000-7000-8000-000000000502', '00000000-0000-7000-8000-000000000401', 'AI_SPEAKING_TRIAL', 1, 'ONCE', now()),
  ('00000000-0000-7000-8000-000000000503', '00000000-0000-7000-8000-000000000402', 'AI_WRITING_GRADING', 35, 'MONTH', now()),
  ('00000000-0000-7000-8000-000000000504', '00000000-0000-7000-8000-000000000402', 'AI_SPEAKING_LIVE', 7, 'MONTH', now()),
  ('00000000-0000-7000-8000-000000000505', '00000000-0000-7000-8000-000000000403', 'AI_WRITING_GRADING', 20, 'MONTH', now()),
  ('00000000-0000-7000-8000-000000000506', '00000000-0000-7000-8000-000000000403', 'AI_SPEAKING_LIVE', 5, 'MONTH', now()),
  ('00000000-0000-7000-8000-000000000507', '00000000-0000-7000-8000-000000000404', 'AI_WRITING_GRADING', 60, 'MONTH', now()),
  ('00000000-0000-7000-8000-000000000508', '00000000-0000-7000-8000-000000000404', 'AI_SPEAKING_LIVE', 10, 'MONTH', now()),
  ('00000000-0000-7000-8000-000000000509', '00000000-0000-7000-8000-000000000405', 'AI_WRITING_GRADING', 100, 'MONTH', now()),
  ('00000000-0000-7000-8000-000000000510', '00000000-0000-7000-8000-000000000405', 'AI_SPEAKING_LIVE', 40, 'MONTH', now());
