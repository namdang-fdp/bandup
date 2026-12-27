-- What the running site looks like (BAND-104, ADR-017).
-- No learner content, address, email or full path is kept here: pages and routes are patterns.

-- One row per hour and route. The last columns count calls by how long they took.
CREATE TABLE monitor.route_hour (
  hour timestamptz NOT NULL,
  method text NOT NULL,
  route text NOT NULL,
  calls bigint NOT NULL,
  refused bigint NOT NULL,
  failed bigint NOT NULL,
  total_ms bigint NOT NULL,
  max_ms bigint NOT NULL,
  under_100 bigint NOT NULL,
  under_300 bigint NOT NULL,
  under_1000 bigint NOT NULL,
  under_3000 bigint NOT NULL,
  under_10000 bigint NOT NULL,
  slower bigint NOT NULL,
  CONSTRAINT pk_route_hour PRIMARY KEY (hour, method, route)
);

-- One stay on one page.
CREATE TABLE monitor.visit (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  page text NOT NULL,
  started_at timestamptz NOT NULL,
  seen_at timestamptz NOT NULL,
  CONSTRAINT pk_visit PRIMARY KEY (id)
);

CREATE INDEX ix_visit_user ON monitor.visit (user_id, started_at DESC);
CREATE INDEX ix_visit_started ON monitor.visit (started_at);
CREATE INDEX ix_visit_seen ON monitor.visit (seen_at);

-- Days are those of Vietnam.
CREATE TABLE monitor.user_day (
  day date NOT NULL,
  user_id uuid NOT NULL,
  seconds int NOT NULL,
  seen_at timestamptz NOT NULL,
  CONSTRAINT pk_user_day PRIMARY KEY (day, user_id)
);

CREATE INDEX ix_user_day_user ON monitor.user_day (user_id, day);

-- Belongs to nobody, so it stays.
CREATE TABLE monitor.day_total (
  day date NOT NULL,
  people int NOT NULL,
  visits int NOT NULL,
  seconds bigint NOT NULL,
  calls bigint NOT NULL,
  failed bigint NOT NULL,
  CONSTRAINT pk_day_total PRIMARY KEY (day)
);

-- place: the lines of our own code, without the message, which could quote what somebody wrote.
CREATE TABLE monitor.failure (
  id uuid NOT NULL,
  request_id text NOT NULL,
  method text NOT NULL,
  route text NOT NULL,
  user_id uuid,
  kind text NOT NULL,
  place text NOT NULL,
  failed_at timestamptz NOT NULL,
  CONSTRAINT pk_failure PRIMARY KEY (id)
);

CREATE INDEX ix_failure_failed_at ON monitor.failure (failed_at DESC);
CREATE INDEX ix_failure_request ON monitor.failure (request_id);

CREATE TABLE monitor.alert (
  id uuid NOT NULL,
  kind text NOT NULL,
  subject text NOT NULL,
  detail text,
  opened_at timestamptz NOT NULL,
  closed_at timestamptz,
  told_at timestamptz,
  CONSTRAINT pk_alert PRIMARY KEY (id)
);

-- One at a time for each thing that can go wrong.
CREATE UNIQUE INDEX uq_alert_open ON monitor.alert (kind, subject) WHERE closed_at IS NULL;
CREATE INDEX ix_alert_opened ON monitor.alert (opened_at DESC);
