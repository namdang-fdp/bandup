-- THAM CHIẾU, KHÔNG đưa vào Flyway. Schema "auth" do Better Auth (service auth) tự tạo và quản lý.
-- Nguồn: better-auth/docs concepts/database (Core Schema), kiểm tra 2026-12-21.
-- Chỉ có 4 bảng lõi (không tính bảng plugin; thêm plugin như twoFactor thì thêm bảng khi đó).
-- Tên cột mặc định của Better Auth là camelCase; nếu muốn snake_case thì map qua cấu hình `fields`.
-- Liên kết với nghiệp vụ: identity.app_user.auth_user_id = auth."user".id (liên kết logic, KHÔNG có FK).

CREATE TABLE auth."user" (
  id             text PRIMARY KEY,
  name           text NOT NULL,
  email          text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL,
  image          text,
  "createdAt"    timestamp NOT NULL,
  "updatedAt"    timestamp NOT NULL
);

CREATE TABLE auth.session (
  id            text PRIMARY KEY,
  "userId"      text NOT NULL REFERENCES auth."user"(id),   -- on delete cascade
  token         text NOT NULL UNIQUE,
  "expiresAt"   timestamp NOT NULL,
  "ipAddress"   text,
  "userAgent"   text,
  "createdAt"   timestamp NOT NULL,
  "updatedAt"   timestamp NOT NULL
);

CREATE TABLE auth.account (
  id                       text PRIMARY KEY,
  "userId"                 text NOT NULL REFERENCES auth."user"(id),   -- on delete cascade
  "accountId"              text NOT NULL,
  "providerId"             text NOT NULL,
  "accessToken"            text,
  "refreshToken"           text,
  "accessTokenExpiresAt"   timestamp,
  "refreshTokenExpiresAt"  timestamp,
  scope                    text,
  "idToken"                text,
  password                 text,
  "createdAt"              timestamp NOT NULL,
  "updatedAt"              timestamp NOT NULL
);

CREATE TABLE auth.verification (
  id           text PRIMARY KEY,
  identifier   text NOT NULL,
  value        text NOT NULL,
  "expiresAt"  timestamp NOT NULL,
  "createdAt"  timestamp NOT NULL,
  "updatedAt"  timestamp NOT NULL
);
