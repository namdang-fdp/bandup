-- BAND-79: orders stay when an account is deleted. Money that arrives later must not start a plan
-- for nobody: such an order asks for a look by hand, to pay it back.

ALTER TABLE billing.payment_order
  ADD COLUMN buyer_erased boolean NOT NULL DEFAULT false,
  DROP CONSTRAINT ck_payment_order_problem,
  ADD CONSTRAINT ck_payment_order_problem
    CHECK (problem IN ('PAID_IN_PART', 'MISMATCH', 'BUYER_ERASED'));
