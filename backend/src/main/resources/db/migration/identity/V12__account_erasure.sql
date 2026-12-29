-- BAND-79: an order to delete one account and everything that belongs to it, and how far it got.
-- Ids only, never a name or an address. A finished order is kept for 100 days.

CREATE TABLE identity.account_erasure (
  id uuid NOT NULL,
  -- No foreign key: the row outlives the account.
  user_id uuid NOT NULL,
  -- Null once that administrator is deleted too, and for an order made after a restore.
  ordered_by uuid,
  status text NOT NULL,
  -- Nothing is deleted before this moment, and nothing can be taken back after it.
  starts_at timestamptz NOT NULL,
  finished_at timestamptz,
  -- The account was locked before the order, so taking the order back leaves it locked.
  was_locked boolean NOT NULL,
  -- Made again after the database came back from a backup. The person was told the first time.
  restored boolean NOT NULL,
  -- How often somebody started it again after it stopped.
  restarts int NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_account_erasure PRIMARY KEY (id),
  CONSTRAINT ck_account_erasure_status
    CHECK (status IN ('WAITING', 'RUNNING', 'FAILED', 'DONE', 'CANCELLED')),
  CONSTRAINT ck_account_erasure_finished
    CHECK ((status IN ('DONE', 'CANCELLED')) = (finished_at IS NOT NULL))
);

CREATE UNIQUE INDEX uq_account_erasure_open ON identity.account_erasure (user_id)
  WHERE status IN ('WAITING', 'RUNNING', 'FAILED');
CREATE INDEX ix_account_erasure_starts_at ON identity.account_erasure (starts_at)
  WHERE status IN ('WAITING', 'RUNNING');

CREATE TABLE identity.account_erasure_step (
  id uuid NOT NULL,
  erasure_id uuid NOT NULL,
  part text NOT NULL,
  position int NOT NULL,
  state text NOT NULL,
  -- The kind of error, never its message: that could quote what somebody wrote.
  error text,
  finished_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_account_erasure_step PRIMARY KEY (id),
  CONSTRAINT uq_account_erasure_step_part UNIQUE (erasure_id, part),
  CONSTRAINT fk_account_erasure_step_erasure_id
    FOREIGN KEY (erasure_id) REFERENCES identity.account_erasure (id) ON DELETE CASCADE,
  CONSTRAINT ck_account_erasure_step_state CHECK (state IN ('WAITING', 'DONE', 'FAILED')),
  CONSTRAINT ck_account_erasure_step_error CHECK ((state = 'FAILED') = (error IS NOT NULL)),
  CONSTRAINT ck_account_erasure_step_finished CHECK ((state = 'DONE') = (finished_at IS NOT NULL))
);
