-- BAND-62: every monthly plan is sold, so nothing has to say which one is.
-- The check that needed is_active goes with the column.
ALTER TABLE billing.plan
  DROP COLUMN is_active,
  ADD CONSTRAINT ck_plan_priced_when_monthly CHECK (price_vnd > 0 OR period <> 'MONTH');
