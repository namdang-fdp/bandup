INSERT INTO intake.package (id, sender_id, sender_ref, content_hash, type, title, submit, bulk, token_id, token_name, created_at, updated_at)
VALUES ('{id:package}', '{me}', 'ref', 'hash', 'DECK', 'Package {key}', false, false, '{id:token}', 'laptop', now(), now());
INSERT INTO intake.item (id, package_id, order_index, ref, state, findings, created_at, updated_at) VALUES ('{id:item}', '{id:package}', 0, 'one', 'CREATED', '[]', now(), now());
INSERT INTO intake.item_view (item_id, reviewer_id, revision, viewed_at) VALUES ('{id:item}', '{me}', '{id:revision}', now());
INSERT INTO intake.package_action (id, package_id, actor_id, kind, own_allowed, items, results, status, created_at, updated_at)
VALUES ('{id:own-action}', '{id:package}', '{me}', 'SOLVE', false, '[]', '[]', 'COMPLETED', now(), now());
-- on the things of others
INSERT INTO intake.item_view (item_id, reviewer_id, revision, viewed_at) VALUES ('{their:item}', '{me}', '{id:revision}', now());
INSERT INTO intake.package_action (id, package_id, actor_id, kind, own_allowed, items, results, status, created_at, updated_at)
VALUES ('{new:action}', '{their:package}', '{me}', 'PUBLISH', false, '[]', '[]', 'COMPLETED', now(), now());
