-- BAND-94: one friendship row per pair also locks the pair. Blocks have a direction.

ALTER TABLE community.friendship
  DROP CONSTRAINT ck_friendship_status,
  ADD COLUMN quiet_until timestamptz,
  ADD COLUMN revision integer NOT NULL DEFAULT 0,
  ADD CONSTRAINT ck_friendship_status CHECK (status IN ('PENDING', 'ACCEPTED', 'DECLINED', 'ENDED'));

CREATE INDEX ix_friendship_requester_id ON community.friendship (requester_id);
CREATE INDEX ix_friendship_addressee_id ON community.friendship (addressee_id);

CREATE TABLE community.block (
  blocker_id uuid NOT NULL,
  blocked_id uuid NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_block PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT ck_block_not_self CHECK (blocker_id <> blocked_id)
);

CREATE INDEX ix_block_blocked_id ON community.block (blocked_id);
