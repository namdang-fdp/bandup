-- BAND-133: which of the two sides serves. The deploy tool writes it, both backends and both AI
-- services read it.

CREATE TABLE deployment (
  id int NOT NULL,
  -- Null until the first switch: the single stack from before has no side.
  serving text,
  -- The side whose clocks and jobs run. The old side lets go before the new one starts.
  working text,
  changed_at timestamptz NOT NULL,
  CONSTRAINT pk_deployment PRIMARY KEY (id),
  CONSTRAINT ck_deployment_one CHECK (id = 1),
  CONSTRAINT ck_deployment_serving CHECK (serving IN ('a', 'b')),
  CONSTRAINT ck_deployment_working CHECK (working IN ('a', 'b'))
);
INSERT INTO deployment (id, changed_at) VALUES (1, now());

-- The AI service has a role of its own, which sees nothing else of this schema.
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'bandup_ai') THEN
    GRANT USAGE ON SCHEMA platform TO bandup_ai;
    GRANT SELECT ON platform.deployment TO bandup_ai;
  END IF;
END $$;
