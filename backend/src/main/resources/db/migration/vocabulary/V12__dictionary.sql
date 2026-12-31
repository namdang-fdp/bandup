-- BAND-147: what English words mean, from open dictionaries. Filled by tools/dictionary, never by
-- the application. Empty is fine: then only shared cards explain a word.
CREATE TABLE vocabulary.dictionary_word (
  -- In lower case, with a straight apostrophe.
  term text NOT NULL,
  -- As said in Britain. Empty when that depends on the meaning.
  ipa text,
  -- The word this is a form of: come for came.
  base text,
  -- [{partOfSpeech, meaningVi}], the usual one first.
  senses jsonb NOT NULL DEFAULT '[]',
  CONSTRAINT pk_dictionary_word PRIMARY KEY (term)
);

-- Its card has the first of several meanings, and the learner has not looked at them yet.
ALTER TABLE vocabulary.saved_word ADD COLUMN needs_check boolean NOT NULL DEFAULT false;
