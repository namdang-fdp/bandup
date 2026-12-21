-- DEV SAMPLE data. Applied only by the dev profile, tracked in flyway_seed_history. Never reaches prod.
INSERT INTO billing.plan (id, code, name, price_vnd, period, is_active, created_at, updated_at) VALUES
  ('00000000-0000-7000-8000-000000000401', 'FREE', 'Free', 0, 'LIFETIME', true, now(), now()),
  ('00000000-0000-7000-8000-000000000402', 'PRO', 'Pro', 199000, 'MONTH', true, now(), now());

INSERT INTO billing.plan_feature (id, plan_id, feature_code, monthly_quota, created_at) VALUES
  ('00000000-0000-7000-8000-000000000501', '00000000-0000-7000-8000-000000000401', 'AI_WRITING_GRADING', 3, now()),
  ('00000000-0000-7000-8000-000000000502', '00000000-0000-7000-8000-000000000402', 'AI_WRITING_GRADING', NULL, now()),
  ('00000000-0000-7000-8000-000000000503', '00000000-0000-7000-8000-000000000402', 'AI_SPEAKING_LIVE', 30, now());
