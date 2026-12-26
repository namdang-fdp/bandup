-- BAND-28: rooms among friends, invitations, bans, and who was here last. Production has no rooms yet.

ALTER TABLE room.room
  DROP CONSTRAINT ck_room_privacy,
  DROP CONSTRAINT ck_room_max_members,
  ALTER COLUMN max_members SET NOT NULL,
  ADD COLUMN last_active_at timestamptz NOT NULL,
  ADD CONSTRAINT ck_room_privacy CHECK (privacy IN ('PUBLIC', 'FRIENDS', 'PRIVATE')),
  ADD CONSTRAINT ck_room_max_members CHECK (max_members BETWEEN 2 AND 50);

CREATE INDEX ix_room_host_id ON room.room (host_id);
CREATE INDEX ix_room_last_active_at ON room.room (last_active_at) WHERE status = 'OPEN';

ALTER TABLE room.room_member
  ADD COLUMN last_seen_at timestamptz NOT NULL;

CREATE INDEX ix_room_member_user_id ON room.room_member (user_id);

CREATE TABLE room.room_ban (
  room_id uuid NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_room_ban PRIMARY KEY (room_id, user_id),
  CONSTRAINT fk_room_ban_room_id FOREIGN KEY (room_id) REFERENCES room.room (id)
);

CREATE TABLE room.room_invite (
  room_id uuid NOT NULL,
  user_id uuid NOT NULL,
  invited_by uuid NOT NULL,
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  CONSTRAINT pk_room_invite PRIMARY KEY (room_id, user_id),
  CONSTRAINT fk_room_invite_room_id FOREIGN KEY (room_id) REFERENCES room.room (id)
);

CREATE INDEX ix_room_invite_user_id ON room.room_invite (user_id);
