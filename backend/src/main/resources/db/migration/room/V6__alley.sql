-- The alley with other people in it: a room of another kind, which nobody runs.

-- The default lets the running version open rooms while this one starts.
ALTER TABLE room.room
  ADD COLUMN kind text NOT NULL DEFAULT 'STUDY',
  ALTER COLUMN host_id DROP NOT NULL,
  ADD CONSTRAINT ck_room_kind CHECK (kind IN ('STUDY', 'ALLEY')),
  ADD CONSTRAINT ck_room_host CHECK ((kind = 'ALLEY') = (host_id IS NULL));

CREATE INDEX ix_room_alley ON room.room (id) WHERE kind = 'ALLEY' AND status = 'OPEN';

-- One row that everybody who enters or leaves an alley locks first, so that two people never get the
-- last place and nobody is in two alleys.
CREATE TABLE room.alley_gate (
  id int NOT NULL,
  CONSTRAINT pk_alley_gate PRIMARY KEY (id),
  CONSTRAINT ck_alley_gate_one CHECK (id = 1)
);

INSERT INTO room.alley_gate (id) VALUES (1);

-- Who wants to be seen by name only. No row means everything is shown.
CREATE TABLE room.alley_choice (
  user_id uuid NOT NULL,
  name_only boolean NOT NULL,
  CONSTRAINT pk_alley_choice PRIMARY KEY (user_id)
);

-- Without anybody in it, three people reported the learner within a day: no microphone and no chat
-- in the alley until an administrator has looked. Everything else stays open to them.
ALTER TABLE room.call_lock ALTER COLUMN locked_by DROP NOT NULL;
