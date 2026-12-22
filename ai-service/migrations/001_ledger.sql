-- BAND-16: AI cost ledger. No foreign key leaves this schema; user_id is identity.app_user.id.
-- Rows of ai_cost.price are never edited: a new price is a new row in a new migration.

CREATE TABLE ai_cost.price (
  id uuid NOT NULL,
  provider text NOT NULL,
  model text NOT NULL,
  unit text NOT NULL,
  input_per_million numeric(14, 6) NOT NULL,
  output_per_million numeric(14, 6) NOT NULL,
  currency text NOT NULL,
  effective_from timestamptz NOT NULL,
  CONSTRAINT pk_price PRIMARY KEY (id),
  CONSTRAINT uq_price_provider_model_effective_from UNIQUE (provider, model, effective_from),
  CONSTRAINT ck_price_unit CHECK (unit IN ('TOKEN', 'SECOND', 'CHARACTER')),
  CONSTRAINT ck_price_currency CHECK (currency = 'USD'),
  CONSTRAINT ck_price_amounts CHECK (input_per_million >= 0 AND output_per_million >= 0)
);

CREATE TABLE ai_cost.operation (
  request_id uuid NOT NULL,
  user_id uuid NOT NULL,
  feature text NOT NULL,
  fingerprint text NOT NULL,
  status text NOT NULL,
  failure_reason text,
  result jsonb,
  lease_until timestamptz,
  created_at timestamptz NOT NULL,
  finished_at timestamptz,
  CONSTRAINT pk_operation PRIMARY KEY (request_id),
  CONSTRAINT ck_operation_status CHECK (status IN ('RUNNING', 'RETRYABLE', 'SUCCEEDED', 'FAILED')),
  CONSTRAINT ck_operation_failure_reason CHECK (failure_reason IN ('REJECTED', 'ATTEMPTS_EXHAUSTED')),
  CONSTRAINT ck_operation_failure CHECK ((status = 'FAILED') = (failure_reason IS NOT NULL)),
  CONSTRAINT ck_operation_lease CHECK ((status = 'RUNNING') = (lease_until IS NOT NULL)),
  CONSTRAINT ck_operation_result CHECK (result IS NULL OR status = 'SUCCEEDED'),
  CONSTRAINT ck_operation_finished CHECK ((status IN ('SUCCEEDED', 'FAILED')) = (finished_at IS NOT NULL))
);

CREATE INDEX ix_operation_stored_result ON ai_cost.operation (finished_at) WHERE result IS NOT NULL;

CREATE TABLE ai_cost.attempt (
  request_id uuid NOT NULL,
  step text NOT NULL,
  attempt int NOT NULL,
  price_id uuid NOT NULL,
  status text NOT NULL,
  max_cost numeric(14, 8) NOT NULL,
  cost numeric(14, 8),
  input_quantity bigint,
  output_quantity bigint,
  error_code text,
  started_at timestamptz NOT NULL,
  finished_at timestamptz,
  CONSTRAINT pk_attempt PRIMARY KEY (request_id, step, attempt),
  CONSTRAINT fk_attempt_request_id FOREIGN KEY (request_id) REFERENCES ai_cost.operation (request_id),
  CONSTRAINT fk_attempt_price_id FOREIGN KEY (price_id) REFERENCES ai_cost.price (id),
  CONSTRAINT ck_attempt_status CHECK (status IN ('STARTED', 'SUCCEEDED', 'INVALID_OUTPUT', 'FAILED', 'UNKNOWN')),
  CONSTRAINT ck_attempt_amounts CHECK (
    attempt > 0 AND max_cost >= 0 AND cost >= 0 AND input_quantity >= 0 AND output_quantity >= 0
  ),
  -- A null cost means "not known": totals count max_cost instead.
  CONSTRAINT ck_attempt_free_failure CHECK (status <> 'FAILED' OR (cost IS NOT NULL AND cost = 0)),
  CONSTRAINT ck_attempt_unknown_cost CHECK (status NOT IN ('STARTED', 'UNKNOWN') OR cost IS NULL),
  CONSTRAINT ck_attempt_finished CHECK ((status = 'STARTED') = (finished_at IS NULL))
);

CREATE INDEX ix_attempt_price_id ON ai_cost.attempt (price_id);
CREATE INDEX ix_attempt_started_at ON ai_cost.attempt (started_at);

-- Invented prices, so tests and the smoke run exercise the cost arithmetic.
INSERT INTO ai_cost.price (
  id,
  provider,
  model,
  unit,
  input_per_million,
  output_per_million,
  currency,
  effective_from
)
VALUES
  ('019b4000-0000-7000-8000-000000000001', 'fake', 'primary', 'TOKEN', 1, 2, 'USD', '2026-01-01T00:00:00Z'),
  ('019b4000-0000-7000-8000-000000000002', 'fake', 'fallback', 'TOKEN', 3, 4, 'USD', '2026-01-01T00:00:00Z');
