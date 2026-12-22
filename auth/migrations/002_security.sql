-- BAND-13 security state: MFA, account lock, one-time challenges and the audit log.

ALTER TABLE "user"
  ADD COLUMN factor text,
  ADD COLUMN backups text,
  ADD COLUMN locked boolean NOT NULL DEFAULT false,
  ADD COLUMN revision integer NOT NULL DEFAULT 0,
  ADD COLUMN last_step bigint,
  ADD COLUMN reset_factor boolean NOT NULL DEFAULT false;

ALTER TABLE account
  ADD UNIQUE ("providerId", "accountId"),
  ADD UNIQUE ("userId", "providerId");

CREATE TABLE challenge (
  digest text PRIMARY KEY,
  purpose text NOT NULL,
  subject text NOT NULL,
  payload jsonb NOT NULL,
  expires_at timestamptz NOT NULL
);

CREATE INDEX challenge_subject ON challenge (subject);
CREATE INDEX challenge_expiry ON challenge (expires_at);

CREATE TABLE audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text,
  event_type text NOT NULL,
  outcome text NOT NULL,
  reason text,
  ip_address inet,
  user_agent varchar(256),
  provider text,
  email_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX audit_created ON audit_log (created_at);
