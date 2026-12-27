-- BAND-76: learners choose the voice and the room, see a face before they choose it, and hear a voice.

ALTER TABLE practice.speaking_session
  ADD COLUMN room text NOT NULL DEFAULT 'EXAM',
  ADD CONSTRAINT ck_speaking_session_room CHECK (room IN ('EXAM', 'LIBRARY', 'CAFE'));

ALTER TABLE practice.examiner
  -- A picture of the face. Empty until it is taken, or when that failed.
  ADD COLUMN portrait_key text,
  ADD COLUMN portrait_tries int NOT NULL DEFAULT 0,
  ADD CONSTRAINT ck_examiner_portrait CHECK (portrait_key IS NULL OR status = 'READY');

-- Azure speaks the same sentence once for each voice, and everybody hears that file.
CREATE TABLE practice.voice_sample (
  voice text NOT NULL,
  object_key text NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_voice_sample PRIMARY KEY (voice)
);
