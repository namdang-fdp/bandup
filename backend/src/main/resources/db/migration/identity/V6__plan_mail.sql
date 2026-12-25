-- BAND-61: the mail about a plan that ends soon.

-- The key is billing's notice id, so an event that comes twice makes one mail.
CREATE TABLE identity.plan_mail (
  notice_id uuid NOT NULL,
  user_id uuid NOT NULL,
  plan_name text NOT NULL,
  ends_at timestamptz NOT NULL,
  last_day boolean NOT NULL,
  status text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_plan_mail PRIMARY KEY (notice_id),
  CONSTRAINT ck_plan_mail_status CHECK (status IN ('PENDING', 'SENT', 'SKIPPED'))
);
