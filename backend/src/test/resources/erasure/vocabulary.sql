INSERT INTO vocabulary.idea_question (id, position, topic, kind, prompt_en, prompt_vi, created_at, status)
VALUES ('{shared:idea}', 9999, 'HEALTH', 'WRITING', 'Why?', 'Vì sao?', now(), 'PUBLISHED') ON CONFLICT DO NOTHING;
INSERT INTO vocabulary.deck (id, owner_id, title, visibility, created_at, updated_at, cover_object_key) VALUES
  ('{id:deck}', '{me}', 'Deck {key}', 'PUBLIC', now(), now(), 'media/deck-cover/{id:deck-cover}'),
  ('{id:copied-deck}', '{me}', 'Copy {key}', 'PRIVATE', now(), now(), 'media/deck-cover/{shared:deck-cover}');
INSERT INTO vocabulary.vocab_item (id, owner_id, deck_id, term, meaning_vi, audio_key, source, created_at, updated_at) VALUES
  ('{id:word}', '{me}', '{id:deck}', 'term', 'nghĩa', 'media/word/{id:word-audio}', 'MANUAL', now(), now()),
  ('{id:loose-word}', '{me}', NULL, 'loose', 'lẻ', NULL, 'PHRASE_SAVED', now(), now());
INSERT INTO vocabulary.review_state (id, user_id, vocab_item_id, direction, state, due_at, reps, lapses, created_at, updated_at)
VALUES ('{id:state}', '{me}', '{id:word}', 'EN_VI', 'NEW', now(), 0, 0, now(), now());
INSERT INTO vocabulary.review_log (id, review_state_id, rating, reviewed_at, activity) VALUES ('{id:log}', '{id:state}', 'GOOD', now(), 'FLASHCARD');
INSERT INTO vocabulary.vocab_import (id, user_id, deck_id, object_key, status, created_at, updated_at) VALUES ('{id:words-import}', '{me}', '{id:deck}', 'media/words/{id:words-file}', 'COMPLETED', now(), now());
INSERT INTO vocabulary.deck_submission (id, deck_id, number, status, title, item_count, cover_object_key, published_at, created_at, updated_at)
VALUES ('{id:submission}', '{id:deck}', 1, 'PUBLISHED', 'Deck {key}', 1, 'media/deck-cover/{id:submitted-cover}', now(), now(), now());
INSERT INTO vocabulary.deck_submission_card (id, submission_id, term, meaning_vi, collocations) VALUES ('{id:card}', '{id:submission}', 'term', 'nghĩa', '[]');
INSERT INTO vocabulary.deck_review (id, deck_id, action, actor_id, created_at) VALUES ('{id:own-deck-step}', '{id:deck}', 'SUBMIT', '{me}', now());
INSERT INTO vocabulary.idea_exercise (id, user_id, target_level, answer_text, answer_audio_key, status, created_at, question_id, language)
VALUES ('{id:exercise}', '{me}', 'B2', 'Because {key}', 'media/idea/{id:idea-audio}', 'FEEDBACK_READY', now(), '{shared:idea}', 'vi');
INSERT INTO vocabulary.missing_term (id, idea_exercise_id, term_vi, suggested_en, created_at) VALUES ('{id:missing}', '{id:exercise}', 'nghĩa', 'term', now());
INSERT INTO vocabulary.saved_word (id, owner_id, attempt_id, test_id, part_code, term, sentence, start, status, vocab_item_id, created_at, updated_at)
VALUES ('{id:saved-word}', '{me}', '{id:attempt}', '{shared:test}', 'READING_PASSAGE_1', 'term', 'Sentence of {key}', 1, 'READY', '{id:word}', now(), now());
-- on the things of others
INSERT INTO vocabulary.deck_flag (id, deck_id, reporter_id, reason, note, status, resolved_by, resolved_at, created_at) VALUES
  ('{new:deck-flag-open}', '{their:deck}', '{me}', 'TYPO', 'Note of {key}', 'OPEN', NULL, NULL, now()),
  ('{new:deck-flag-closed}', '{their:deck}', '{me}', 'TYPO', 'Note of {key}', 'RESOLVED', '{me}', now(), now());
INSERT INTO vocabulary.deck_review (id, deck_id, action, actor_id, created_at) VALUES ('{new:deck-step}', '{their:deck}', 'PUBLISH', '{me}', now());
