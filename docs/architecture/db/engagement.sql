-- Module engagement — schema "engagement". The streak has no table: it is worked out from daily_activity.
CREATE TABLE engagement.goal_setting (
  user_id            uuid PRIMARY KEY,
  target_minutes     int NOT NULL,             -- 10 | 20 | 40
  reminder_enabled   boolean NOT NULL,
  reminder_time      time NOT NULL,            -- on the learner's clock
  reminder_since     timestamptz,
  next_reminder_at   timestamptz,
  unsubscribe_token  text NOT NULL UNIQUE,
  updated_at         timestamptz NOT NULL
);

CREATE TABLE engagement.activity (
  source         text NOT NULL,                -- WORDS | SENTENCE | ATTEMPT | FOCUS (a study room, streak only)
  source_id      uuid NOT NULL,
  activity_date  date NOT NULL,
  user_id        uuid NOT NULL,
  seconds        int NOT NULL,
  answers        int NOT NULL,
  received_at    timestamptz NOT NULL,
  PRIMARY KEY (source, source_id, activity_date)
);

CREATE TABLE engagement.daily_activity (
  id              uuid PRIMARY KEY,
  user_id         uuid NOT NULL,
  activity_date   date NOT NULL,
  minutes         int NOT NULL,
  reviews_done    int NOT NULL,
  exercises_done  int NOT NULL,
  goal_met        boolean NOT NULL,
  xp              int NOT NULL,                -- sum of xp_item, up to the most of a day
  target_minutes  int,                         -- the goal on that day
  updated_at      timestamptz NOT NULL
);

CREATE TABLE engagement.xp_item (
  user_id        uuid NOT NULL,
  activity_date  date NOT NULL,
  source         text NOT NULL,                -- WORDS | SENTENCE | ATTEMPT
  item           text NOT NULL,                -- the card, sentence or test
  xp             int NOT NULL,
  PRIMARY KEY (user_id, activity_date, source, item)
);

CREATE TABLE engagement.xp_total (
  user_id     uuid PRIMARY KEY,
  xp          int NOT NULL,
  updated_at  timestamptz NOT NULL
);

CREATE TABLE engagement.badge (
  user_id    uuid NOT NULL,
  code       text NOT NULL,                    -- STREAK_3, WORDS_50, ...
  earned_on  date NOT NULL,
  PRIMARY KEY (user_id, code)
);

CREATE TABLE engagement.league_week (
  monday     date PRIMARY KEY,
  closed_at  timestamptz                       -- null for the one open week
);

CREATE TABLE engagement.league_member (
  user_id    uuid PRIMARY KEY,
  division   text NOT NULL,                    -- BRONZE | SILVER | GOLD
  joined_at  timestamptz                       -- null while not taking part
);

CREATE TABLE engagement.league_place (
  user_id   uuid NOT NULL,
  monday    date NOT NULL REFERENCES engagement.league_week (monday),
  group_no  int NOT NULL,
  xp        int,                               -- set with rank and outcome when the week closes
  rank      int,
  outcome   text,                              -- UP | STAY | DOWN
  PRIMARY KEY (user_id, monday)
);

CREATE TABLE engagement.friend_pair (
  user_id   uuid NOT NULL,                     -- the smaller id
  other_id  uuid NOT NULL,
  friends   boolean NOT NULL,
  blocked   boolean NOT NULL,
  revision  int NOT NULL,
  PRIMARY KEY (user_id, other_id)
);

CREATE TABLE engagement.reminder (
  id              uuid PRIMARY KEY,
  user_id         uuid NOT NULL,
  reminder_date   date NOT NULL,               -- UNIQUE (user_id, reminder_date)
  kind            text NOT NULL,               -- STREAK_RISK | GOAL_UNMET | START | LAST
  channel         text NOT NULL,               -- EMAIL | PUSH
  status          text NOT NULL,               -- SCHEDULED | SENT | SKIPPED | FAILED
  streak          int NOT NULL,
  minutes         int NOT NULL,
  target_minutes  int NOT NULL,
  scheduled_for   timestamptz NOT NULL,
  sent_at         timestamptz,
  created_at      timestamptz NOT NULL
);

CREATE TABLE engagement.notification (
  id           uuid PRIMARY KEY,               -- the id of what happened; a new one for comments
  user_id      uuid NOT NULL,
  type         text NOT NULL,                  -- TEST_PUBLISHED | TEST_RETURNED | TEST_ARCHIVED | PLAN_ENDING
                                               -- | POST_PUBLISHED | POST_RETURNED | POST_REMOVED | POST_COMMENTED | COMMENT_ANSWERED
                                               -- | ROOM_INVITATION | STUDY_REMINDER | SPEAKING_EARNED
  test_id      uuid,
  post_id      uuid,
  post_slug    text,                           -- address of the article, when it was public
  title        text,                           -- of the test, article or study time, at that time
  amount       integer NOT NULL DEFAULT 1,     -- comments it stands for: unread ones at one place share a row
  note         text,                           -- what the reviewer wrote
  plan_name    text,
  ends_at      timestamptz,                    -- of the plan or the invitation
  room_id      uuid,
  room_name    text,
  person_name  text,                           -- who invited
  starts_at    timestamptz,                    -- of the study time
  occurred_at  timestamptz NOT NULL,           -- kept for 90 days
  read_at      timestamptz
);

CREATE TABLE engagement.notification_comment ( -- comments a learner was told about, for 90 days
  user_id      uuid NOT NULL,
  comment_id   uuid NOT NULL,
  occurred_at  timestamptz NOT NULL,
  PRIMARY KEY (user_id, comment_id)
);

CREATE TABLE engagement.push_device (
  id            uuid PRIMARY KEY,
  user_id       uuid NOT NULL,
  platform      text NOT NULL,                -- ANDROID | WEB
  token         text NOT NULL UNIQUE,
  last_seen_at  timestamptz,
  revoked_at    timestamptz,
  created_at    timestamptz NOT NULL
);
