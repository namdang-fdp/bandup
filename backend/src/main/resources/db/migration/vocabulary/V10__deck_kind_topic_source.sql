-- BAND-129: learners choose a deck by its kind and topic. Both are what the author says and may be
-- missing. source is only for the sender and reviewers. The topics are those of content.test.
ALTER TABLE vocabulary.deck
  ADD COLUMN kind text,
  ADD COLUMN topic text,
  ADD COLUMN source text,
  -- The shared deck this one was saved from. Decks saved before today do not know it.
  ADD COLUMN copied_from uuid,
  ADD CONSTRAINT ck_deck_kind
    CHECK (kind IN ('READING', 'COLLOCATION', 'PARAPHRASE', 'SPELLING')),
  ADD CONSTRAINT ck_deck_topic CHECK (topic IN (
    'EDUCATION', 'ENVIRONMENT', 'TECHNOLOGY', 'HEALTH', 'TRAVEL', 'FAMILY', 'WORK', 'SOCIETY',
    'CULTURE', 'SCIENCE', 'HISTORY', 'NATURE', 'OTHER'
  )),
  ADD CONSTRAINT ck_deck_source CHECK (char_length(source) <= 200),
  ADD CONSTRAINT fk_deck_copied_from
    FOREIGN KEY (copied_from) REFERENCES vocabulary.deck (id) ON DELETE SET NULL;

-- Finds the copies one person has, and serves the foreign key, which needs its column first.
CREATE INDEX ix_deck_copied_from ON vocabulary.deck (copied_from, owner_id);

ALTER TABLE vocabulary.deck_submission
  ADD COLUMN kind text,
  ADD COLUMN topic text,
  ADD COLUMN source text,
  ADD CONSTRAINT ck_deck_submission_kind
    CHECK (kind IN ('READING', 'COLLOCATION', 'PARAPHRASE', 'SPELLING')),
  ADD CONSTRAINT ck_deck_submission_topic CHECK (topic IN (
    'EDUCATION', 'ENVIRONMENT', 'TECHNOLOGY', 'HEALTH', 'TRAVEL', 'FAMILY', 'WORK', 'SOCIETY',
    'CULTURE', 'SCIENCE', 'HISTORY', 'NATURE', 'OTHER'
  )),
  ADD CONSTRAINT ck_deck_submission_source CHECK (char_length(source) <= 200);

-- The decks from books carry the book in their name. It moves to source, and the name says what the
-- words are about. Decks with any other name stay as they are.
CREATE TEMPORARY TABLE reading_topic (title text PRIMARY KEY, topic text NOT NULL) ON COMMIT DROP;
INSERT INTO reading_topic (title, topic) VALUES
  ('Urban farming', 'ENVIRONMENT'),
  ('Forest management', 'ENVIRONMENT'),
  ('Beyond concrete', 'ENVIRONMENT'),
  ('Green roofs', 'ENVIRONMENT'),
  ('Palm oil', 'ENVIRONMENT'),
  ('Ocean energy', 'ENVIRONMENT'),
  ('Space junk', 'SCIENCE'),
  ('Alfred Wegener', 'SCIENCE'),
  ('Domesticating the tomato', 'SCIENCE'),
  ('Insight or evolution?', 'SCIENCE'),
  ('Blindfold chess', 'SCIENCE'),
  ('Symbiosis', 'SCIENCE'),
  ('Earth and seismic waves', 'SCIENCE'),
  ('The Solar System', 'SCIENCE'),
  ('Nitrogen fixation', 'SCIENCE'),
  ('Louis Pasteur', 'SCIENCE'),
  ('Living with AI', 'TECHNOLOGY'),
  ('The steam car', 'TECHNOLOGY'),
  ('Stonehenge', 'HISTORY'),
  ('The Dead Sea Scrolls', 'HISTORY'),
  ('To catch a king', 'HISTORY'),
  ('The journey West', 'HISTORY'),
  ('Library of Alexandria', 'HISTORY'),
  ('Daniel Boone', 'HISTORY'),
  ('Women''s suffrage', 'HISTORY'),
  ('The Oregon dispute', 'HISTORY'),
  ('Leonardo''s ideal city', 'CULTURE'),
  ('Stadiums: past, present and future', 'CULTURE'),
  ('Building the Skyline', 'CULTURE'),
  ('American literature', 'CULTURE'),
  ('Row houses', 'CULTURE'),
  ('Pottery', 'CULTURE'),
  ('The thylacine', 'NATURE'),
  ('Bats to the rescue', 'NATURE'),
  ('Great horned owls', 'NATURE'),
  ('Pacific islands', 'NATURE'),
  ('Desert animals', 'NATURE'),
  ('Glaciers', 'NATURE'),
  ('Mixed-ability classes', 'EDUCATION'),
  ('The growth mindset', 'EDUCATION'),
  ('Education and economic growth', 'EDUCATION'),
  ('The London underground railway', 'TRAVEL'),
  ('Food allergies', 'HEALTH'),
  ('Women entrepreneurs', 'WORK');

