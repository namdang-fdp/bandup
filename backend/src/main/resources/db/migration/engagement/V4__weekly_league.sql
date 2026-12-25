-- BAND-96: XP needs time, the weekly league and the friends board.

-- When a sentence was practised. Nobody measures how long one takes, so a minute on the clock is the
-- most that all tries within it can count for. Null for everything else.
ALTER TABLE engagement.activity
  ADD COLUMN studied_at timestamptz;
