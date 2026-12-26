-- BAND-62, BAND-99, BAND-61: uses since a payment, and notices before a plan ends.

-- A refund asks what the buyer used since they paid.
CREATE INDEX ix_feature_hold_user_id ON billing.feature_hold (user_id, created_at);

-- One row per notice sent out. The end is part of the key: a refund may move it.
CREATE TABLE billing.plan_notice (
  id uuid NOT NULL,
  subscription_id uuid NOT NULL,
  stage text NOT NULL,
  ends_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_plan_notice PRIMARY KEY (id),
  CONSTRAINT uq_plan_notice_stage UNIQUE (subscription_id, stage, ends_at),
  CONSTRAINT fk_plan_notice_subscription_id FOREIGN KEY (subscription_id) REFERENCES billing.subscription (id),
  CONSTRAINT ck_plan_notice_stage CHECK (stage IN ('THREE_DAYS', 'LAST_DAY'))
);
