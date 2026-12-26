-- BAND-29: articles. post is what the author works on; post_publication is what everyone reads.
-- Nothing ever wrote to post, so its columns change without copying data.

ALTER TABLE community.post
  DROP CONSTRAINT ck_post_status,
  DROP COLUMN cover_key,
  DROP COLUMN published_at,
  ALTER COLUMN slug DROP NOT NULL,
  ALTER COLUMN view_count SET DEFAULT 0,
  ADD COLUMN visibility text NOT NULL,
  ADD COLUMN tag_ids uuid[] NOT NULL,
  ADD COLUMN cover_image_id uuid,
  ADD COLUMN edit_version int NOT NULL,
  ADD COLUMN first_published_at timestamptz,
  ADD COLUMN featured_at timestamptz,
  ADD COLUMN comments_locked boolean NOT NULL,
  ADD CONSTRAINT ck_post_status CHECK (status IN ('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'REMOVED')),
  ADD CONSTRAINT ck_post_visibility CHECK (visibility IN ('EVERYONE', 'ONLY_ME')),
  ADD CONSTRAINT ck_post_published CHECK (status <> 'PUBLISHED' OR visibility = 'EVERYONE');

CREATE INDEX ix_post_author_id ON community.post (author_id);

-- A row exists only while the article is public. Whatever is not public is not here.
CREATE TABLE community.post_publication (
  post_id uuid NOT NULL,
  author_id uuid NOT NULL,
  title text NOT NULL,
  excerpt text NOT NULL,
  content jsonb NOT NULL,
  image_ids uuid[] NOT NULL,
  cover_image_id uuid,
  reading_minutes int NOT NULL,
  -- Title, tags and text without accents, in small letters.
  search_text text NOT NULL,
  published_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_post_publication PRIMARY KEY (post_id),
  CONSTRAINT fk_post_publication_post_id FOREIGN KEY (post_id) REFERENCES community.post (id) ON DELETE CASCADE,
  CONSTRAINT ck_post_publication_reading_minutes CHECK (reading_minutes > 0)
);

CREATE INDEX ix_post_publication_published_at ON community.post_publication (published_at DESC);
CREATE INDEX ix_post_publication_author_id ON community.post_publication (author_id);

-- Every address an article ever had. post.slug is the current one.
CREATE TABLE community.post_slug (
  slug text NOT NULL,
  post_id uuid NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_post_slug PRIMARY KEY (slug),
  CONSTRAINT fk_post_slug_post_id FOREIGN KEY (post_id) REFERENCES community.post (id) ON DELETE CASCADE
);

CREATE INDEX ix_post_slug_post_id ON community.post_slug (post_id);

CREATE TABLE community.post_review (
  id uuid NOT NULL,
  post_id uuid NOT NULL,
  action text NOT NULL,
  actor_id uuid NOT NULL,
  note text,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_post_review PRIMARY KEY (id),
  CONSTRAINT fk_post_review_post_id FOREIGN KEY (post_id) REFERENCES community.post (id) ON DELETE CASCADE,
  CONSTRAINT ck_post_review_action
    CHECK (action IN ('SUBMIT', 'WITHDRAW', 'RETURN', 'PUBLISH', 'UNPUBLISH', 'REMOVE')),
  CONSTRAINT ck_post_review_note CHECK (action NOT IN ('RETURN', 'REMOVE') OR note IS NOT NULL)
);

CREATE INDEX ix_post_review_post_id ON community.post_review (post_id);

CREATE TABLE community.post_image (
  id uuid NOT NULL,
  post_id uuid NOT NULL,
  object_key text NOT NULL,
  width int NOT NULL,
  height int NOT NULL,
  size_bytes bigint NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_post_image PRIMARY KEY (id),
  CONSTRAINT fk_post_image_post_id FOREIGN KEY (post_id) REFERENCES community.post (id) ON DELETE CASCADE,
  CONSTRAINT ck_post_image_size CHECK (width > 0 AND height > 0 AND size_bytes > 0)
);

CREATE INDEX ix_post_image_post_id ON community.post_image (post_id);

-- From now on the tags of the public version. The author's choice is post.tag_ids.
ALTER TABLE community.post_tag
  DROP CONSTRAINT fk_post_tag_post_id,
  DROP CONSTRAINT fk_post_tag_tag_id,
  ADD CONSTRAINT fk_post_tag_post_id
    FOREIGN KEY (post_id) REFERENCES community.post_publication (post_id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_post_tag_tag_id
    FOREIGN KEY (tag_id) REFERENCES community.tag (id) ON DELETE CASCADE;

INSERT INTO community.tag (id, name, slug, created_at) VALUES
  ('00000000-0000-7000-8000-000000000901', 'Kinh nghiệm thi', 'kinh-nghiem-thi', now()),
  ('00000000-0000-7000-8000-000000000902', 'VSTEP', 'vstep', now()),
  ('00000000-0000-7000-8000-000000000903', 'IELTS', 'ielts', now()),
  ('00000000-0000-7000-8000-000000000904', 'Listening', 'listening', now()),
  ('00000000-0000-7000-8000-000000000905', 'Reading', 'reading', now()),
  ('00000000-0000-7000-8000-000000000906', 'Writing', 'writing', now()),
  ('00000000-0000-7000-8000-000000000907', 'Speaking', 'speaking', now()),
  ('00000000-0000-7000-8000-000000000908', 'Từ vựng', 'tu-vung', now());
