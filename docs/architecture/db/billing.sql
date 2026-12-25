-- Module billing — schema "billing".
CREATE TABLE billing.plan (
  id          uuid PRIMARY KEY,
  code        text NOT NULL UNIQUE,           -- FREE | PRO_LITE | PRO | PRO_MAX | PRO_LIFETIME
  name        text NOT NULL,
  price_vnd   bigint NOT NULL,
  period      text NOT NULL,                  -- MONTH | YEAR | LIFETIME
  is_active   boolean NOT NULL,               -- đang bán; gói giá 0 không bao giờ bán
  created_at  timestamptz NOT NULL,
  updated_at  timestamptz NOT NULL
);

CREATE TABLE billing.plan_feature (
  id             uuid PRIMARY KEY,
  plan_id        uuid NOT NULL REFERENCES billing.plan(id),
  feature_code   text NOT NULL,               -- AI_WRITING_GRADING | AI_SPEAKING_LIVE | AI_SPEAKING_TRIAL
  quota          int NOT NULL,                -- không gói nào vô hạn
  quota_period   text NOT NULL,               -- MONTH | ONCE
  created_at     timestamptz NOT NULL
);

CREATE TABLE billing.subscription (
  id                uuid PRIMARY KEY,
  user_id           uuid NOT NULL,
  plan_id           uuid NOT NULL REFERENCES billing.plan(id),
  payment_order_id  uuid REFERENCES billing.payment_order(id),
  status            text NOT NULL,            -- ACTIVE | EXPIRED | CANCELLED
  source            text NOT NULL,            -- MANUAL_GRANT | PAYMENT
  starts_at         timestamptz NOT NULL,
  ends_at           timestamptz,              -- null = trọn đời
  created_at        timestamptz NOT NULL,
  updated_at        timestamptz NOT NULL
);

CREATE TABLE billing.payment_order (
  id            uuid PRIMARY KEY,
  user_id       uuid NOT NULL,
  plan_id       uuid NOT NULL REFERENCES billing.plan(id),
  provider      text NOT NULL,                -- PAYOS
  order_code    bigint NOT NULL UNIQUE,
  amount_vnd    bigint NOT NULL,
  status        text NOT NULL,                -- PENDING | PAID | CANCELLED | EXPIRED | FAILED | REFUNDED
  checkout_url  text,
  expires_at    timestamptz NOT NULL,
  paid_at       timestamptz,
  refunded_at   timestamptz,
  created_at    timestamptz NOT NULL,
  updated_at    timestamptz NOT NULL
);

CREATE TABLE billing.payment_webhook_event (
  id                 uuid PRIMARY KEY,
  payment_order_id   uuid REFERENCES billing.payment_order(id),
  provider           text NOT NULL,
  provider_event_id  text NOT NULL UNIQUE,
  payload            jsonb NOT NULL,
  signature_valid    boolean NOT NULL,
  received_at        timestamptz NOT NULL,
  processed_at       timestamptz
);

CREATE TABLE billing.feature_usage (
  id            uuid PRIMARY KEY,
  user_id       uuid NOT NULL,
  feature_code  text NOT NULL,
  period_start  timestamptz NOT NULL,         -- đầu tháng hạn mức; epoch nếu quota_period = ONCE
  used_count    int NOT NULL,                 -- gồm cả lượt đang giữ
  updated_at    timestamptz NOT NULL
);

CREATE TABLE billing.feature_hold (
  request_id    uuid PRIMARY KEY,             -- do bên gọi tạo, gọi lại không trừ thêm
  user_id       uuid NOT NULL,
  feature_code  text NOT NULL,
  period_start  timestamptz NOT NULL,         -- dòng feature_usage đã trừ
  status        text NOT NULL,                -- HELD | COMMITTED | RELEASED
  created_at    timestamptz NOT NULL,
  updated_at    timestamptz NOT NULL
);

CREATE TABLE billing.free_ai_claim (
  user_id      uuid PRIMARY KEY,
  google_hash  text NOT NULL UNIQUE,          -- mỗi tài khoản Google nhận một lần
  created_at   timestamptz NOT NULL
);

CREATE TABLE billing.free_ai_day (
  day           date NOT NULL,                -- theo giờ Việt Nam
  feature_code  text NOT NULL,
  used_count    int NOT NULL,                 -- mọi tài khoản miễn phí cộng lại
  PRIMARY KEY (day, feature_code)
);

CREATE TABLE billing.plan_notice (
  id               uuid PRIMARY KEY,
  subscription_id  uuid NOT NULL REFERENCES billing.subscription(id),
  stage            text NOT NULL,             -- THREE_DAYS | LAST_DAY
  ends_at          timestamptz NOT NULL,      -- hoàn tiền có thể đổi hạn, khi đó nhắc theo hạn mới
  created_at       timestamptz NOT NULL,
  UNIQUE (subscription_id, stage, ends_at)
);
