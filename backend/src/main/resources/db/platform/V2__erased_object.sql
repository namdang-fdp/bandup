-- BAND-79: files that still have to go after the rows that named them went. Written in the same
-- transaction as the delete, so a crash in between leaves no file behind.

CREATE TABLE erased_object (
  user_id uuid NOT NULL,
  -- The schema whose rows named the file.
  schema_name text NOT NULL,
  object_key text NOT NULL,
  CONSTRAINT pk_erased_object PRIMARY KEY (user_id, schema_name, object_key)
);
