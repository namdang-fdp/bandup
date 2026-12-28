-- Module identity — schema "identity". Đăng nhập/phiên do Better Auth (schema riêng của service auth).
CREATE TABLE identity.app_user (
  id            uuid PRIMARY KEY,
  auth_user_id  text NOT NULL UNIQUE,         -- id người dùng bên Better Auth; email/mật khẩu/Google đều do Better Auth giữ
  display_name  text NOT NULL,
  avatar_key    text,
  status        text NOT NULL,                -- ACTIVE | SUSPENDED | DELETED
  created_at    timestamptz NOT NULL,
  updated_at    timestamptz NOT NULL,
  deleted_at    timestamptz,
  handle             text UNIQUE,             -- đường dẫn /u/{handle}, chữ thường, trống khi chưa chọn
  handle_changed_at  timestamptz,             -- trống tới lần đổi đầu tiên
  bio                text,                    -- tối đa 160 ký tự, chữ thường
  cover_key          text,
  visible            boolean NOT NULL DEFAULT false  -- người học khác có thấy trang công khai không
);

CREATE TABLE identity.learner_profile (
  user_id             uuid PRIMARY KEY REFERENCES identity.app_user(id),
  target_exam         text,                   -- VSTEP | IELTS, trống khi chưa khai
  target_level        text,                   -- B1 | B2 | C1 | band, trống cùng target_exam
  exam_date           date,
  ui_locale           text,                   -- vi | en, trống khi chưa chọn
  explanation_locale  text NOT NULL,          -- vi | en
  timezone            text NOT NULL,
  created_at          timestamptz NOT NULL,
  updated_at          timestamptz NOT NULL
);

CREATE TABLE identity.role (
  id          uuid PRIMARY KEY,
  code        text NOT NULL UNIQUE,           -- ADMIN | CONTENT_REVIEWER | USER
  name        text NOT NULL,
  created_at  timestamptz NOT NULL,
  bootstrapped_at timestamptz                 -- chỉ ở ADMIN: lúc cấp admin lần đầu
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
  user_id     uuid NOT NULL REFERENCES identity.app_user(id),
  role_id     uuid NOT NULL REFERENCES identity.role(id),
  granted_by  uuid,
  granted_at  timestamptz NOT NULL,
  PRIMARY KEY (user_id, role_id)
);

-- Thư nhắc gói sắp hết hạn (BAND-61). Khoá chính là billing.plan_notice.id.
CREATE TABLE identity.plan_mail (
  notice_id   uuid PRIMARY KEY,
  user_id     uuid NOT NULL,                  -- không FK: thiếu người nhận thì SKIPPED
  plan_name   text NOT NULL,
  ends_at     timestamptz NOT NULL,
  last_day    boolean NOT NULL,               -- true: còn dưới 24 giờ
  status      text NOT NULL,                  -- PENDING | SENT | SKIPPED
  created_at  timestamptz NOT NULL,
  updated_at  timestamptz NOT NULL
);

-- Bước của lần vào đầu đã qua và tính năng đã được giới thiệu (BAND-107).
CREATE TABLE identity.onboarding_mark (
  user_id    uuid NOT NULL REFERENCES identity.app_user(id) ON DELETE CASCADE,
  mark       text NOT NULL,                   -- GOAL | HABIT | START | PRACTICE | MOCK_EXAM | LISTENING | ...
  marked_at  timestamptz NOT NULL,            -- giữ lần đầu
  PRIMARY KEY (user_id, mark)
);
