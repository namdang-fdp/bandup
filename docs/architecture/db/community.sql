-- Module community — schema "community": blog, bình luận, bạn bè.
CREATE TABLE community.post (                   -- bản tác giả đang làm
  id                  uuid PRIMARY KEY,
  author_id           uuid NOT NULL,
  title               text NOT NULL,
  slug                text UNIQUE,              -- trống tới lần đăng đầu
  content             jsonb NOT NULL,           -- cây nội dung, backend kiểm từng phần
  cover_image_id      uuid,                     -- community.post_image, không FK để không vòng
  tag_ids             uuid[] NOT NULL,          -- thẻ tác giả chọn
  visibility          text NOT NULL,            -- EVERYONE | ONLY_ME
  status              text NOT NULL,            -- DRAFT | IN_REVIEW | PUBLISHED | REMOVED
  edit_version        integer NOT NULL,         -- lưu trên bản cũ thì bị từ chối
  comments_locked     boolean NOT NULL,
  view_count          bigint NOT NULL DEFAULT 0,
  featured_at         timestamptz,
  first_published_at  timestamptz,
  created_at          timestamptz NOT NULL,
  updated_at          timestamptz NOT NULL
);

CREATE TABLE community.post_publication (       -- bản mọi người đọc, chỉ có khi bài đang công khai
  post_id          uuid PRIMARY KEY REFERENCES community.post(id),
  author_id        uuid NOT NULL,
  title            text NOT NULL,
  excerpt          text NOT NULL,
  content          jsonb NOT NULL,
  image_ids        uuid[] NOT NULL,             -- chỉ những ảnh này mới công khai
  cover_image_id   uuid,
  reading_minutes  integer NOT NULL,
  search_text      text NOT NULL,               -- tiêu đề, thẻ, chữ trong bài, bỏ dấu
  published_at     timestamptz NOT NULL,
  updated_at       timestamptz NOT NULL
);

CREATE TABLE community.post_slug (              -- mọi địa chỉ bài từng có
  slug        text PRIMARY KEY,
  post_id     uuid NOT NULL REFERENCES community.post(id),
  created_at  timestamptz NOT NULL
);

CREATE TABLE community.post_review (            -- lịch sử duyệt, chỉ thêm
  id          uuid PRIMARY KEY,
  post_id     uuid NOT NULL REFERENCES community.post(id),
  action      text NOT NULL,                    -- SUBMIT | WITHDRAW | RETURN | PUBLISH | UNPUBLISH | REMOVE
  actor_id    uuid NOT NULL,
  note        text,                             -- bắt buộc khi RETURN, REMOVE
  created_at  timestamptz NOT NULL
);

CREATE TABLE community.post_image (
  id          uuid PRIMARY KEY,
  post_id     uuid NOT NULL REFERENCES community.post(id),
  object_key  text NOT NULL,
  width       integer NOT NULL,
  height      integer NOT NULL,
  size_bytes  bigint NOT NULL,
  created_at  timestamptz NOT NULL
);

CREATE TABLE community.tag (
  id          uuid PRIMARY KEY,
  name        text NOT NULL UNIQUE,
  slug        text NOT NULL UNIQUE,
  created_at  timestamptz NOT NULL
);

CREATE TABLE community.post_tag (               -- thẻ của bản công khai
  post_id  uuid NOT NULL REFERENCES community.post_publication(post_id),
  tag_id   uuid NOT NULL REFERENCES community.tag(id),
  PRIMARY KEY (post_id, tag_id)
);

CREATE TABLE community.post_reaction (
  id          uuid PRIMARY KEY,
  post_id     uuid NOT NULL REFERENCES community.post(id),
  user_id     uuid NOT NULL,
  type        text NOT NULL,                    -- LIKE | LOVE | INSIGHTFUL
  created_at  timestamptz NOT NULL
);

CREATE TABLE community.saved_post (
  user_id     uuid NOT NULL,
  post_id     uuid NOT NULL REFERENCES community.post(id),
  created_at  timestamptz NOT NULL,
  PRIMARY KEY (user_id, post_id)
);

CREATE TABLE community.post_view_key (          -- khoá của một ngày, xoá khi hết ngày
  day     date PRIMARY KEY,
  secret  bytea NOT NULL
);

CREATE TABLE community.post_view (              -- ai đã được tính hôm nay, mất theo khoá của ngày
  post_id  uuid NOT NULL REFERENCES community.post(id),
  day      date NOT NULL REFERENCES community.post_view_key(day),
  viewer   text NOT NULL,                       -- HMAC, không suy ngược ra người
  PRIMARY KEY (post_id, day, viewer)
);

CREATE TABLE community.post_day_view (          -- tổng mỗi ngày, giữ lâu dài
  post_id  uuid NOT NULL REFERENCES community.post(id),
  day      date NOT NULL,
  views    integer NOT NULL,
  PRIMARY KEY (post_id, day)
);

CREATE TABLE community.comment (
  id                 uuid PRIMARY KEY,
  post_id            uuid REFERENCES community.post(id),
  test_id            uuid,                      -- content.test, chỉ lưu ID
  part_code          text,                      -- bắt buộc khi có test_id: phần đề được nói tới
  parent_comment_id  uuid REFERENCES community.comment(id),
  author_id          uuid NOT NULL,
  content            text NOT NULL,             -- trống khi đã xoá
  created_at         timestamptz NOT NULL,
  updated_at         timestamptz NOT NULL,
  edited_at          timestamptz,
  hidden_at          timestamptz,               -- người duyệt ẩn
  deleted_at         timestamptz
);

CREATE TABLE community.report (
  id           uuid PRIMARY KEY,
  reporter_id  uuid,                            -- bỏ trống 90 ngày sau khi đóng
  post_id      uuid REFERENCES community.post(id),
  comment_id   uuid REFERENCES community.comment(id),
  reason       text NOT NULL,                   -- SPAM | OFFENSIVE | WRONG | COPYRIGHT | PRIVATE_INFO | OTHER
  note         text,
  status       text NOT NULL,                   -- OPEN | RESOLVED | DISMISSED
  created_at   timestamptz NOT NULL,
  closed_at    timestamptz,
  closed_by    uuid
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
