-- Module billing — schema "billing".
CREATE TABLE billing.plan (
  id          uuid PRIMARY KEY,
  code        text NOT NULL UNIQUE,           -- FREE | PRO
  name        text NOT NULL,
  price_vnd   bigint NOT NULL,
  period      text NOT NULL,                  -- MONTH | YEAR | LIFETIME
  is_active   boolean NOT NULL,
  created_at  timestamptz NOT NULL,
  updated_at  timestamptz NOT NULL
);

CREATE TABLE billing.plan_feature (
  id             uuid PRIMARY KEY,
  plan_id        uuid NOT NULL REFERENCES billing.plan(id),
  feature_code   text NOT NULL,               -- AI_WRITING_GRADING | AI_SPEAKING_LIVE | AI_TEST_GENERATION ...
  monthly_quota  int,                         -- null = không giới hạn
  created_at     timestamptz NOT NULL
);

CREATE TABLE billing.subscription (
  id                uuid PRIMARY KEY,
  user_id           uuid NOT NULL,
  plan_id           uuid NOT NULL REFERENCES billing.plan(id),
  payment_order_id  uuid REFERENCES billing.payment_order(id),
  status            text NOT NULL,            -- ACTIVE | EXPIRED | CANCELLED
  source            text NOT NULL,            -- MANUAL_GRANT | PAYMENT
  starts_at         timestamptz NOT NULL,
  ends_at           timestamptz,              -- null = trọn đời
  created_at        timestamptz NOT NULL,
  updated_at        timestamptz NOT NULL
);

CREATE TABLE billing.payment_order (
  id            uuid PRIMARY KEY,
  user_id       uuid NOT NULL,
  plan_id       uuid NOT NULL REFERENCES billing.plan(id),
  provider      text NOT NULL,                -- PAYOS
  order_code    bigint NOT NULL UNIQUE,
  amount_vnd    bigint NOT NULL,
  status        text NOT NULL,                -- PENDING | PAID | CANCELLED | EXPIRED | FAILED
  checkout_url  text,
  expires_at    timestamptz NOT NULL,
  paid_at       timestamptz,
  created_at    timestamptz NOT NULL,
  updated_at    timestamptz NOT NULL
);

CREATE TABLE billing.payment_webhook_event (
  id                 uuid PRIMARY KEY,
  payment_order_id   uuid REFERENCES billing.payment_order(id),
  provider           text NOT NULL,
  provider_event_id  text NOT NULL UNIQUE,
  payload            jsonb NOT NULL,
  signature_valid    boolean NOT NULL,
  received_at        timestamptz NOT NULL,
  processed_at       timestamptz
);

CREATE TABLE billing.feature_usage (
  id            uuid PRIMARY KEY,
  user_id       uuid NOT NULL,
  feature_code  text NOT NULL,
  period_start  date NOT NULL,
  used_count    int NOT NULL,
  updated_at    timestamptz NOT NULL
);
