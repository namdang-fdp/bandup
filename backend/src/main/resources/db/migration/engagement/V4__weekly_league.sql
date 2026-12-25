-- BAND-96: XP needs time, the weekly league and the friends board.

-- When a sentence was practised. Nobody measures how long one takes, so a minute on the clock is the
-- most that all tries within it can count for. Null for everything else.
ALTER TABLE engagement.activity
  ADD COLUMN studied_at timestamptz;

-- One row a week, named after its Monday. Whoever changes groups or results holds the open row.
CREATE TABLE engagement.league_week (
  monday date NOT NULL,
  closed_at timestamptz,
  CONSTRAINT pk_league_week PRIMARY KEY (monday),
  CONSTRAINT ck_league_week_monday CHECK (extract(isodow FROM monday) = 1)
);

CREATE UNIQUE INDEX uq_league_week_open ON engagement.league_week ((true)) WHERE closed_at IS NULL;

-- The row stays when a learner leaves, so that they come back to the same division.
CREATE TABLE engagement.league_member (
  user_id uuid NOT NULL,
  division text NOT NULL,
  joined_at timestamptz,
  CONSTRAINT pk_league_member PRIMARY KEY (user_id),
  CONSTRAINT ck_league_member_division CHECK (division IN ('BRONZE', 'SILVER', 'GOLD'))
);

-- The last three columns are set when the week closes and never change again. They stay null for
-- whoever was hidden then.
CREATE TABLE engagement.league_place (
  user_id uuid NOT NULL,
  monday date NOT NULL,
  group_no int NOT NULL,
  xp int,
  rank int,
  outcome text,
  CONSTRAINT pk_league_place PRIMARY KEY (user_id, monday),
  CONSTRAINT fk_league_place_monday FOREIGN KEY (monday) REFERENCES engagement.league_week (monday),
  CONSTRAINT ck_league_place_outcome CHECK (outcome IN ('UP', 'STAY', 'DOWN')),
  CONSTRAINT ck_league_place_result CHECK (num_nonnulls(xp, rank, outcome) IN (0, 3))
);

CREATE INDEX ix_league_place_monday ON engagement.league_place (monday, group_no);

-- What community told about two learners last. The smaller id comes first.
CREATE TABLE engagement.friend_pair (
  user_id uuid NOT NULL,
  other_id uuid NOT NULL,
  friends boolean NOT NULL,
  blocked boolean NOT NULL,
  revision int NOT NULL,
  CONSTRAINT pk_friend_pair PRIMARY KEY (user_id, other_id)
);

CREATE INDEX ix_friend_pair_other_id ON engagement.friend_pair (other_id);
