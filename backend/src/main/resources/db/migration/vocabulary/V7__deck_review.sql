-- BAND-102: everybody may ask to share a deck, and learners see the copy a reviewer approved.

-- Which item of a package a deck came from. No foreign key: intake is another module. The job that
-- takes a package in may run twice; it must not make a second deck.
ALTER TABLE vocabulary.deck ADD COLUMN intake_item_id uuid;

CREATE UNIQUE INDEX uq_deck_intake_item ON vocabulary.deck (intake_item_id);

-- The deck as it was when its owner asked. What the owner changes afterwards is not here, so a
-- reviewer publishes exactly what they read.
CREATE TABLE vocabulary.deck_submission (
  id uuid NOT NULL,
  deck_id uuid NOT NULL,
  number int NOT NULL,
  status text NOT NULL,
  title text NOT NULL,
  description text,
  cover_object_key text,
  item_count int NOT NULL,
  cover_term text,
  published_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_deck_submission PRIMARY KEY (id),
  CONSTRAINT fk_deck_submission_deck_id
    FOREIGN KEY (deck_id) REFERENCES vocabulary.deck (id) ON DELETE CASCADE,
  CONSTRAINT ck_deck_submission_status CHECK (status IN ('IN_REVIEW', 'PUBLISHED', 'ARCHIVED')),
  CONSTRAINT ck_deck_submission_published
    CHECK ((status = 'IN_REVIEW') = (published_at IS NULL))
);

CREATE INDEX ix_deck_submission_deck_id ON vocabulary.deck_submission (deck_id);
CREATE INDEX ix_deck_submission_cover_object_key
  ON vocabulary.deck_submission (cover_object_key) WHERE cover_object_key IS NOT NULL;

-- One copy waits, and one is or was public.
CREATE UNIQUE INDEX uq_deck_submission_waiting
  ON vocabulary.deck_submission (deck_id) WHERE status = 'IN_REVIEW';
CREATE UNIQUE INDEX uq_deck_submission_decided
  ON vocabulary.deck_submission (deck_id) WHERE status <> 'IN_REVIEW';

CREATE TABLE vocabulary.deck_submission_card (
  id uuid NOT NULL,
  submission_id uuid NOT NULL,
  term text NOT NULL,
  part_of_speech text,
  meaning_vi text NOT NULL,
  ipa text,
  example_en text,
  example_vi text,
  collocations jsonb NOT NULL,
  CONSTRAINT pk_deck_submission_card PRIMARY KEY (id),
  CONSTRAINT fk_deck_submission_card_submission_id
    FOREIGN KEY (submission_id) REFERENCES vocabulary.deck_submission (id) ON DELETE CASCADE
);

CREATE INDEX ix_deck_submission_card_submission_id
  ON vocabulary.deck_submission_card (submission_id);
-- To find decks that have the same words.
CREATE INDEX ix_deck_submission_card_term ON vocabulary.deck_submission_card (lower(term));

-- Rows are only ever added.
CREATE TABLE vocabulary.deck_review (
  id uuid NOT NULL,
  deck_id uuid NOT NULL,
  action text NOT NULL,
  actor_id uuid NOT NULL,
  note text,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_deck_review PRIMARY KEY (id),
  CONSTRAINT fk_deck_review_deck_id
    FOREIGN KEY (deck_id) REFERENCES vocabulary.deck (id) ON DELETE CASCADE,
  CONSTRAINT ck_deck_review_action
    CHECK (action IN ('SUBMIT', 'WITHDRAW', 'REQUEST_CHANGES', 'PUBLISH', 'ARCHIVE')),
  CONSTRAINT ck_deck_review_note CHECK (char_length(note) <= 1000)
);

CREATE INDEX ix_deck_review_deck_id ON vocabulary.deck_review (deck_id);

-- What learners report about a shared deck. A closed report forgets who sent it after 90 days.
CREATE TABLE vocabulary.deck_flag (
  id uuid NOT NULL,
  deck_id uuid NOT NULL,
  reporter_id uuid,
  reason text NOT NULL,
  note text,
  status text NOT NULL,
  resolved_by uuid,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_deck_flag PRIMARY KEY (id),
  CONSTRAINT fk_deck_flag_deck_id
    FOREIGN KEY (deck_id) REFERENCES vocabulary.deck (id) ON DELETE CASCADE,
  CONSTRAINT ck_deck_flag_reason
    CHECK (reason IN ('WRONG_MEANING', 'TYPO', 'COPYRIGHT', 'INAPPROPRIATE')),
  CONSTRAINT ck_deck_flag_status CHECK (status IN ('OPEN', 'RESOLVED', 'DISMISSED')),
  CONSTRAINT ck_deck_flag_reporter CHECK (reporter_id IS NOT NULL OR status <> 'OPEN'),
  CONSTRAINT ck_deck_flag_note CHECK (char_length(note) <= 500)
);

CREATE INDEX ix_deck_flag_deck_id ON vocabulary.deck_flag (deck_id);
CREATE UNIQUE INDEX uq_deck_flag_open
  ON vocabulary.deck_flag (reporter_id, deck_id, reason) WHERE status = 'OPEN';

-- Decks that are shared today stay in the library, as if they had been reviewed.
INSERT INTO vocabulary.deck_submission (
  id, deck_id, number, status, title, description, cover_object_key, item_count, cover_term,
  published_at, created_at, updated_at
)
SELECT
  uuidv7(),
  d.id,
  1,
  'PUBLISHED',
  d.title,
  d.description,
  d.cover_object_key,
  (SELECT count(*) FROM vocabulary.vocab_item i WHERE i.deck_id = d.id),
  (SELECT i.term FROM vocabulary.vocab_item i WHERE i.deck_id = d.id ORDER BY i.id LIMIT 1),
  d.updated_at,
  d.updated_at,
  d.updated_at
FROM vocabulary.deck d
WHERE d.visibility = 'PUBLIC';

-- With the ids of the cards, which also keep their order.
INSERT INTO vocabulary.deck_submission_card (
  id, submission_id, term, part_of_speech, meaning_vi, ipa, example_en, example_vi, collocations
)
SELECT
  i.id,
  s.id,
  i.term,
  i.part_of_speech,
  i.meaning_vi,
  i.ipa,
  i.example_en,
  i.example_vi,
  coalesce(i.collocations, '[]')
FROM vocabulary.deck_submission s
JOIN vocabulary.vocab_item i ON i.deck_id = s.deck_id;

INSERT INTO vocabulary.deck_review (id, deck_id, action, actor_id, created_at)
SELECT uuidv7(), d.id, 'SUBMIT', d.owner_id, d.updated_at
FROM vocabulary.deck d
WHERE d.visibility = 'PUBLIC';

INSERT INTO vocabulary.deck_review (id, deck_id, action, actor_id, created_at)
SELECT uuidv7(), d.id, 'PUBLISH', d.owner_id, d.updated_at
FROM vocabulary.deck d
WHERE d.visibility = 'PUBLIC';
