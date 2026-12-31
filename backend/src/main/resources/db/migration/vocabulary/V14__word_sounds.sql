-- BAND-149: one file that reads a word, for the words of published decks. Holds nothing of any
-- user.
CREATE TABLE vocabulary.word_sound (
  -- In lower case, with single spaces and a straight apostrophe.
  term text NOT NULL,
  -- IPA for a word that is said in more than one way, else empty.
  said text NOT NULL,
  -- PENDING, READY or FAILED, about the file that is being made.
  status text NOT NULL,
  -- The file that is served. Null until one is made; its address does not name the word.
  sound_id uuid,
  -- The voice of that file.
  voice text,
  -- The request to ai-service and the file it writes, so that a repeat is paid once.
  making_id uuid NOT NULL,
  making_voice text NOT NULL,
  tries integer NOT NULL DEFAULT 0,
  -- Whoever asks holds the word until then.
  claimed_until timestamptz,
  CONSTRAINT pk_word_sound PRIMARY KEY (term, said),
  CONSTRAINT uq_word_sound_id UNIQUE (sound_id)
);
