-- Who performed an admin action (lock, unlock, recovery, revoke).

ALTER TABLE audit_log
  ADD COLUMN actor_id text;
