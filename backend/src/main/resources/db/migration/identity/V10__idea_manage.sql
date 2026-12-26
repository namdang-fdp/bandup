-- BAND-102: only administrators decide which questions learners can answer.

INSERT INTO identity.permission (id, code, description, created_at) VALUES
  ('00000000-0000-7000-8000-000000000209', 'idea:manage', 'Add, publish and take down idea questions', now());

INSERT INTO identity.role_permission (role_id, permission_id, created_at) VALUES
  ('00000000-0000-7000-8000-000000000101', '00000000-0000-7000-8000-000000000209', now());
