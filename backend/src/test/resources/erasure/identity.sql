INSERT INTO identity.app_user (id, auth_user_id, display_name, avatar_key, cover_key, bio, handle, visible, status, created_at, updated_at)
VALUES ('{me}', 'auth-{key}', 'Name {key}', 'media/avatar/{id:avatar}', 'media/cover/{id:cover}', 'About {key}', 'handle-{key}', true, 'ACTIVE', now(), now());
INSERT INTO identity.learner_profile (user_id, target_exam, target_level, ui_locale, explanation_locale, timezone, created_at, updated_at)
VALUES ('{me}', 'VSTEP', 'B2', 'en', 'vi', 'Asia/Ho_Chi_Minh', now(), now());
INSERT INTO identity.api_token (id, user_id, name, token_hash, bulk, expires_at, created_at, updated_at)
VALUES ('{id:token}', '{me}', 'laptop', 'hash-{key}', false, now() + interval '30 days', now(), now());
INSERT INTO identity.onboarding_mark (user_id, mark, marked_at) VALUES ('{me}', 'GOAL', now());
INSERT INTO identity.plan_mail (notice_id, user_id, plan_name, ends_at, last_day, status, created_at, updated_at)
VALUES ('{id:plan-notice}', '{me}', 'Pro', now(), false, 'SENT', now(), now());
INSERT INTO identity.user_role (user_id, role_id, granted_at)
SELECT '{me}', id, now() FROM identity.role WHERE code = 'CONTENT_REVIEWER';
-- on the things of others
INSERT INTO identity.role (id, code, name, created_at) VALUES ('{new:role}', '{new:role}', 'Role', now());
INSERT INTO identity.user_role (user_id, role_id, granted_by, granted_at) VALUES ('{them}', '{new:role}', '{me}', now());
INSERT INTO identity.account_erasure (id, user_id, ordered_by, status, starts_at, finished_at, was_locked, restored, restarts, created_at, updated_at)
VALUES ('{new:ordered}', '{new:somebody-gone}', '{me}', 'DONE', now(), now(), false, false, 0, now(), now());
INSERT INTO identity.account_erasure_step (id, erasure_id, part, position, state, finished_at, created_at, updated_at)
VALUES ('{new:ordered-step}', '{new:ordered}', 'room', 0, 'DONE', now(), now(), now());
