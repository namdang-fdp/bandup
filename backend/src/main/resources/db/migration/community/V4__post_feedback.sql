-- BAND-29: reactions, saved articles, views, and comments below articles and tests.

ALTER TABLE community.post_reaction
  DROP CONSTRAINT fk_post_reaction_post_id,
  ADD CONSTRAINT fk_post_reaction_post_id
    FOREIGN KEY (post_id) REFERENCES community.post (id) ON DELETE CASCADE;

CREATE TABLE community.saved_post (
  user_id uuid NOT NULL,
  post_id uuid NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_saved_post PRIMARY KEY (user_id, post_id),
  CONSTRAINT fk_saved_post_post_id FOREIGN KEY (post_id) REFERENCES community.post (id) ON DELETE CASCADE
);

CREATE INDEX ix_saved_post_post_id ON community.saved_post (post_id);

-- The secret of one day. Without it nobody can tell who a row of post_view was, so it goes when the
-- day is over and takes those rows along.
CREATE TABLE community.post_view_key (
  day date NOT NULL,
  secret bytea NOT NULL,
  CONSTRAINT pk_post_view_key PRIMARY KEY (day)
);

CREATE TABLE community.post_view (
  post_id uuid NOT NULL,
  day date NOT NULL,
  viewer text NOT NULL,
  CONSTRAINT pk_post_view PRIMARY KEY (post_id, day, viewer),
  CONSTRAINT fk_post_view_post_id FOREIGN KEY (post_id) REFERENCES community.post (id) ON DELETE CASCADE,
  CONSTRAINT fk_post_view_day FOREIGN KEY (day) REFERENCES community.post_view_key (day) ON DELETE CASCADE
);

CREATE INDEX ix_post_view_day ON community.post_view (day);

CREATE TABLE community.post_day_view (
  post_id uuid NOT NULL,
  day date NOT NULL,
  views int NOT NULL,
  CONSTRAINT pk_post_day_view PRIMARY KEY (post_id, day),
  CONSTRAINT fk_post_day_view_post_id FOREIGN KEY (post_id) REFERENCES community.post (id) ON DELETE CASCADE,
  CONSTRAINT ck_post_day_view_views CHECK (views > 0)
);

-- A comment below a test belongs to one part of it: whoever submitted only that part must not read
-- about the others.
ALTER TABLE community.comment
  DROP CONSTRAINT fk_comment_post_id,
  ADD CONSTRAINT fk_comment_post_id
    FOREIGN KEY (post_id) REFERENCES community.post (id) ON DELETE CASCADE,
  ADD COLUMN part_code text,
  ADD COLUMN edited_at timestamptz,
  ADD COLUMN hidden_at timestamptz,
  ADD CONSTRAINT ck_comment_part_code CHECK ((test_id IS NULL) = (part_code IS NULL)),
  ADD CONSTRAINT ck_comment_deleted CHECK (deleted_at IS NULL OR content = '');

CREATE INDEX ix_comment_test_id ON community.comment (test_id);
