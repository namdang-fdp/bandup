-- BAND-100: tokens for scripts and agents. The token itself is shown once and never stored.
CREATE TABLE identity.api_token (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  name text NOT NULL,
  token_hash text NOT NULL,
  bulk boolean NOT NULL,
  expires_at timestamptz NOT NULL,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_api_token PRIMARY KEY (id),
  CONSTRAINT uq_api_token_hash UNIQUE (token_hash),
  CONSTRAINT fk_api_token_user_id
    FOREIGN KEY (user_id) REFERENCES identity.app_user (id) ON DELETE CASCADE
);

CREATE INDEX ix_api_token_user_id ON identity.api_token (user_id);
