-- Module content — schema "content". Bản thiết kế (BAND-6), chưa phải migration Flyway.
-- Quy ước: snake_case, PK uuid v7, timestamptz UTC, trạng thái = text + CHECK,
-- không FK xuyên module (user id của identity chỉ lưu ID).

-- ===== catalog =====
CREATE TABLE content.test (
  id                    uuid PRIMARY KEY,
  exam_code             text NOT NULL,          -- IELTS | VSTEP
  kind                  text NOT NULL,          -- FULL | SKILL | PART
  title                 text NOT NULL,
  description           text,
  difficulty            text,                   -- theo adapter: B1|B2|C1 (VSTEP), band (IELTS)
  duration_seconds      int,
  status                text NOT NULL,          -- DRAFT | IN_REVIEW | PUBLISHED | ARCHIVED
  source_type           text NOT NULL,          -- OFFICIAL_SAMPLE | BOOK | COMMUNITY | AI_GENERATED | CRAWLED
  source_ref            text,
  derived_from_test_id  uuid REFERENCES content.test(id),
  created_by            uuid NOT NULL,
  published_at          timestamptz,
  created_at            timestamptz NOT NULL,
  updated_at            timestamptz NOT NULL
);

CREATE TABLE content.section (
  id                uuid PRIMARY KEY,
  test_id           uuid NOT NULL REFERENCES content.test(id),
  order_index       int NOT NULL,
  skill             text NOT NULL,              -- LISTENING | READING | WRITING | SPEAKING
  part_code         text NOT NULL,              -- adapter: VSTEP L1..L3, R1..R4, W1, W2, S1..S3
  title             text,
  instructions      text,
  duration_seconds  int,
  content           jsonb,                      -- passage, transcript, đề bài
  topic             text,                       -- chủ đề của phần (BAND-118), được phép trống; danh sách trong CHECK của V17
  created_at        timestamptz NOT NULL,
  updated_at        timestamptz NOT NULL
);

CREATE TABLE content.question_group (
  id             uuid PRIMARY KEY,
  section_id     uuid NOT NULL REFERENCES content.section(id),
  order_index    int NOT NULL,
  question_type  text NOT NULL,                 -- MCQ_SINGLE | GAP_FILL | MATCHING | TFNG | ESSAY | SPEAKING_PROMPT ...
  instructions   text,
  content        jsonb,
  created_at     timestamptz NOT NULL,
  updated_at     timestamptz NOT NULL
);

CREATE TABLE content.question (
  id           uuid PRIMARY KEY,
  group_id     uuid NOT NULL REFERENCES content.question_group(id),
  order_index  int NOT NULL,
  number       int NOT NULL,
  prompt       jsonb NOT NULL,
  answer_key   jsonb,
  explanation  jsonb,
  points       numeric(6,2) NOT NULL,
  created_at   timestamptz NOT NULL,
  updated_at   timestamptz NOT NULL
);

CREATE TABLE content.media_asset (
  id           uuid PRIMARY KEY,
  section_id   uuid REFERENCES content.section(id),
  group_id     uuid REFERENCES content.question_group(id),
  question_id  uuid REFERENCES content.question(id),
  kind         text NOT NULL,                   -- AUDIO | IMAGE | COVER (ảnh bìa, chỉ của section, tối đa một)
  object_key   text NOT NULL,
  mime_type    text NOT NULL,
  duration_ms  int,
  size_bytes   bigint,
  order_index  int NOT NULL,
  created_at   timestamptz NOT NULL
  -- CHECK (num_nonnulls(section_id, group_id, question_id) = 1)
);

CREATE TABLE content.test_snapshot (             -- hai lần gửi duyệt gần nhất
  id          uuid PRIMARY KEY,
  test_id     uuid NOT NULL REFERENCES content.test(id) ON DELETE CASCADE,
  content     jsonb NOT NULL,
  created_at  timestamptz NOT NULL
);

CREATE TABLE content.test_snapshot_file (
  snapshot_id  uuid NOT NULL REFERENCES content.test_snapshot(id) ON DELETE CASCADE,
  object_key   text NOT NULL,
  PRIMARY KEY (snapshot_id, object_key)
);

