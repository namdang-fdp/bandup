-- BAND-29: "Like" and "Love" said the same thing. What is left are "I like it" and "it helped me".
-- Everyone has at most one reaction to an article, so no two rows become the same.

UPDATE community.post_reaction SET type = 'LIKE' WHERE type = 'LOVE';

ALTER TABLE community.post_reaction
  DROP CONSTRAINT ck_post_reaction_type,
  ADD CONSTRAINT ck_post_reaction_type CHECK (type IN ('LIKE', 'INSIGHTFUL'));
