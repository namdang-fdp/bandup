-- BAND-133: during a release two AI services hold rooms.

ALTER TABLE practice.speaking_session
  -- The side whose memory holds the room. Null before anybody entered, and while there is one side.
  ADD COLUMN side text,
  -- The free key of Azure Speech hears one person at a time, whichever side the room is on.
  ADD COLUMN free_key boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT ck_speaking_session_side CHECK (side IN ('a', 'b'));
