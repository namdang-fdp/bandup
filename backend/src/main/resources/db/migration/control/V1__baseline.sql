-- What an administrator decided for the whole site (BAND-104, ADR-017).
-- Only user ids are kept here; this schema knows no other module.

CREATE TABLE control.feature (
  code text NOT NULL,
  level text NOT NULL,
  updated_by uuid,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_feature PRIMARY KEY (code),
  CONSTRAINT ck_feature_level
    CHECK (level IN ('OFF', 'CHOSEN', 'EVERYONE'))
);

CREATE TABLE control.feature_person (
  id uuid NOT NULL,
  feature_code text NOT NULL,
  user_id uuid NOT NULL,
  ends_at timestamptz,
  note text,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_feature_person PRIMARY KEY (id),
  CONSTRAINT uq_feature_person UNIQUE (feature_code, user_id),
  CONSTRAINT fk_feature_person_feature
    FOREIGN KEY (feature_code) REFERENCES control.feature (code)
);

CREATE INDEX ix_feature_person_user ON control.feature_person (user_id);

-- An empty amount means no limit.
CREATE TABLE control.setting (
  code text NOT NULL,
  amount numeric(14, 2),
  updated_by uuid,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_setting PRIMARY KEY (code)
);

CREATE TABLE control.announcement (
  id uuid NOT NULL,
  text text NOT NULL,
  text_en text,
  ends_at timestamptz,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_announcement PRIMARY KEY (id)
);

CREATE TABLE control.admin_action (
  id uuid NOT NULL,
  actor_id uuid NOT NULL,
  action text NOT NULL,
  target_id uuid,
  detail text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_admin_action PRIMARY KEY (id)
);

CREATE INDEX ix_admin_action_created ON control.admin_action (created_at DESC);
CREATE INDEX ix_admin_action_target ON control.admin_action (target_id, created_at DESC);
