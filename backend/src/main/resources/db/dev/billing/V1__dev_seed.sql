-- DEV SAMPLE data. Applied only by the dev profile, tracked in flyway_seed_history. Never reaches prod.
-- Plans come from db/migration/billing/V2, where nothing is on sale yet.
UPDATE billing.plan
SET is_active = true
WHERE period = 'MONTH';
