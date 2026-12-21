-- BAND-12 V1 baseline for schema "content". Source: docs/architecture/db/content.sql (BAND-6 design).
-- Rules: no cross-schema foreign keys, text + CHECK instead of enums, every in-schema FK is indexed.

CREATE TABLE content.test (
  id uuid NOT NULL,
  exam_code text NOT NULL,
  kind text NOT NULL,
  title text NOT NULL,
  description text,
  difficulty text,
  duration_seconds int,
  status text NOT NULL,
  source_type text NOT NULL,
  source_ref text,
  derived_from_test_id uuid,
  created_by uuid NOT NULL,
  published_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_test PRIMARY KEY (id),
  CONSTRAINT fk_test_derived_from_test_id FOREIGN KEY (derived_from_test_id) REFERENCES content.test (id),
  CONSTRAINT ck_test_exam_code CHECK (exam_code IN ('IELTS', 'VSTEP')),
  CONSTRAINT ck_test_kind CHECK (kind IN ('FULL', 'SKILL', 'PART')),
  CONSTRAINT ck_test_status CHECK (status IN ('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED')),
  CONSTRAINT ck_test_source_type CHECK (source_type IN ('OFFICIAL_SAMPLE', 'BOOK', 'COMMUNITY', 'AI_GENERATED', 'CRAWLED')),
  CONSTRAINT ck_test_duration_seconds CHECK (duration_seconds IS NULL OR duration_seconds > 0),
  CONSTRAINT ck_test_published_at CHECK (status <> 'PUBLISHED' OR published_at IS NOT NULL)
);

CREATE INDEX ix_test_derived_from_test_id ON content.test (derived_from_test_id);

CREATE TABLE content.section (
  id uuid NOT NULL,
  test_id uuid NOT NULL,
  order_index int NOT NULL,
  skill text NOT NULL,
  part_code text NOT NULL,
  title text,
  instructions text,
  duration_seconds int,
  content jsonb,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_section PRIMARY KEY (id),
  CONSTRAINT uq_section_order UNIQUE (test_id, order_index),
  CONSTRAINT fk_section_test_id FOREIGN KEY (test_id) REFERENCES content.test (id),
  CONSTRAINT ck_section_skill CHECK (skill IN ('LISTENING', 'READING', 'WRITING', 'SPEAKING')),
  CONSTRAINT ck_section_duration_seconds CHECK (duration_seconds IS NULL OR duration_seconds > 0)
);

CREATE TABLE content.question_group (
  id uuid NOT NULL,
  section_id uuid NOT NULL,
  order_index int NOT NULL,
  question_type text NOT NULL,
  instructions text,
  content jsonb,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_question_group PRIMARY KEY (id),
  CONSTRAINT uq_question_group_order UNIQUE (section_id, order_index),
  CONSTRAINT fk_question_group_section_id FOREIGN KEY (section_id) REFERENCES content.section (id)
);

CREATE TABLE content.question (
  id uuid NOT NULL,
  group_id uuid NOT NULL,
  order_index int NOT NULL,
  number int NOT NULL,
  prompt jsonb NOT NULL,
  answer_key jsonb,
  explanation jsonb,
  points numeric(6,2) NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_question PRIMARY KEY (id),
  CONSTRAINT uq_question_order UNIQUE (group_id, order_index),
  CONSTRAINT fk_question_group_id FOREIGN KEY (group_id) REFERENCES content.question_group (id),
  CONSTRAINT ck_question_points CHECK (points >= 0)
);

CREATE TABLE content.media_asset (
  id uuid NOT NULL,
  section_id uuid,
  group_id uuid,
  question_id uuid,
  kind text NOT NULL,
  object_key text NOT NULL,
  mime_type text NOT NULL,
  duration_ms int,
  size_bytes bigint,
  order_index int NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_media_asset PRIMARY KEY (id),
  CONSTRAINT fk_media_asset_section_id FOREIGN KEY (section_id) REFERENCES content.section (id),
  CONSTRAINT fk_media_asset_group_id FOREIGN KEY (group_id) REFERENCES content.question_group (id),
  CONSTRAINT fk_media_asset_question_id FOREIGN KEY (question_id) REFERENCES content.question (id),
  CONSTRAINT ck_media_asset_kind CHECK (kind IN ('AUDIO', 'IMAGE')),
  CONSTRAINT ck_media_asset_owner CHECK (num_nonnulls(section_id, group_id, question_id) = 1),
  CONSTRAINT ck_media_asset_duration_ms CHECK (duration_ms IS NULL OR duration_ms >= 0),
  CONSTRAINT ck_media_asset_size_bytes CHECK (size_bytes IS NULL OR size_bytes >= 0)
);

CREATE INDEX ix_media_asset_section_id ON content.media_asset (section_id);
CREATE INDEX ix_media_asset_group_id ON content.media_asset (group_id);
CREATE INDEX ix_media_asset_question_id ON content.media_asset (question_id);

CREATE TABLE content.test_review (
  id uuid NOT NULL,
  test_id uuid NOT NULL,
  action text NOT NULL,
  actor_id uuid NOT NULL,
  note text,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_test_review PRIMARY KEY (id),
  CONSTRAINT fk_test_review_test_id FOREIGN KEY (test_id) REFERENCES content.test (id),
  CONSTRAINT ck_test_review_action CHECK (action IN ('SUBMIT', 'APPROVE', 'REQUEST_CHANGES', 'PUBLISH', 'ARCHIVE'))
);

CREATE INDEX ix_test_review_test_id ON content.test_review (test_id);

