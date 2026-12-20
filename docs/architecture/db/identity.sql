-- Module identity — schema "identity". Đăng nhập/phiên do Better Auth (schema riêng của service auth).
CREATE TABLE identity.user_account (
  id            uuid PRIMARY KEY,
  auth_user_id  text NOT NULL UNIQUE,         -- id người dùng bên Better Auth
  email         text NOT NULL UNIQUE,
  display_name  text NOT NULL,
  avatar_key    text,
  status        text NOT NULL,                -- ACTIVE | SUSPENDED | DELETED
  created_at    timestamptz NOT NULL,
  updated_at    timestamptz NOT NULL,
  deleted_at    timestamptz
);

CREATE TABLE identity.learner_profile (
  user_id             uuid PRIMARY KEY REFERENCES identity.user_account(id),
  target_exam         text NOT NULL,          -- VSTEP | IELTS
  target_level        text NOT NULL,          -- B1 | B2 | C1 | band
  exam_date           date,
  ui_locale           text NOT NULL,          -- vi | en
  explanation_locale  text NOT NULL,          -- vi | en
  timezone            text NOT NULL,
  created_at          timestamptz NOT NULL,
  updated_at          timestamptz NOT NULL
);

CREATE TABLE identity.role (
  id          uuid PRIMARY KEY,
  code        text NOT NULL UNIQUE,           -- ADMIN | CONTENT_REVIEWER | USER
  name        text NOT NULL,
  created_at  timestamptz NOT NULL
);

CREATE TABLE identity.permission (
  id           uuid PRIMARY KEY,
  code         text NOT NULL UNIQUE,          -- content:publish, content:review, user:manage ...
  description  text,
  created_at   timestamptz NOT NULL
);

CREATE TABLE identity.role_permission (
  role_id        uuid NOT NULL REFERENCES identity.role(id),
  permission_id  uuid NOT NULL REFERENCES identity.permission(id),
  created_at     timestamptz NOT NULL,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE identity.user_role (
  user_id     uuid NOT NULL REFERENCES identity.user_account(id),
  role_id     uuid NOT NULL REFERENCES identity.role(id),
  granted_by  uuid,
  granted_at  timestamptz NOT NULL,
  PRIMARY KEY (user_id, role_id)
);
