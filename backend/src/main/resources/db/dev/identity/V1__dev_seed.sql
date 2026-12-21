-- DEV SAMPLE data. Applied only by the dev profile, tracked in flyway_seed_history. Never reaches prod.
INSERT INTO identity.role (id, code, name, created_at) VALUES
  ('00000000-0000-7000-8000-000000000101', 'ADMIN', 'Administrator', now()),
  ('00000000-0000-7000-8000-000000000102', 'CONTENT_REVIEWER', 'Content reviewer', now()),
  ('00000000-0000-7000-8000-000000000103', 'USER', 'Learner', now());

INSERT INTO identity.permission (id, code, description, created_at) VALUES
  ('00000000-0000-7000-8000-000000000201', 'content:publish', 'Publish reviewed content', now()),
  ('00000000-0000-7000-8000-000000000202', 'content:review', 'Review draft content', now()),
  ('00000000-0000-7000-8000-000000000203', 'user:manage', 'Manage users', now());

INSERT INTO identity.role_permission (role_id, permission_id, created_at) VALUES
  ('00000000-0000-7000-8000-000000000101', '00000000-0000-7000-8000-000000000201', now()),
  ('00000000-0000-7000-8000-000000000101', '00000000-0000-7000-8000-000000000202', now()),
  ('00000000-0000-7000-8000-000000000101', '00000000-0000-7000-8000-000000000203', now()),
  ('00000000-0000-7000-8000-000000000102', '00000000-0000-7000-8000-000000000202', now());

-- auth_user_id values are fake: no matching row exists in the Better Auth schema.
INSERT INTO identity.app_user (id, auth_user_id, display_name, status, created_at, updated_at) VALUES
  ('00000000-0000-7000-8000-000000000301', 'dev-admin', 'Dev Admin', 'ACTIVE', now(), now()),
  ('00000000-0000-7000-8000-000000000302', 'dev-learner', 'Dev Learner', 'ACTIVE', now(), now());

INSERT INTO identity.learner_profile
  (user_id, target_exam, target_level, ui_locale, explanation_locale, timezone, created_at, updated_at) VALUES
  ('00000000-0000-7000-8000-000000000302', 'VSTEP', 'B2', 'vi', 'vi', 'Asia/Ho_Chi_Minh', now(), now());

INSERT INTO identity.user_role (user_id, role_id, granted_at) VALUES
  ('00000000-0000-7000-8000-000000000301', '00000000-0000-7000-8000-000000000101', now()),
  ('00000000-0000-7000-8000-000000000302', '00000000-0000-7000-8000-000000000103', now());
