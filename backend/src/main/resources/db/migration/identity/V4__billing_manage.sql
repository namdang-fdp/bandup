-- BAND-23: administrators grant plans, read all orders and record refunds.

INSERT INTO identity.permission (id, code, description, created_at) VALUES
  ('00000000-0000-7000-8000-000000000205', 'billing:manage', 'Grant plans and record refunds', now());

INSERT INTO identity.role_permission (role_id, permission_id, created_at) VALUES
  ('00000000-0000-7000-8000-000000000101', '00000000-0000-7000-8000-000000000205', now());
