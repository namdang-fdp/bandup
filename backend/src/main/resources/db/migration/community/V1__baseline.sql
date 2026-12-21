-- BAND-12 V1 baseline for schema "community". Source: docs/architecture/db/community.sql (BAND-6 design).
-- Rules: no cross-schema foreign keys, text + CHECK instead of enums, every in-schema FK is indexed.

CREATE TABLE community.post (
  id uuid NOT NULL,
  author_id uuid NOT NULL,
  title text NOT NULL,
  slug text NOT NULL,
  content jsonb NOT NULL,
  cover_key text,
  status text NOT NULL,
  view_count bigint NOT NULL,
  published_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_post PRIMARY KEY (id),
  CONSTRAINT uq_post_slug UNIQUE (slug),
  CONSTRAINT ck_post_status CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
  CONSTRAINT ck_post_view_count CHECK (view_count >= 0)
);

CREATE TABLE community.tag (
  id uuid NOT NULL,
  name text NOT NULL,
  slug text NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_tag PRIMARY KEY (id),
  CONSTRAINT uq_tag_name UNIQUE (name),
  CONSTRAINT uq_tag_slug UNIQUE (slug)
);

CREATE TABLE community.post_tag (
  post_id uuid NOT NULL,
  tag_id uuid NOT NULL,
  CONSTRAINT pk_post_tag PRIMARY KEY (post_id, tag_id),
  CONSTRAINT fk_post_tag_post_id FOREIGN KEY (post_id) REFERENCES community.post (id),
  CONSTRAINT fk_post_tag_tag_id FOREIGN KEY (tag_id) REFERENCES community.tag (id)
);

CREATE INDEX ix_post_tag_tag_id ON community.post_tag (tag_id);

CREATE TABLE community.post_reaction (
  id uuid NOT NULL,
  post_id uuid NOT NULL,
  user_id uuid NOT NULL,
  type text NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_post_reaction PRIMARY KEY (id),
  CONSTRAINT uq_post_reaction_user UNIQUE (post_id, user_id),
  CONSTRAINT fk_post_reaction_post_id FOREIGN KEY (post_id) REFERENCES community.post (id),
  CONSTRAINT ck_post_reaction_type CHECK (type IN ('LIKE', 'LOVE', 'INSIGHTFUL'))
);

CREATE TABLE community.comment (
  id uuid NOT NULL,
  post_id uuid,
  test_id uuid,
  parent_comment_id uuid,
  author_id uuid NOT NULL,
  content text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  deleted_at timestamptz,
  CONSTRAINT pk_comment PRIMARY KEY (id),
  CONSTRAINT fk_comment_post_id FOREIGN KEY (post_id) REFERENCES community.post (id),
  CONSTRAINT fk_comment_parent_comment_id FOREIGN KEY (parent_comment_id) REFERENCES community.comment (id),
  CONSTRAINT ck_comment_target CHECK (num_nonnulls(post_id, test_id) = 1)
);

CREATE INDEX ix_comment_post_id ON community.comment (post_id);
CREATE INDEX ix_comment_parent_comment_id ON community.comment (parent_comment_id);

CREATE TABLE community.friendship (
  id uuid NOT NULL,
  requester_id uuid NOT NULL,
  addressee_id uuid NOT NULL,
  status text NOT NULL,
  requested_at timestamptz NOT NULL,
  responded_at timestamptz,
  CONSTRAINT pk_friendship PRIMARY KEY (id),
  CONSTRAINT ck_friendship_status CHECK (status IN ('PENDING', 'ACCEPTED', 'DECLINED', 'BLOCKED')),
  CONSTRAINT ck_friendship_not_self CHECK (requester_id <> addressee_id)
);

-- One friendship row per unordered pair, regardless of who asked.
CREATE UNIQUE INDEX uq_friendship_pair ON community.friendship (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));
