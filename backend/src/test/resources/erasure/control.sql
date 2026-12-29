INSERT INTO control.feature_person (id, feature_code, user_id, created_by, created_at, updated_at) SELECT '{id:opened}', min(code), '{me}', '{shared:admin}', now(), now() FROM control.feature;
INSERT INTO control.admin_action (id, actor_id, action, target_id, created_at, updated_at) VALUES ('{id:done-to-me}', '{shared:admin}', 'ACCOUNT_LOCK', '{me}', now(), now());
UPDATE control.feature SET updated_by = '{me}' WHERE updated_by IS NULL AND code = (SELECT min(code) FROM control.feature WHERE updated_by IS NULL);
UPDATE control.setting SET updated_by = '{me}' WHERE updated_by IS NULL AND code = (SELECT min(code) FROM control.setting WHERE updated_by IS NULL);
-- on the things of others
INSERT INTO control.feature_person (id, feature_code, user_id, created_by, created_at, updated_at) SELECT '{new:opened-to-them}', max(code), '{new:somebody-else}', '{me}', now(), now() FROM control.feature;
INSERT INTO control.admin_action (id, actor_id, action, target_id, created_at, updated_at) VALUES ('{new:done-by-me}', '{me}', 'ROLE_GRANTED', '{them}', now(), now());
INSERT INTO control.announcement (id, text, created_by, created_at, updated_at) VALUES ('{new:announcement}', 'Hello', '{me}', now(), now());
