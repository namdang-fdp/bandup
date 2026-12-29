INSERT INTO community.post (id, author_id, title, slug, content, status, created_at, updated_at, visibility, tag_ids, edit_version, comments_locked)
VALUES ('{id:post}', '{me}', 'Post {key}', 'post-{key}', '{}', 'PUBLISHED', now(), now(), 'EVERYONE', '{}', 0, false);
INSERT INTO community.post_day_view (post_id, day, views) VALUES ('{id:post}', current_date, 1);
INSERT INTO community.post_image (id, post_id, object_key, width, height, size_bytes, created_at) VALUES ('{id:image}', '{id:post}', 'media/post-image/{id:image}', 1, 1, 1, now());
INSERT INTO community.post_publication (post_id, author_id, title, excerpt, content, image_ids, reading_minutes, search_text, published_at, updated_at)
VALUES ('{id:post}', '{me}', 'Post {key}', 'Excerpt', '{}', '{}', 1, 'text', now(), now());
INSERT INTO community.post_slug (slug, post_id, created_at) VALUES ('old-{key}', '{id:post}', now());
INSERT INTO community.tag (id, name, slug, created_at) VALUES ('{shared:tag}', 'Tag', 'tag-of-all', now()) ON CONFLICT DO NOTHING;
INSERT INTO community.post_tag (post_id, tag_id) VALUES ('{id:post}', '{shared:tag}');
INSERT INTO community.post_view_key (day, secret) VALUES (current_date, 'x') ON CONFLICT DO NOTHING;
INSERT INTO community.post_view (post_id, day, viewer) VALUES ('{id:post}', current_date, 'hash');
INSERT INTO community.post_review (id, post_id, action, actor_id, created_at) VALUES ('{id:own-post-step}', '{id:post}', 'SUBMIT', '{me}', now());
INSERT INTO community.comment (id, post_id, author_id, content, created_at, updated_at) VALUES ('{id:own-comment}', '{id:post}', '{me}', 'Thanks from {key}', now(), now());
INSERT INTO community.post_reaction (id, post_id, user_id, type, created_at) VALUES ('{id:own-like}', '{id:post}', '{me}', 'LIKE', now());
INSERT INTO community.friendship (id, requester_id, addressee_id, status, requested_at) VALUES ('{id:asked}', '{id:somebody}', '{me}', 'PENDING', now());
-- on the things of others
INSERT INTO community.comment (id, post_id, parent_comment_id, author_id, content, created_at, updated_at) VALUES
  ('{new:answer-there}', '{their:post}', '{their:own-comment}', '{me}', 'Answer by {key}', now(), now()),
  ('{new:comment-there}', '{their:post}', NULL, '{me}', 'Comment by {key}', now(), now()),
  ('{new:answered-there}', '{their:post}', NULL, '{me}', 'Answered comment by {key}', now(), now());
INSERT INTO community.comment (id, post_id, parent_comment_id, author_id, content, created_at, updated_at) VALUES
  ('{new:their-answer}', '{their:post}', '{new:answered-there}', '{them}', 'I agree', now(), now());
INSERT INTO community.post_reaction (id, post_id, user_id, type, created_at) VALUES ('{new:like}', '{their:post}', '{me}', 'LIKE', now());
INSERT INTO community.saved_post (user_id, post_id, created_at) VALUES ('{me}', '{their:post}', now());
INSERT INTO community.post_review (id, post_id, action, actor_id, created_at) VALUES ('{new:post-step}', '{their:post}', 'PUBLISH', '{me}', now());
INSERT INTO community.report (id, reporter_id, post_id, comment_id, reason, note, status, created_at, closed_at, closed_by) VALUES
  ('{new:report-open}', '{me}', '{their:post}', NULL, 'SPAM', 'Note of {key}', 'OPEN', now(), NULL, NULL),
  ('{new:report-closed}', '{me}', '{their:post}', NULL, 'SPAM', 'Note of {key}', 'DISMISSED', now(), now(), '{me}');
INSERT INTO community.friendship (id, requester_id, addressee_id, status, requested_at) VALUES ('{new:friendship}', '{me}', '{them}', 'ACCEPTED', now()) ON CONFLICT DO NOTHING;
INSERT INTO community.block (blocker_id, blocked_id, created_at) VALUES ('{me}', '{them}', now()) ON CONFLICT DO NOTHING;
