INSERT INTO billing.payment_order (id, user_id, plan_id, provider, order_code, amount_vnd, status, expires_at, paid_at, created_at, updated_at)
SELECT '{id:order}', '{me}', id, 'PAYOS', {number}, 1000, 'PAID', now(), now(), now(), now() FROM billing.plan ORDER BY code DESC LIMIT 1;
INSERT INTO billing.payment_webhook_event (id, payment_order_id, provider, provider_event_id, payload, signature_valid, received_at)
VALUES ('{id:webhook}', '{id:order}', 'PAYOS', '{id:webhook}', '{}', true, now());
INSERT INTO billing.subscription (id, user_id, plan_id, payment_order_id, status, source, starts_at, ends_at, created_at, updated_at)
SELECT '{id:subscription}', '{me}', plan_id, id, 'ACTIVE', 'PAYMENT', now(), now() + interval '30 days', now(), now() FROM billing.payment_order WHERE id = '{id:order}';
INSERT INTO billing.plan_notice (id, subscription_id, stage, ends_at, created_at) VALUES ('{id:plan-notice}', '{id:subscription}', 'LAST_DAY', now(), now());
INSERT INTO billing.bonus_use (id, user_id, feature_code, granted_count, used_count, granted_by, created_at, updated_at)
VALUES ('{id:bonus}', '{me}', 'AI_WRITING_GRADING', 3, 1, '{shared:admin}', now(), now());
INSERT INTO billing.feature_hold (request_id, user_id, feature_code, period_start, status, created_at, updated_at, bonus_id)
VALUES ('{id:hold}', '{me}', 'AI_WRITING_GRADING', now(), 'COMMITTED', now(), now(), '{id:bonus}');
INSERT INTO billing.feature_usage (id, user_id, feature_code, period_start, used_count, updated_at) VALUES ('{id:usage}', '{me}', 'AI_WRITING_GRADING', now(), 1, now());
INSERT INTO billing.free_ai_claim (user_id, google_hash, created_at) VALUES ('{me}', '{id:google}', now());
-- on the things of others
INSERT INTO billing.bonus_use (id, user_id, feature_code, granted_count, used_count, granted_by, created_at, updated_at)
VALUES ('{new:given}', '{them}', 'AI_WRITING_GRADING', 3, 0, '{me}', now(), now());
