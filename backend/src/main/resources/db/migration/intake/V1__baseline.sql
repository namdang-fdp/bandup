-- The one gate for content that people and machines send in (BAND-100, ADR-016).
-- A test or a deck lives in its own module. These tables hold who sent what, and what people decided.

CREATE TABLE intake.package (
  id uuid NOT NULL,
  sender_id uuid NOT NULL,
  sender_ref text NOT NULL,
  content_hash text NOT NULL,
  type text NOT NULL,
  title text NOT NULL,
  source_kind text,
  source_name text,
  source_url text,
  submit boolean NOT NULL,
  bulk boolean NOT NULL,
  token_id uuid NOT NULL,
  token_name text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_package PRIMARY KEY (id),
  CONSTRAINT uq_package_sender_ref UNIQUE (sender_id, sender_ref),
  CONSTRAINT ck_package_source_kind
    CHECK (source_kind IN ('OFFICIAL_SAMPLE', 'BOOK', 'COMMUNITY', 'AI_GENERATED', 'CRAWLED')),
  CONSTRAINT ck_package_source
    CHECK (NOT submit OR (source_kind IS NOT NULL AND source_name IS NOT NULL))
);

CREATE TABLE intake.item (
  id uuid NOT NULL,
  package_id uuid NOT NULL,
  order_index int NOT NULL,
  ref text NOT NULL,
  data jsonb,
  state text NOT NULL,
  checked_version int,
  solved_version int,
  findings jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_item PRIMARY KEY (id),
  CONSTRAINT uq_item_ref UNIQUE (package_id, ref),
  CONSTRAINT uq_item_order UNIQUE (package_id, order_index),
  CONSTRAINT fk_item_package_id
    FOREIGN KEY (package_id) REFERENCES intake.package (id) ON DELETE CASCADE,
  CONSTRAINT ck_item_state CHECK (state IN ('PENDING', 'CREATED', 'REJECTED')),
  CONSTRAINT ck_item_data CHECK (state <> 'PENDING' OR data IS NOT NULL)
);

CREATE INDEX ix_item_pending ON intake.item (updated_at) WHERE state = 'PENDING';

CREATE INDEX ix_item_data ON intake.item (updated_at) WHERE data IS NOT NULL;

-- Which revision of an item a reviewer opened. A sample counts only when this row exists.
CREATE TABLE intake.item_view (
  item_id uuid NOT NULL,
  reviewer_id uuid NOT NULL,
  revision uuid NOT NULL,
  viewed_at timestamptz NOT NULL,
  CONSTRAINT pk_item_view PRIMARY KEY (item_id, reviewer_id, revision),
  CONSTRAINT fk_item_view_item_id
    FOREIGN KEY (item_id) REFERENCES intake.item (id) ON DELETE CASCADE
);

CREATE TABLE intake.package_action (
  id uuid NOT NULL,
  package_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  kind text NOT NULL,
  own_allowed boolean NOT NULL,
  note text,
  items jsonb NOT NULL,
  results jsonb NOT NULL,
  status text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_package_action PRIMARY KEY (id),
  CONSTRAINT fk_package_action_package_id
    FOREIGN KEY (package_id) REFERENCES intake.package (id) ON DELETE CASCADE,
  CONSTRAINT ck_package_action_kind CHECK (kind IN ('PUBLISH', 'RETURN', 'RETRACT', 'SOLVE')),
  CONSTRAINT ck_package_action_status CHECK (status IN ('RUNNING', 'COMPLETED', 'FAILED'))
);

CREATE INDEX ix_package_action_package_id ON intake.package_action (package_id);

-- One action at a time for each package.
CREATE UNIQUE INDEX uq_package_action_running
  ON intake.package_action (package_id) WHERE status = 'RUNNING';