-- ===== review =====
CREATE TABLE content.test_review (
  id          uuid PRIMARY KEY,
  test_id     uuid NOT NULL REFERENCES content.test(id),
  action      text NOT NULL,                    -- SUBMIT | APPROVE | REQUEST_CHANGES | PUBLISH | ARCHIVE | WITHDRAW
  actor_id    uuid NOT NULL,
  note        text,
  created_at  timestamptz NOT NULL
);

CREATE TABLE content.question_flag (
  id           uuid PRIMARY KEY,
  test_id      uuid NOT NULL REFERENCES content.test(id),
  question_id  uuid REFERENCES content.question(id),   -- trống: báo cả đề
  reporter_id  uuid,                            -- bắt buộc khi người học báo và còn mở; xoá 90 ngày sau khi đóng
  reason       text NOT NULL,                   -- người học: WRONG_ANSWER | TYPO | BROKEN_MEDIA | COPYRIGHT | INAPPROPRIATE
                                                -- tự động: LOW_CORRECT_RATE | HIGH_CORRECT_RATE | DISTRACTOR_TRAP | USER_REPORT
  note         text,                            -- tối đa 500 ký tự, chỉ người duyệt đọc
  detail       jsonb,
  status       text NOT NULL,                   -- OPEN | RESOLVED | DISMISSED
  resolved_by  uuid,
  resolved_at  timestamptz,
  created_at   timestamptz NOT NULL
);
-- UNIQUE (reporter_id, test_id, question_id, reason) NULLS NOT DISTINCT, chỉ với dòng OPEN có người báo

-- ===== importing =====
CREATE TABLE content.import_job (
  id             uuid PRIMARY KEY,
  source_type    text NOT NULL,
  source_ref     text,
  status         text NOT NULL,                 -- UPLOADED | EXTRACTING | NEEDS_REVIEW | COMPLETED | FAILED
  test_id        uuid REFERENCES content.test(id),
  requested_by   uuid NOT NULL,
  background_job_id uuid,
  content_hash   text,                          -- chỉ có khi nhập bằng JSON
  exam_code      text,                          -- có thì là nhập bằng AI
  title          text,
  quota_held     boolean NOT NULL,              -- có giữ lượt của gói không, chốt lúc bấm
  step           text,                          -- READING | OUTLINE | COPYING
  steps_done     int NOT NULL,
  steps_total    int NOT NULL,
  error          text,
  error_file     text,
  marks          jsonb,                         -- chỗ cần xem lại, xoá khi đề xuất bản
  created_at     timestamptz NOT NULL,
  updated_at     timestamptz NOT NULL
);

CREATE TABLE content.import_file (
  id             uuid PRIMARY KEY,
  import_job_id  uuid REFERENCES content.import_job(id),  -- trống: chờ job dọn xoá
  order_index    int NOT NULL,
  role           text NOT NULL,                 -- TEST | ANSWERS
  name           text NOT NULL,
  object_key     text,                          -- trống với chữ dán, và sau 30 ngày
  mime_type      text NOT NULL,
  from_page      int,
  to_page        int,
  page_count     int,
  pages          jsonb,                         -- chữ từng trang, xoá khi đề xuất bản
  created_at     timestamptz NOT NULL,
  updated_at     timestamptz NOT NULL
);

-- Việc nhập hoặc sinh đề đang chạy, mỗi người một dòng
CREATE TABLE content.running_ai_work (
  user_id        uuid PRIMARY KEY,
  job_id         uuid NOT NULL,
  started_at     timestamptz NOT NULL
);

-- ===== generation =====
CREATE TABLE content.generation_job (
  id                uuid PRIMARY KEY,
  exam_code         text NOT NULL,
  spec              jsonb NOT NULL,             -- phần, bậc, chủ đề, id đề mẫu
  status            text NOT NULL,              -- RUNNING | COMPLETED | FAILED
  test_id           uuid REFERENCES content.test(id) ON DELETE SET NULL,
  requested_by      uuid NOT NULL,
  limited           boolean NOT NULL,           -- false với admin, chốt lúc bấm
  attempt           int NOT NULL,               -- tăng khi người dùng thử lại
  step              text,                       -- WRITING | SOLVING | SPEAKING | JOINING
  steps_done        int NOT NULL DEFAULT 0,
  steps_total       int NOT NULL DEFAULT 0,
  part              jsonb,                      -- phần đã đạt luật, xoá khi thành bản nháp
  marks             jsonb,                      -- chỗ cần xem lại, xoá khi xuất bản
  error             text,
  created_at        timestamptz NOT NULL,
  updated_at        timestamptz NOT NULL
);

