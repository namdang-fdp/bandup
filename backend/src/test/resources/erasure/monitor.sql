INSERT INTO monitor.failure (id, request_id, method, route, user_id, kind, place, failed_at) VALUES ('{id:failure}', 'req-{key}', 'GET', '/api/v1/x', '{me}', 'Error', 'Place', now());
INSERT INTO monitor.user_day (day, user_id, seconds, seen_at) VALUES (current_date, '{me}', 30, now());
INSERT INTO monitor.visit (id, user_id, page, started_at, seen_at) VALUES ('{id:visit}', '{me}', '/home', now(), now());
INSERT INTO monitor.day_total (day, people, visits, seconds, calls, failed) VALUES ('2026-11-02', 2, 2, 60, 9, 1) ON CONFLICT DO NOTHING;
