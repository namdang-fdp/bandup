-- One visit of a learner to Tom, on one Vietnamese day. What was said is stored nowhere.
CREATE TABLE town.visit (
  user_id uuid NOT NULL,
  day date NOT NULL,
  -- One per line, so that a request that comes again is not counted twice.
  request_ids uuid[] NOT NULL DEFAULT '{}',
  CONSTRAINT pk_visit PRIMARY KEY (user_id, day),
  CONSTRAINT ck_visit_request_ids CHECK (cardinality(request_ids) <= 12)
);