CREATE TABLE content.question_flag (
  id uuid NOT NULL,
  question_id uuid NOT NULL,
  reason text NOT NULL,
  detail jsonb,
  status text NOT NULL,
  resolved_by uuid,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_question_flag PRIMARY KEY (id),
  CONSTRAINT fk_question_flag_question_id FOREIGN KEY (question_id) REFERENCES content.question (id),
  CONSTRAINT ck_question_flag_reason CHECK (reason IN ('LOW_CORRECT_RATE', 'HIGH_CORRECT_RATE', 'DISTRACTOR_TRAP', 'USER_REPORT')),
  CONSTRAINT ck_question_flag_status CHECK (status IN ('OPEN', 'RESOLVED', 'DISMISSED'))
);

CREATE INDEX ix_question_flag_question_id ON content.question_flag (question_id);

CREATE TABLE content.import_job (
  id uuid NOT NULL,
  source_type text NOT NULL,
  source_ref text,
  status text NOT NULL,
  test_id uuid,
  requested_by uuid NOT NULL,
  background_job_id uuid,
  error text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_import_job PRIMARY KEY (id),
  CONSTRAINT fk_import_job_test_id FOREIGN KEY (test_id) REFERENCES content.test (id),
  CONSTRAINT ck_import_job_status CHECK (status IN ('UPLOADED', 'EXTRACTING', 'NEEDS_REVIEW', 'COMPLETED', 'FAILED'))
);

CREATE INDEX ix_import_job_test_id ON content.import_job (test_id);

CREATE TABLE content.import_file (
  id uuid NOT NULL,
  import_job_id uuid NOT NULL,
  order_index int NOT NULL,
  object_key text NOT NULL,
  mime_type text NOT NULL,
  page_count int,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_import_file PRIMARY KEY (id),
  CONSTRAINT fk_import_file_import_job_id FOREIGN KEY (import_job_id) REFERENCES content.import_job (id),
  CONSTRAINT ck_import_file_page_count CHECK (page_count IS NULL OR page_count >= 0)
);

CREATE INDEX ix_import_file_import_job_id ON content.import_file (import_job_id);

CREATE TABLE content.generation_job (
  id uuid NOT NULL,
  exam_code text NOT NULL,
  spec jsonb NOT NULL,
  status text NOT NULL,
  test_id uuid,
  requested_by uuid NOT NULL,
  model text,
  prompt_version text,
  background_job_id uuid,
  error text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_generation_job PRIMARY KEY (id),
  CONSTRAINT fk_generation_job_test_id FOREIGN KEY (test_id) REFERENCES content.test (id),
  CONSTRAINT ck_generation_job_status CHECK (status IN ('QUEUED', 'RUNNING', 'NEEDS_REVIEW', 'COMPLETED', 'FAILED')),
  CONSTRAINT ck_generation_job_exam_code CHECK (exam_code IN ('IELTS', 'VSTEP'))
);

CREATE INDEX ix_generation_job_test_id ON content.generation_job (test_id);

CREATE TABLE content.topic (
  id uuid NOT NULL,
  exam_code text NOT NULL,
  skill text NOT NULL,
  slug text NOT NULL,
  title_vi text NOT NULL,
  title_en text NOT NULL,
  status text NOT NULL,
  source_type text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT pk_topic PRIMARY KEY (id),
  CONSTRAINT uq_topic_slug UNIQUE (exam_code, skill, slug),
  CONSTRAINT ck_topic_skill CHECK (skill IN ('WRITING', 'SPEAKING')),
  CONSTRAINT ck_topic_status CHECK (status IN ('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED')),
  CONSTRAINT ck_topic_exam_code CHECK (exam_code IN ('IELTS', 'VSTEP'))
);

CREATE TABLE content.topic_prompt (
  id uuid NOT NULL,
  topic_id uuid NOT NULL,
  level text NOT NULL,
  prompt_en text NOT NULL,
  prompt_vi text,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_topic_prompt PRIMARY KEY (id),
  CONSTRAINT fk_topic_prompt_topic_id FOREIGN KEY (topic_id) REFERENCES content.topic (id),
  CONSTRAINT ck_topic_prompt_level CHECK (level IN ('B1', 'B2', 'C1'))
);

CREATE INDEX ix_topic_prompt_topic_id ON content.topic_prompt (topic_id);

CREATE TABLE content.topic_idea (
  id uuid NOT NULL,
  topic_id uuid NOT NULL,
  order_index int NOT NULL,
  idea_vi text NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_topic_idea PRIMARY KEY (id),
  CONSTRAINT fk_topic_idea_topic_id FOREIGN KEY (topic_id) REFERENCES content.topic (id)
);

CREATE INDEX ix_topic_idea_topic_id ON content.topic_idea (topic_id);

CREATE TABLE content.topic_expression (
  id uuid NOT NULL,
  idea_id uuid NOT NULL,
  level text NOT NULL,
  text_en text NOT NULL,
  translation_vi text NOT NULL,
  explanation jsonb,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_topic_expression PRIMARY KEY (id),
  CONSTRAINT fk_topic_expression_idea_id FOREIGN KEY (idea_id) REFERENCES content.topic_idea (id),
  CONSTRAINT ck_topic_expression_level CHECK (level IN ('B1', 'B2', 'C1'))
);

CREATE INDEX ix_topic_expression_idea_id ON content.topic_expression (idea_id);

CREATE TABLE content.sentence_frame (
  id uuid NOT NULL,
  topic_id uuid NOT NULL,
  level text NOT NULL,
  frame_en text NOT NULL,
  translation_vi text NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_sentence_frame PRIMARY KEY (id),
  CONSTRAINT fk_sentence_frame_topic_id FOREIGN KEY (topic_id) REFERENCES content.topic (id)
);

CREATE INDEX ix_sentence_frame_topic_id ON content.sentence_frame (topic_id);
