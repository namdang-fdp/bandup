-- BAND-76: the faces of the speaking room. The files are in object storage, never in Git.

CREATE TABLE practice.examiner (
  id uuid NOT NULL,
  owner_id uuid NOT NULL,
  name text NOT NULL,
  -- An Azure neural voice.
  voice text NOT NULL,
  -- Everybody may choose it.
  shared boolean NOT NULL,
  status text NOT NULL,
  -- What the owner uploaded. Gone once it is converted.
  source_key text,
  -- The VRM file that the room draws.
  model_key text,
  model_bytes bigint,
  -- A short code, never content.
  error text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_examiner PRIMARY KEY (id),
  CONSTRAINT ck_examiner_status CHECK (status IN ('CONVERTING', 'READY', 'FAILED')),
  CONSTRAINT ck_examiner_ready CHECK ((status = 'READY') = (model_key IS NOT NULL)),
  CONSTRAINT ck_examiner_model_bytes CHECK ((model_key IS NULL) = (model_bytes IS NULL) AND model_bytes > 0),
  CONSTRAINT ck_examiner_failed CHECK ((status = 'FAILED') = (error IS NOT NULL)),
  CONSTRAINT ck_examiner_shared CHECK (NOT shared OR status = 'READY')
);

CREATE INDEX ix_examiner_owner_id ON practice.examiner (owner_id);
CREATE INDEX ix_examiner_shared ON practice.examiner (id) WHERE shared;

ALTER TABLE practice.speaking_session
  ADD CONSTRAINT fk_speaking_session_examiner_id FOREIGN KEY (examiner_id) REFERENCES practice.examiner (id) ON DELETE SET NULL;

CREATE INDEX ix_speaking_session_examiner_id ON practice.speaking_session (examiner_id);
