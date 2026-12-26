-- BAND-29: everyone may write articles and comments; reviewers decide what is public.

INSERT INTO identity.permission (id, code, description, created_at) VALUES
  ('00000000-0000-7000-8000-000000000207', 'blog:write', 'Write articles and comments', now()),
  ('00000000-0000-7000-8000-000000000208', 'blog:review', 'Publish articles and moderate the blog', now());

INSERT INTO identity.role_permission (role_id, permission_id, created_at) VALUES
  ('00000000-0000-7000-8000-000000000103', '00000000-0000-7000-8000-000000000207', now()),
  ('00000000-0000-7000-8000-000000000101', '00000000-0000-7000-8000-000000000208', now()),
  ('00000000-0000-7000-8000-000000000102', '00000000-0000-7000-8000-000000000208', now());
