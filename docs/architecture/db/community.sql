-- Module community — schema "community". Refactor xong để đó, chưa phát triển thêm.
CREATE TABLE community.post (
  id            uuid PRIMARY KEY,
  author_id     uuid NOT NULL,
  title         text NOT NULL,
  slug          text NOT NULL UNIQUE,
  content       jsonb NOT NULL,
  cover_key     text,
  status        text NOT NULL,                -- DRAFT | PUBLISHED | ARCHIVED
  view_count    bigint NOT NULL,
  published_at  timestamptz,
  created_at    timestamptz NOT NULL,
  updated_at    timestamptz NOT NULL
);

CREATE TABLE community.tag (
  id          uuid PRIMARY KEY,
  name        text NOT NULL UNIQUE,
  slug        text NOT NULL UNIQUE,
  created_at  timestamptz NOT NULL
);

CREATE TABLE community.post_tag (
  post_id  uuid NOT NULL REFERENCES community.post(id),
  tag_id   uuid NOT NULL REFERENCES community.tag(id),
  PRIMARY KEY (post_id, tag_id)
);

CREATE TABLE community.post_reaction (
  id          uuid PRIMARY KEY,
  post_id     uuid NOT NULL REFERENCES community.post(id),
  user_id     uuid NOT NULL,
  type        text NOT NULL,                  -- LIKE | LOVE | INSIGHTFUL
  created_at  timestamptz NOT NULL
);

CREATE TABLE community.comment (
  id                 uuid PRIMARY KEY,
  post_id            uuid REFERENCES community.post(id),
  test_id            uuid,                    -- content.test, chỉ lưu ID
  parent_comment_id  uuid REFERENCES community.comment(id),
  author_id          uuid NOT NULL,
  content            text NOT NULL,
  created_at         timestamptz NOT NULL,
  updated_at         timestamptz NOT NULL,
  deleted_at         timestamptz
);

CREATE TABLE community.friendship (             -- một dòng mỗi cặp, cũng là khoá của cặp
  id            uuid PRIMARY KEY,
  requester_id  uuid NOT NULL,
  addressee_id  uuid NOT NULL,
  status        text NOT NULL,                -- PENDING | ACCEPTED | DECLINED | ENDED
  requested_at  timestamptz NOT NULL,
  responded_at  timestamptz,
  quiet_until   timestamptz,                  -- lời mời gửi lại trước lúc này không tới nơi
  revision      integer NOT NULL DEFAULT 0    -- số lần đã phát event về cặp này
);

CREATE TABLE community.block (                  -- có chiều: chặn nhau là hai dòng
  blocker_id  uuid NOT NULL,
  blocked_id  uuid NOT NULL,
  created_at  timestamptz NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id)
);
