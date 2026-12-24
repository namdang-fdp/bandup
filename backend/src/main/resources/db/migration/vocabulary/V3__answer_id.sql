-- BAND-64: a browser that lost the reply sends its answers again. The id it gave each answer tells
-- the server which ones it has already counted.

ALTER TABLE vocabulary.review_log
  ADD COLUMN answer_id uuid,
  ADD CONSTRAINT uq_review_log_review_state_id_answer_id UNIQUE (review_state_id, answer_id);
