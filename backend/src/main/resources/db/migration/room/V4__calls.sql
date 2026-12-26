-- BAND-28: calls inside a room. The provider forwards the media, these tables say who may get what.

CREATE TABLE room.call_seat (
  id uuid NOT NULL,
  room_id uuid NOT NULL,
  user_id uuid NOT NULL,
  session_hash text NOT NULL,
  line text,
  entered_at timestamptz NOT NULL,
  seen_at timestamptz NOT NULL,
  left_at timestamptz,
  CONSTRAINT pk_call_seat PRIMARY KEY (id),
  CONSTRAINT fk_call_seat_room_id FOREIGN KEY (room_id) REFERENCES room.room (id) ON DELETE CASCADE
);

-- A second tab takes the seat over, and nobody is in two calls.
CREATE UNIQUE INDEX uq_call_seat_user_id ON room.call_seat (user_id) WHERE left_at IS NULL;
CREATE INDEX ix_call_seat_room_id ON room.call_seat (room_id) WHERE left_at IS NULL;
CREATE INDEX ix_call_seat_room_id_all ON room.call_seat (room_id);
CREATE INDEX ix_call_seat_left_at ON room.call_seat (left_at);

-- cut: the provider has to end it (DUE) or did (DONE) without the browser's help.
CREATE TABLE room.call_track (
  id uuid NOT NULL,
  seat_id uuid NOT NULL,
  source text NOT NULL,
  mid text NOT NULL,
  live boolean NOT NULL,
  muted boolean NOT NULL,
  opened_at timestamptz NOT NULL,
  closed_at timestamptz,
  cut text,
  CONSTRAINT pk_call_track PRIMARY KEY (id),
  CONSTRAINT fk_call_track_seat_id FOREIGN KEY (seat_id) REFERENCES room.call_seat (id) ON DELETE CASCADE,
  CONSTRAINT ck_call_track_source CHECK (source IN ('MIC', 'CAMERA', 'SCREEN')),
  CONSTRAINT ck_call_track_cut CHECK (cut IS NULL OR (closed_at IS NOT NULL AND cut IN ('DUE', 'DONE')))
);

CREATE UNIQUE INDEX uq_call_track_source ON room.call_track (seat_id, source) WHERE closed_at IS NULL;
CREATE INDEX ix_call_track_seat_id ON room.call_track (seat_id);
CREATE INDEX ix_call_track_cut_due ON room.call_track (closed_at) WHERE cut = 'DUE';

CREATE TABLE room.call_view (
  id uuid NOT NULL,
  seat_id uuid NOT NULL,
  track_id uuid NOT NULL,
  mid text,
  quality text NOT NULL,
  opened_at timestamptz NOT NULL,
  closed_at timestamptz,
  cut text,
  CONSTRAINT pk_call_view PRIMARY KEY (id),
  CONSTRAINT fk_call_view_seat_id FOREIGN KEY (seat_id) REFERENCES room.call_seat (id) ON DELETE CASCADE,
  CONSTRAINT fk_call_view_track_id FOREIGN KEY (track_id) REFERENCES room.call_track (id) ON DELETE CASCADE,
  CONSTRAINT ck_call_view_quality CHECK (quality IN ('HIGH', 'LOW')),
  CONSTRAINT ck_call_view_cut CHECK (cut IS NULL OR (closed_at IS NOT NULL AND cut IN ('DUE', 'DONE')))
);

CREATE UNIQUE INDEX uq_call_view_track_id ON room.call_view (seat_id, track_id) WHERE closed_at IS NULL;
CREATE INDEX ix_call_view_seat_id ON room.call_view (seat_id);
CREATE INDEX ix_call_view_track_id ON room.call_view (track_id);
CREATE INDEX ix_call_view_cut_due ON room.call_view (closed_at) WHERE cut = 'DUE';

-- Whose picture and voice a learner does not want, in every room.
CREATE TABLE room.call_hidden (
  user_id uuid NOT NULL,
  hidden_id uuid NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_call_hidden PRIMARY KEY (user_id, hidden_id)
);

-- Whom an administrator keeps out of calls.
CREATE TABLE room.call_lock (
  user_id uuid NOT NULL,
  locked_by uuid NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_call_lock PRIMARY KEY (user_id)
);

-- Estimated bytes the provider sent down, by hour.
CREATE TABLE room.call_usage (
  hour timestamptz NOT NULL,
  kind text NOT NULL,
  bytes bigint NOT NULL,
  CONSTRAINT pk_call_usage PRIMARY KEY (hour, kind),
  CONSTRAINT ck_call_usage_kind CHECK (kind IN ('AUDIO', 'VIDEO'))
);

-- What the provider itself counted, when it can be asked.
CREATE TABLE room.call_measure (
  month date NOT NULL,
  bytes bigint NOT NULL,
  measured_at timestamptz NOT NULL,
  CONSTRAINT pk_call_measure PRIMARY KEY (month)
);

CREATE TABLE room.call_minutes (
  user_id uuid NOT NULL,
  day date NOT NULL,
  minutes int NOT NULL,
  CONSTRAINT pk_call_minutes PRIMARY KEY (user_id, day)
);
