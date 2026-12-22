-- BAND-19: roles and permissions every environment needs, plus profiles without an exam target yet.
-- ON CONFLICT keeps databases that already hold these rows (dev seed) migratable.

ALTER TABLE identity.learner_profile
  ALTER COLUMN target_exam DROP NOT NULL,
  ALTER COLUMN target_level DROP NOT NULL,
  ALTER COLUMN ui_locale DROP NOT NULL,
  ADD CONSTRAINT ck_learner_profile_target_pair
    CHECK ((target_exam IS NULL) = (target_level IS NULL));

-- Set once, when INITIAL_ADMIN_EMAIL receives ADMIN. Never cleared, so revoking cannot be undone by a login.
ALTER TABLE identity.role
  ADD COLUMN bootstrapped_at timestamptz;

INSERT INTO identity.role (id, code, name, created_at) VALUES
  ('00000000-0000-7000-8000-000000000101', 'ADMIN', 'Administrator', now()),
  ('00000000-0000-7000-8000-000000000102', 'CONTENT_REVIEWER', 'Content reviewer', now()),
  ('00000000-0000-7000-8000-000000000103', 'USER', 'Learner', now())
ON CONFLICT DO NOTHING;

INSERT INTO identity.permission (id, code, description, created_at) VALUES
  ('00000000-0000-7000-8000-000000000201', 'content:publish', 'Publish reviewed content', now()),
  ('00000000-0000-7000-8000-000000000202', 'content:review', 'Review draft content', now()),
  ('00000000-0000-7000-8000-000000000203', 'user:manage', 'Manage users', now())
ON CONFLICT DO NOTHING;

INSERT INTO identity.role_permission (role_id, permission_id, created_at) VALUES
  ('00000000-0000-7000-8000-000000000101', '00000000-0000-7000-8000-000000000201', now()),
  ('00000000-0000-7000-8000-000000000101', '00000000-0000-7000-8000-000000000202', now()),
  ('00000000-0000-7000-8000-000000000101', '00000000-0000-7000-8000-000000000203', now()),
  ('00000000-0000-7000-8000-000000000102', '00000000-0000-7000-8000-000000000201', now()),
  ('00000000-0000-7000-8000-000000000102', '00000000-0000-7000-8000-000000000202', now())
ON CONFLICT DO NOTHING;

-- Accounts created before this migration become learners too.
INSERT INTO identity.user_role (user_id, role_id, granted_at)
SELECT
  u.id,
  '00000000-0000-7000-8000-000000000103',
  now()
FROM identity.app_user u
ON CONFLICT DO NOTHING;
