-- Uses an administrator gives to one user on top of the plan (BAND-104). They are taken after those
-- of the plan and need neither the feature in the plan nor the free AI claim.

CREATE TABLE billing.bonus_use (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  feature_code text NOT NULL,
  granted_count int NOT NULL,
  used_count int NOT NULL,
  ends_at timestamptz,
  note text,
  granted_by uuid NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_bonus_use PRIMARY KEY (id),
  CONSTRAINT ck_bonus_use_used_count
    CHECK (used_count BETWEEN 0 AND granted_count)
);

CREATE INDEX ix_bonus_use_user ON billing.bonus_use (user_id, feature_code);

-- Set: the use came from there, and a release returns it there.
ALTER TABLE billing.feature_hold
  ADD COLUMN bonus_id uuid,
  ADD CONSTRAINT fk_feature_hold_bonus
    FOREIGN KEY (bonus_id) REFERENCES billing.bonus_use (id);

CREATE INDEX ix_feature_hold_bonus ON billing.feature_hold (bonus_id);

-- Money that arrived but does not fit the order. Somebody has to look at it.
ALTER TABLE billing.payment_order
  ADD COLUMN problem text,
  ADD CONSTRAINT ck_payment_order_problem
    CHECK (problem IN ('PAID_IN_PART', 'MISMATCH'));

CREATE INDEX ix_payment_order_paid_at ON billing.payment_order (paid_at);
CREATE INDEX ix_payment_order_refunded_at ON billing.payment_order (refunded_at);