-- Âm thanh của phần Nghe do AI viết, có khoá từ trước khi đọc
CREATE TABLE content.generation_audio (
  id             uuid PRIMARY KEY,
  generation_id  uuid REFERENCES content.generation_job(id) ON DELETE SET NULL,
  kind           text NOT NULL,                 -- PIECE | JOINED
  order_index    int NOT NULL,
  speaker        text,                          -- NARRATOR | WOMAN_1 | MAN_1 | WOMAN_2 | MAN_2
  text           text,                          -- đúng chữ đã đọc, chỉ có ở PIECE
  pause_ms       int NOT NULL,                  -- khoảng lặng sau đoạn
  object_key     text NOT NULL UNIQUE,
  size_bytes     bigint,                        -- trống: chưa có trong kho
  created_at     timestamptz NOT NULL,
  updated_at     timestamptz NOT NULL,          -- lần cuối cấp URL ghi
  UNIQUE (generation_id, kind, order_index)
);

-- Lượt sinh trong ngày của người duyệt, sống lâu hơn việc sinh đề
CREATE TABLE content.generation_try (
  id          uuid PRIMARY KEY,
  user_id     uuid NOT NULL,
  created_at  timestamptz NOT NULL
);

-- ===== topic =====
CREATE TABLE content.topic (
  id           uuid PRIMARY KEY,
  exam_code    text NOT NULL,
  skill        text NOT NULL,                   -- WRITING | SPEAKING
  slug         text NOT NULL,
  title_vi     text NOT NULL,
  title_en     text NOT NULL,
  status       text NOT NULL,                   -- DRAFT | IN_REVIEW | PUBLISHED | ARCHIVED
  source_type  text NOT NULL,
  created_at   timestamptz NOT NULL,
  updated_at   timestamptz NOT NULL
);

CREATE TABLE content.topic_prompt (
  id          uuid PRIMARY KEY,
  topic_id    uuid NOT NULL REFERENCES content.topic(id),
  level       text NOT NULL,                    -- B1 | B2 | C1
  prompt_en   text NOT NULL,
  prompt_vi   text,
  created_at  timestamptz NOT NULL
);

CREATE TABLE content.topic_idea (
  id           uuid PRIMARY KEY,
  topic_id     uuid NOT NULL REFERENCES content.topic(id),
  order_index  int NOT NULL,
  idea_vi      text NOT NULL,
  created_at   timestamptz NOT NULL
);

CREATE TABLE content.topic_expression (
  id              uuid PRIMARY KEY,
  idea_id         uuid NOT NULL REFERENCES content.topic_idea(id),
  level           text NOT NULL,                -- B1 | B2 | C1
  text_en         text NOT NULL,
  translation_vi  text NOT NULL,
  explanation     jsonb,
  created_at      timestamptz NOT NULL
);

CREATE TABLE content.sentence_frame (
  id              uuid PRIMARY KEY,
  topic_id        uuid NOT NULL REFERENCES content.topic(id),
  level           text NOT NULL,
  frame_en        text NOT NULL,
  translation_vi  text NOT NULL,
  created_at      timestamptz NOT NULL
);

-- ===== lesson (BAND-85) =====
-- Bài nghe ngắn để luyện từng câu, không phải đề thi.
CREATE TABLE content.lesson (
  id                  uuid PRIMARY KEY,
  title               text NOT NULL,
  topic               text NOT NULL,            -- IDIOM | DAILY_LIFE | FILM | SCIENCE | GRAMMAR
  level               text NOT NULL,            -- A2 | B1 | B2 | C1
  source_name         text NOT NULL,
  source_url          text NOT NULL,
  media_kind          text NOT NULL,            -- AUDIO | VIDEO
  media_object_key    text NOT NULL,
  poster_object_key   text,
  burned_in_captions  boolean NOT NULL,         -- phụ đề in sẵn trong hình, trình phát phải che
  transcript          text NOT NULL,
  transcript_status   text NOT NULL,            -- IDLE | DRAFTING | FAILED
  status              text NOT NULL,            -- DRAFT | PUBLISHED | ARCHIVED
  created_by          uuid NOT NULL,
  published_at        timestamptz,
  created_at          timestamptz NOT NULL,
  updated_at          timestamptz NOT NULL
);