-- These have words on several topics, so they get none.
CREATE TEMPORARY TABLE mixed_deck (
  old_title text PRIMARY KEY,
  title text NOT NULL,
  source text NOT NULL,
  kind text NOT NULL
) ON COMMIT DROP;
INSERT INTO mixed_deck (old_title, title, source, kind)
SELECT source || ' – Cụm từ cho Viết và Nói', collocation, source, 'COLLOCATION'
FROM (VALUES
  ('Cambridge 17 Test 1', 'Rủi ro, lịch sử, hàng xóm'),
  ('Cambridge 17 Test 2', 'Điện thoại, ngân sách, đọc sách'),
  ('Cambridge 17 Test 3', 'Làm việc ở nước ngoài, chi tiêu'),
  ('Cambridge 17 Test 4', 'Y học thay thế, quản lý thời gian'),
  ('Cambridge 18 Test 1', 'Khoa học, đô thị hoá, nấu ăn'),
  ('Cambridge 18 Test 2', 'Đại học, du lịch, thu nhập'),
  ('Cambridge 18 Test 3', 'Nông thôn và thành thị, gia đình'),
  ('Cambridge 18 Test 4', 'Dân số già, bạn bè, giá cả')
) AS book (source, collocation)
UNION ALL
SELECT source || ' – Paraphrase', paraphrase, source, 'PARAPHRASE'
FROM (VALUES
  ('Cambridge 17 Test 1', 'Tàu điện ngầm, sân vận động, vua Charles II'),
  ('Cambridge 17 Test 2', 'Cuộn sách Biển Chết, cà chua, sáng tạo'),
  ('Cambridge 17 Test 3', 'Hổ Tasmania, dầu cọ, nhà chọc trời'),
  ('Cambridge 17 Test 4', 'Dơi, giáo dục và kinh tế, cờ vua'),
  ('Cambridge 18 Test 1', 'Trồng trọt đô thị, rừng, rác vũ trụ'),
  ('Cambridge 18 Test 2', 'Stonehenge, AI, thành phố lý tưởng'),
  ('Cambridge 18 Test 3', 'Vật liệu xây dựng, xe hơi nước, lớp học'),
  ('Cambridge 18 Test 4', 'Mái nhà xanh, tư duy phát triển, Wegener')
) AS book (source, paraphrase);

-- One list for both tables, so a deck and the copy that waits for a reviewer never differ.
CREATE TEMPORARY TABLE renamed_deck ON COMMIT DROP AS
SELECT old.title AS old_title, part[2] AS title, part[1] AS source, 'READING' AS kind, r.topic
FROM (SELECT title FROM vocabulary.deck UNION SELECT title FROM vocabulary.deck_submission) old
CROSS JOIN LATERAL regexp_match(
  old.title, '^((?:Cambridge \d+ Test \d+|VSTEP Collection Đề \d+) – P\d+): (\S.*)$'
) AS part
-- Whoever typed the name chose the apostrophe.
LEFT JOIN reading_topic r ON lower(r.title) = lower(replace(part[2], '’', ''''))
WHERE part IS NOT NULL
UNION ALL
SELECT old_title, title, source, kind, NULL FROM mixed_deck;

UPDATE vocabulary.deck d
SET title = n.title, source = n.source, kind = n.kind, topic = n.topic
FROM renamed_deck n
WHERE d.title = n.old_title;

UPDATE vocabulary.deck_submission s
SET title = n.title, source = n.source, kind = n.kind, topic = n.topic
FROM renamed_deck n
WHERE s.title = n.old_title;
