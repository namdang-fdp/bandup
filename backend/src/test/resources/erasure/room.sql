INSERT INTO room.room (id, code, name, privacy, host_id, max_members, status, created_at, updated_at, last_active_at) VALUES
  ('{id:room}', '{id:room}', 'Room', 'PUBLIC', '{me}', 10, 'OPEN', now(), now(), now()),
  ('{id:closed-room}', '{id:closed-room}', 'Closed {key}', 'PUBLIC', '{me}', 10, 'CLOSED', now(), now(), now());
INSERT INTO room.room_member (id, room_id, user_id, role, joined_at, last_seen_at, left_at) VALUES
  ('{id:host}', '{id:room}', '{me}', 'HOST', now(), now(), NULL),
  ('{id:old-host}', '{id:closed-room}', '{me}', 'HOST', now(), now(), now());
INSERT INTO room.alley_choice (user_id, name_only) VALUES ('{me}', true);
INSERT INTO room.room_message (id, room_id, user_id, content, created_at, client_id) VALUES
  ('{id:message}', '{id:room}', '{me}', 'Hello from {key}', now(), '{id:message}'),
  ('{id:old-message}', '{id:closed-room}', '{me}', 'Bye from {key}', now(), '{id:old-message}');
INSERT INTO room.study_session (id, user_id, room_id, status, started_at, ended_at, last_seen_at, last_active_at, focus_seconds) VALUES
  ('{id:running}', '{me}', '{id:room}', 'RUNNING', now(), NULL, now(), now(), 0),
  ('{id:studied}', '{me}', '{id:closed-room}', 'ENDED', now(), now(), now(), now(), 60);
INSERT INTO room.study_interval (id, study_session_id, started_at, user_id) VALUES ('{id:interval}', '{id:running}', now(), '{me}');
INSERT INTO room.study_timer (id, user_id, mode, status, phase, round, phase_seconds, elapsed_millis, focus_minutes, short_break_minutes, long_break_minutes, rounds, guests_control, version)
VALUES ('{id:timer}', '{me}', 'POMODORO', 'IDLE', 'FOCUS', 1, 1500, 0, 25, 5, 15, 4, false, 0);
INSERT INTO room.study_timer (id, room_id, mode, status, phase, round, phase_seconds, elapsed_millis, focus_minutes, short_break_minutes, long_break_minutes, rounds, guests_control, version)
VALUES ('{id:room-timer}', '{id:closed-room}', 'POMODORO', 'IDLE', 'FOCUS', 1, 1500, 0, 25, 5, 15, 4, false, 0);
INSERT INTO room.study_task (id, user_id, title, created_at, updated_at, day, room_id) VALUES ('{id:task}', '{me}', 'Task {key}', now(), now(), current_date, '{id:room}');
INSERT INTO room.study_plan (id, room_id, created_by, title, repeats, first_at, zone, minutes, starts_at, ends_at, created_at, updated_at) VALUES
  ('{id:plan}', '{id:room}', '{me}', 'Plan', 'NONE', now(), 'Asia/Ho_Chi_Minh', 60, now(), now() + interval '1 hour', now(), now()),
  ('{id:old-plan}', '{id:closed-room}', '{me}', 'Plan', 'NONE', now(), 'Asia/Ho_Chi_Minh', 60, now(), now() + interval '1 hour', now(), now());
INSERT INTO room.call_minutes (user_id, day, minutes) VALUES ('{me}', current_date, 5);
INSERT INTO room.call_lock (user_id, locked_by, created_at) VALUES ('{me}', '{shared:admin}', now());
-- on the things of others
INSERT INTO room.room_member (id, room_id, user_id, role, joined_at, last_seen_at, left_at) VALUES
  ('{new:guest}', '{their:room}', '{me}', 'GUEST', now(), now(), NULL),
  ('{new:old-guest}', '{their:closed-room}', '{me}', 'GUEST', now(), now(), now());
INSERT INTO room.call_seat (id, room_id, user_id, session_hash, entered_at, seen_at, left_at) VALUES ('{new:seat}', '{their:room}', '{me}', 'hash', now(), now(), now());
INSERT INTO room.call_track (id, seat_id, source, mid, live, muted, opened_at, closed_at) VALUES ('{new:track}', '{new:seat}', 'MIC', '0', false, false, now(), now());
INSERT INTO room.call_view (id, seat_id, track_id, quality, opened_at, closed_at) VALUES ('{new:view}', '{new:seat}', '{new:track}', 'LOW', now(), now());
INSERT INTO room.call_hidden (user_id, hidden_id, created_at) VALUES ('{me}', '{them}', now());
INSERT INTO room.call_lock (user_id, locked_by, created_at) VALUES ('{new:locked-by-me}', '{me}', now());
INSERT INTO room.room_message (id, room_id, user_id, content, created_at, client_id, reply_to_id) VALUES
  ('{new:message-there}', '{their:room}', '{me}', 'Hi from {key}', now(), '{new:message-there}', '{their:message}'),
  ('{new:old-message-there}', '{their:closed-room}', '{me}', 'Hi from {key}', now(), '{new:old-message-there}', NULL);
INSERT INTO room.message_reaction (message_id, user_id, kind, created_at) VALUES ('{their:message}', '{me}', 'LIKE', now());
INSERT INTO room.plan_reminder (plan_id, user_id, created_at) VALUES ('{their:plan}', '{me}', now());
INSERT INTO room.plan_score (plan_id, starts_at, user_id, attempt_id, created_at) VALUES ('{their:plan}', now(), '{me}', '{id:attempt}', now());
INSERT INTO room.study_plan (id, room_id, created_by, title, repeats, first_at, zone, minutes, starts_at, ends_at, created_at, updated_at)
VALUES ('{new:plan-there}', '{their:room}', '{me}', 'Plan', 'NONE', now(), 'Asia/Ho_Chi_Minh', 60, now(), now() + interval '1 hour', now(), now());
INSERT INTO room.study_session (id, user_id, room_id, status, started_at, ended_at, last_seen_at, last_active_at, focus_seconds) VALUES ('{new:studied-there}', '{me}', '{their:closed-room}', 'ENDED', now(), now(), now(), now(), 60);
INSERT INTO room.study_task (id, user_id, title, created_at, updated_at, day, room_id) VALUES ('{new:task-there}', '{me}', 'Task {key}', now(), now(), current_date, '{their:closed-room}');
INSERT INTO room.room_ban (room_id, user_id, created_at) VALUES ('{their:closed-room}', '{me}', now());
INSERT INTO room.room_invite (room_id, user_id, invited_by, created_at, expires_at) VALUES ('{id:room}', '{them}', '{me}', now(), now() + interval '1 day');
INSERT INTO room.room_report (id, kind, room_id, user_id, message_id, message_text, reporter_id, reason, note, status, handled_by, handled_at, created_at, updated_at) VALUES
  ('{new:room-report-open}', 'USER', '{their:room}', '{them}', NULL, NULL, '{me}', 'SPAM', 'Note of {key}', 'OPEN', NULL, NULL, now(), now()),
  ('{new:room-report-closed}', 'ROOM', '{their:room}', NULL, NULL, NULL, '{me}', 'SPAM', 'Note of {key}', 'DISMISSED', '{me}', now(), now(), now()),
  ('{new:about-me}', 'MESSAGE', '{their:room}', '{me}', '{new:message-there}', 'Hi from {key}', '{them}', 'SPAM', NULL, 'OPEN', NULL, NULL, now(), now());
