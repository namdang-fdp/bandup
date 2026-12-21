-- BAND-12 V1 baseline for schema "billing". Source: docs/architecture/db/billing.sql (BAND-6 design).
-- Rules: no cross-schema foreign keys, text + CHECK instead of enums, every in-schema FK is indexed.

CREATE TABLE billing.plan (
  id uuid NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  price_vnd bigint NOT NULL,
  period text NOT NULL,
  is_active boolean NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_plan PRIMARY KEY (id),
  CONSTRAINT uq_plan_code UNIQUE (code),
  CONSTRAINT ck_plan_period CHECK (period IN ('MONTH', 'YEAR', 'LIFETIME')),
  CONSTRAINT ck_plan_price_vnd CHECK (price_vnd >= 0)
);

CREATE TABLE billing.plan_feature (
  id uuid NOT NULL,
  plan_id uuid NOT NULL,
  feature_code text NOT NULL,
  monthly_quota int,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_plan_feature PRIMARY KEY (id),
  CONSTRAINT uq_plan_feature_plan_feature UNIQUE (plan_id, feature_code),
  CONSTRAINT fk_plan_feature_plan_id FOREIGN KEY (plan_id) REFERENCES billing.plan (id),
  CONSTRAINT ck_plan_feature_monthly_quota CHECK (monthly_quota IS NULL OR monthly_quota >= 0)
);

CREATE TABLE billing.payment_order (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  provider text NOT NULL,
  order_code bigint NOT NULL,
  amount_vnd bigint NOT NULL,
  status text NOT NULL,
  checkout_url text,
  expires_at timestamptz NOT NULL,
  paid_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_payment_order PRIMARY KEY (id),
  CONSTRAINT uq_payment_order_order_code UNIQUE (order_code),
  CONSTRAINT fk_payment_order_plan_id FOREIGN KEY (plan_id) REFERENCES billing.plan (id),
  CONSTRAINT ck_payment_order_provider CHECK (provider IN ('PAYOS')),
  CONSTRAINT ck_payment_order_status CHECK (status IN ('PENDING', 'PAID', 'CANCELLED', 'EXPIRED', 'FAILED')),
  CONSTRAINT ck_payment_order_amount_vnd CHECK (amount_vnd >= 0)
);

CREATE INDEX ix_payment_order_plan_id ON billing.payment_order (plan_id);

CREATE TABLE billing.subscription (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  payment_order_id uuid,
  status text NOT NULL,
  source text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_subscription PRIMARY KEY (id),
  CONSTRAINT fk_subscription_plan_id FOREIGN KEY (plan_id) REFERENCES billing.plan (id),
  CONSTRAINT fk_subscription_payment_order_id FOREIGN KEY (payment_order_id) REFERENCES billing.payment_order (id),
  CONSTRAINT ck_subscription_status CHECK (status IN ('ACTIVE', 'EXPIRED', 'CANCELLED')),
  CONSTRAINT ck_subscription_source CHECK (source IN ('MANUAL_GRANT', 'PAYMENT')),
  CONSTRAINT ck_subscription_period CHECK (ends_at IS NULL OR ends_at > starts_at)
);

CREATE INDEX ix_subscription_plan_id ON billing.subscription (plan_id);
CREATE INDEX ix_subscription_payment_order_id ON billing.subscription (payment_order_id);

CREATE TABLE billing.payment_webhook_event (
  id uuid NOT NULL,
  payment_order_id uuid,
  provider text NOT NULL,
  provider_event_id text NOT NULL,
  payload jsonb NOT NULL,
  signature_valid boolean NOT NULL,
  received_at timestamptz NOT NULL,
  processed_at timestamptz,
  CONSTRAINT pk_payment_webhook_event PRIMARY KEY (id),
  CONSTRAINT uq_payment_webhook_event_provider_event_id UNIQUE (provider_event_id),
  CONSTRAINT fk_payment_webhook_event_payment_order_id FOREIGN KEY (payment_order_id) REFERENCES billing.payment_order (id)
);

CREATE INDEX ix_payment_webhook_event_payment_order_id ON billing.payment_webhook_event (payment_order_id);

CREATE TABLE billing.feature_usage (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  feature_code text NOT NULL,
  period_start date NOT NULL,
  used_count int NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_feature_usage PRIMARY KEY (id),
  CONSTRAINT uq_feature_usage_period UNIQUE (user_id, feature_code, period_start),
  CONSTRAINT ck_feature_usage_used_count CHECK (used_count >= 0)
);

-- At most one ACTIVE subscription per user.
CREATE UNIQUE INDEX uq_subscription_one_active ON billing.subscription (user_id) WHERE status = 'ACTIVE';
