-- DEV SAMPLE data: invented placeholder text only, no real exam material.
INSERT INTO content.topic (id, exam_code, skill, slug, title_vi, title_en, status, source_type, created_at, updated_at) VALUES
  ('00000000-0000-7000-8000-000000000601', 'VSTEP', 'WRITING', 'dev-sample-city-life',
   'DEV SAMPLE: cuộc sống thành phố', 'DEV SAMPLE: city life', 'PUBLISHED', 'COMMUNITY', now(), now()),
  ('00000000-0000-7000-8000-000000000602', 'IELTS', 'SPEAKING', 'dev-sample-hobbies',
   'DEV SAMPLE: sở thích', 'DEV SAMPLE: hobbies', 'PUBLISHED', 'COMMUNITY', now(), now());

INSERT INTO content.topic_prompt (id, topic_id, level, prompt_en, prompt_vi, created_at) VALUES
  ('00000000-0000-7000-8000-000000000611', '00000000-0000-7000-8000-000000000601', 'B2',
   'DEV SAMPLE prompt: describe one advantage of living in a city.', NULL, now()),
  ('00000000-0000-7000-8000-000000000612', '00000000-0000-7000-8000-000000000602', 'B2',
   'DEV SAMPLE prompt: talk about a hobby you enjoy.', NULL, now());

INSERT INTO content.topic_idea (id, topic_id, order_index, idea_vi, created_at) VALUES
  ('00000000-0000-7000-8000-000000000621', '00000000-0000-7000-8000-000000000601', 1, 'DEV SAMPLE: nhiều cơ hội việc làm', now()),
  ('00000000-0000-7000-8000-000000000622', '00000000-0000-7000-8000-000000000602', 1, 'DEV SAMPLE: thư giãn sau giờ làm', now());
