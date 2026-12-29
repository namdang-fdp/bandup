INSERT INTO engagement.activity (source, source_id, activity_date, user_id, seconds, answers, received_at)
VALUES ('WORDS', '{id:activity}', current_date, '{me}', 60, 5, now());
INSERT INTO engagement.badge (user_id, code, earned_on) VALUES ('{me}', 'STREAK_3', current_date);
INSERT INTO engagement.daily_activity (id, user_id, activity_date, minutes, reviews_done, exercises_done, goal_met, updated_at)
VALUES ('{id:day}', '{me}', current_date, 1, 5, 0, false, now());
INSERT INTO engagement.goal_setting (user_id, target_minutes, reminder_enabled, reminder_time, updated_at, unsubscribe_token)
VALUES ('{me}', 20, false, '20:00', now(), 'unsubscribe-{key}');
INSERT INTO engagement.league_week (monday, closed_at) VALUES ('2026-11-02', now()) ON CONFLICT DO NOTHING;
INSERT INTO engagement.league_member (user_id, division, joined_at) VALUES ('{me}', 'BRONZE', now());
INSERT INTO engagement.league_place (user_id, monday, group_no, xp, rank, outcome) VALUES ('{me}', '2026-11-02', 1, 10, 1, 'STAY');
INSERT INTO engagement.notification (id, user_id, type, plan_name, ends_at, occurred_at)
VALUES ('{id:news}', '{me}', 'PLAN_ENDING', 'Pro', now(), now());
INSERT INTO engagement.notification_comment (user_id, comment_id, occurred_at) VALUES ('{me}', '{id:heard}', now());
INSERT INTO engagement.push_device (id, user_id, platform, token, created_at) VALUES ('{id:device}', '{me}', 'WEB', 'push-{key}', now());
INSERT INTO engagement.reminder (id, user_id, kind, channel, status, scheduled_for, created_at, reminder_date, streak, minutes, target_minutes)
VALUES ('{id:reminder}', '{me}', 'START', 'EMAIL', 'SENT', now(), now(), current_date, 0, 0, 20);
INSERT INTO engagement.xp_item (user_id, activity_date, source, item, xp) VALUES ('{me}', current_date, 'WORDS', 'word', 5);
INSERT INTO engagement.xp_total (user_id, xp, updated_at) VALUES ('{me}', 5, now());
-- on the things of others
INSERT INTO engagement.friend_pair (user_id, other_id, friends, blocked, revision) VALUES ('{me}', '{them}', true, false, 1) ON CONFLICT DO NOTHING;
INSERT INTO engagement.friend_pair (user_id, other_id, friends, blocked, revision) VALUES ('{them}', '{me}', true, false, 1) ON CONFLICT DO NOTHING;
INSERT INTO engagement.notification (id, user_id, type, room_id, room_name, person_id, person_name, ends_at, occurred_at)
VALUES ('{new:invited}', '{them}', 'ROOM_INVITATION', '{id:room}', 'Room {key}', '{me}', 'Name {key}', now(), now());
