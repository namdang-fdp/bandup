-- BAND-29: readers report articles and comments. A report goes with what it is about.

CREATE TABLE community.report (
  id uuid NOT NULL,
  reporter_id uuid,
  post_id uuid,
  comment_id uuid,
  reason text NOT NULL,
  note text,
  status text NOT NULL,
  created_at timestamptz NOT NULL,
  closed_at timestamptz,
  closed_by uuid,
  CONSTRAINT pk_report PRIMARY KEY (id),
  CONSTRAINT fk_report_post_id FOREIGN KEY (post_id) REFERENCES community.post (id) ON DELETE CASCADE,
  CONSTRAINT fk_report_comment_id FOREIGN KEY (comment_id) REFERENCES community.comment (id) ON DELETE CASCADE,
  CONSTRAINT ck_report_target CHECK (num_nonnulls(post_id, comment_id) = 1),
  CONSTRAINT ck_report_reason
    CHECK (reason IN ('SPAM', 'OFFENSIVE', 'WRONG', 'COPYRIGHT', 'PRIVATE_INFO', 'OTHER')),
  CONSTRAINT ck_report_note CHECK (char_length(note) <= 500),
  CONSTRAINT ck_report_status CHECK (status IN ('OPEN', 'RESOLVED', 'DISMISSED')),
  CONSTRAINT ck_report_closed CHECK ((status = 'OPEN') = (closed_at IS NULL)),
  -- A closed report forgets who sent it after 90 days.
  CONSTRAINT ck_report_reporter CHECK (reporter_id IS NOT NULL OR status <> 'OPEN')
);

CREATE INDEX ix_report_post_id ON community.report (post_id);
CREATE INDEX ix_report_comment_id ON community.report (comment_id);

-- One learner has one open report about one thing.
CREATE UNIQUE INDEX uq_report_open ON community.report (reporter_id, post_id, comment_id) NULLS NOT DISTINCT
  WHERE status = 'OPEN';
