-- BAND-12 V1 baseline for schema "identity". Source: docs/architecture/db/identity.sql (BAND-6 design).
-- Rules: no cross-schema foreign keys, text + CHECK instead of enums, every in-schema FK is indexed.

CREATE TABLE identity.app_user (
  id uuid NOT NULL,
  auth_user_id text NOT NULL,
  display_name text NOT NULL,
  avatar_key text,
  status text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  deleted_at timestamptz,
  CONSTRAINT pk_app_user PRIMARY KEY (id),
  CONSTRAINT uq_app_user_auth_user_id UNIQUE (auth_user_id),
  CONSTRAINT ck_app_user_status CHECK (status IN ('ACTIVE', 'SUSPENDED', 'DELETED'))
);

CREATE TABLE identity.learner_profile (
  user_id uuid NOT NULL,
  target_exam text NOT NULL,
  target_level text NOT NULL,
  exam_date date,
  ui_locale text NOT NULL,
  explanation_locale text NOT NULL,
  timezone text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_learner_profile PRIMARY KEY (user_id),
  CONSTRAINT fk_learner_profile_user_id FOREIGN KEY (user_id) REFERENCES identity.app_user (id),
  CONSTRAINT ck_learner_profile_target_exam CHECK (target_exam IN ('VSTEP', 'IELTS')),
  CONSTRAINT ck_learner_profile_ui_locale CHECK (ui_locale IN ('vi', 'en')),
  CONSTRAINT ck_learner_profile_explanation_locale CHECK (explanation_locale IN ('vi', 'en'))
);

CREATE TABLE identity.role (
  id uuid NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_role PRIMARY KEY (id),
  CONSTRAINT uq_role_code UNIQUE (code)
);

CREATE TABLE identity.permission (
  id uuid NOT NULL,
  code text NOT NULL,
  description text,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_permission PRIMARY KEY (id),
  CONSTRAINT uq_permission_code UNIQUE (code)
);

CREATE TABLE identity.role_permission (
  role_id uuid NOT NULL,
  permission_id uuid NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_role_permission PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_role_permission_role_id FOREIGN KEY (role_id) REFERENCES identity.role (id),
  CONSTRAINT fk_role_permission_permission_id FOREIGN KEY (permission_id) REFERENCES identity.permission (id)
);

CREATE INDEX ix_role_permission_permission_id ON identity.role_permission (permission_id);

CREATE TABLE identity.user_role (
  user_id uuid NOT NULL,
  role_id uuid NOT NULL,
  granted_by uuid,
  granted_at timestamptz NOT NULL,
  CONSTRAINT pk_user_role PRIMARY KEY (user_id, role_id),
  CONSTRAINT fk_user_role_user_id FOREIGN KEY (user_id) REFERENCES identity.app_user (id),
  CONSTRAINT fk_user_role_role_id FOREIGN KEY (role_id) REFERENCES identity.role (id)
);

CREATE INDEX ix_user_role_role_id ON identity.user_role (role_id);
