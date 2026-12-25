-- BAND-92: what other learners may see. Nobody is visible until they choose to be.

ALTER TABLE identity.app_user
  ADD COLUMN handle text,
  ADD COLUMN handle_changed_at timestamptz,
  ADD COLUMN bio text,
  ADD COLUMN cover_key text,
  ADD COLUMN visible boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT uq_app_user_handle UNIQUE (handle),
  ADD CONSTRAINT ck_app_user_handle
    CHECK (handle ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(handle) BETWEEN 3 AND 30),
  ADD CONSTRAINT ck_app_user_bio CHECK (length(bio) <= 160),
  ADD CONSTRAINT ck_app_user_visible_handle CHECK (NOT visible OR handle IS NOT NULL);
