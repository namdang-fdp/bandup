-- BAND-21: everyone may write and submit tests; reviewers decide what is published.

INSERT INTO identity.permission (id, code, description, created_at) VALUES
  ('00000000-0000-7000-8000-000000000204', 'content:write', 'Write and submit tests', now())
ON CONFLICT DO NOTHING;

INSERT INTO identity.role_permission (role_id, permission_id, created_at) VALUES
  ('00000000-0000-7000-8000-000000000103', '00000000-0000-7000-8000-000000000204', now())
ON CONFLICT DO NOTHING;
