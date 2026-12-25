-- BAND-82: learners answer a question, in Vietnamese where a word is missing, and keep those words.

-- The text of a question is never edited: answers point at it. Better words are a new row.
CREATE TABLE vocabulary.idea_question (
  id uuid NOT NULL,
  position int NOT NULL,
  topic text NOT NULL,
  kind text NOT NULL,
  prompt_en text NOT NULL,
  prompt_vi text NOT NULL,
  created_at timestamptz NOT NULL,
  CONSTRAINT pk_idea_question PRIMARY KEY (id),
  CONSTRAINT uq_idea_question_position UNIQUE (position),
  CONSTRAINT ck_idea_question_topic
    CHECK (topic IN ('ENVIRONMENT', 'EDUCATION', 'TECHNOLOGY', 'HEALTH', 'TRAVEL', 'FAMILY')),
  CONSTRAINT ck_idea_question_kind CHECK (kind IN ('SPEAKING_1', 'SPEAKING_3', 'WRITING'))
);

-- Nothing has written to idea_exercise or missing_term yet.
ALTER TABLE vocabulary.idea_exercise
  DROP COLUMN topic_prompt_id,
  ADD COLUMN question_id uuid NOT NULL,
  ADD COLUMN language text NOT NULL,
  ADD COLUMN model text,
  ADD COLUMN prompt_version int,
  ADD COLUMN error text,
  ADD CONSTRAINT fk_idea_exercise_question_id
    FOREIGN KEY (question_id) REFERENCES vocabulary.idea_question (id),
  ADD CONSTRAINT ck_idea_exercise_target_level CHECK (target_level IN ('B1', 'B2', 'C1')),
  ADD CONSTRAINT ck_idea_exercise_language CHECK (language IN ('vi', 'en'));

CREATE INDEX ix_idea_exercise_question_id ON vocabulary.idea_exercise (question_id);
CREATE INDEX ix_idea_exercise_user_id ON vocabulary.idea_exercise (user_id);
CREATE INDEX ix_idea_exercise_created_at ON vocabulary.idea_exercise (created_at);

-- One answer at a time waits for the AI, however often a learner clicks.
CREATE UNIQUE INDEX uq_idea_exercise_waiting
  ON vocabulary.idea_exercise (user_id) WHERE status = 'SUBMITTED';

-- Deleting a card, or its whole deck, only makes the word unsaved again.
ALTER TABLE vocabulary.missing_term
  DROP CONSTRAINT fk_missing_term_idea_exercise_id,
  ADD CONSTRAINT fk_missing_term_idea_exercise_id
    FOREIGN KEY (idea_exercise_id) REFERENCES vocabulary.idea_exercise (id) ON DELETE CASCADE,
  DROP CONSTRAINT fk_missing_term_vocab_item_id,
  ADD CONSTRAINT fk_missing_term_vocab_item_id
    FOREIGN KEY (vocab_item_id) REFERENCES vocabulary.vocab_item (id) ON DELETE SET NULL;

-- Written for BandUp, not taken from an exam or a book.
INSERT INTO vocabulary.idea_question (id, position, topic, kind, prompt_en, prompt_vi, created_at) VALUES
  ('00000000-0000-7000-8000-000000000701', 1, 'ENVIRONMENT', 'SPEAKING_1',
   'What do you usually do to protect the environment in your daily life?',
   'Hằng ngày bạn thường làm gì để bảo vệ môi trường?', now()),
  ('00000000-0000-7000-8000-000000000702', 2, 'ENVIRONMENT', 'SPEAKING_1',
   'Is recycling popular where you live? Why or why not?',
   'Nơi bạn sống mọi người có hay tái chế không? Vì sao?', now()),
  ('00000000-0000-7000-8000-000000000703', 3, 'ENVIRONMENT', 'SPEAKING_3',
   'How does air pollution affect people in your city?',
   'Ô nhiễm không khí ảnh hưởng thế nào tới người dân ở thành phố của bạn?', now()),
  ('00000000-0000-7000-8000-000000000704', 4, 'ENVIRONMENT', 'WRITING',
   'Write two sentences about who should protect the environment.',
   'Viết hai câu về việc ai nên bảo vệ môi trường.', now()),
  ('00000000-0000-7000-8000-000000000705', 5, 'EDUCATION', 'SPEAKING_1',
   'Which subject did you enjoy most at school, and why?',
   'Hồi đi học bạn thích môn nào nhất, vì sao?', now()),
  ('00000000-0000-7000-8000-000000000706', 6, 'EDUCATION', 'SPEAKING_1',
   'Do you prefer studying alone or with friends?',
   'Bạn thích học một mình hay học cùng bạn bè?', now()),
  ('00000000-0000-7000-8000-000000000707', 7, 'EDUCATION', 'SPEAKING_3',
   'Why do many students find it hard to speak English with confidence?',
   'Vì sao nhiều học sinh thấy khó tự tin nói tiếng Anh?', now()),
  ('00000000-0000-7000-8000-000000000708', 8, 'EDUCATION', 'WRITING',
   'Write two or three sentences about one good and one bad side of online classes.',
   'Viết hai hoặc ba câu về một điểm hay và một điểm dở của lớp học trực tuyến.', now()),
  ('00000000-0000-7000-8000-000000000709', 9, 'TECHNOLOGY', 'SPEAKING_1',
   'What do you use your phone for most often?',
   'Bạn hay dùng điện thoại vào việc gì nhất?', now()),
  ('00000000-0000-7000-8000-000000000710', 10, 'TECHNOLOGY', 'SPEAKING_1',
   'Which app would be difficult for you to live without?',
   'Ứng dụng nào mà thiếu nó bạn sẽ thấy khó sống?', now()),
  ('00000000-0000-7000-8000-000000000711', 11, 'TECHNOLOGY', 'SPEAKING_3',
   'How has technology changed the way families spend time together?',
   'Công nghệ đã thay đổi cách các gia đình dành thời gian cho nhau như thế nào?', now()),
  ('00000000-0000-7000-8000-000000000712', 12, 'TECHNOLOGY', 'WRITING',
   'Write two sentences giving your opinion: should children have their own phones?',
   'Viết hai câu nêu ý kiến của bạn: trẻ em có nên có điện thoại riêng không?', now()),
  ('00000000-0000-7000-8000-000000000713', 13, 'HEALTH', 'SPEAKING_1',
   'What do you do to stay healthy?',
   'Bạn làm gì để giữ sức khoẻ?', now()),
  ('00000000-0000-7000-8000-000000000714', 14, 'HEALTH', 'SPEAKING_1',
   'How do you relax after a stressful day?',
   'Sau một ngày căng thẳng, bạn thư giãn bằng cách nào?', now()),
  ('00000000-0000-7000-8000-000000000715', 15, 'HEALTH', 'SPEAKING_3',
   'Why do so many office workers have poor sleep?',
   'Vì sao nhiều người làm văn phòng ngủ không ngon?', now()),
  ('00000000-0000-7000-8000-000000000716', 16, 'HEALTH', 'WRITING',
   'Write two or three sentences to advise a friend who eats too much fast food.',
   'Viết hai hoặc ba câu khuyên một người bạn hay ăn đồ ăn nhanh.', now()),
  ('00000000-0000-7000-8000-000000000717', 17, 'TRAVEL', 'SPEAKING_1',
   'Describe a place in Vietnam that you would like to visit again.',
   'Kể về một nơi ở Việt Nam mà bạn muốn quay lại.', now()),
  ('00000000-0000-7000-8000-000000000718', 18, 'TRAVEL', 'SPEAKING_1',
   'What do you always pack when you travel?',
   'Đi chơi xa, bạn luôn mang theo những gì?', now()),
  ('00000000-0000-7000-8000-000000000719', 19, 'TRAVEL', 'SPEAKING_3',
   'What problems can too many tourists bring to a small town?',
   'Quá đông khách du lịch có thể gây ra những vấn đề gì cho một thị trấn nhỏ?', now()),
  ('00000000-0000-7000-8000-000000000720', 20, 'TRAVEL', 'WRITING',
   'Write two or three sentences to invite a foreign friend to your hometown.',
   'Viết hai hoặc ba câu mời một người bạn nước ngoài về quê bạn chơi.', now()),
  ('00000000-0000-7000-8000-000000000721', 21, 'FAMILY', 'SPEAKING_1',
   'Who does most of the housework in your family?',
   'Trong nhà bạn, ai làm việc nhà nhiều nhất?', now()),
  ('00000000-0000-7000-8000-000000000722', 22, 'FAMILY', 'SPEAKING_1',
   'What does your family usually do at the weekend?',
   'Cuối tuần gia đình bạn thường làm gì?', now()),
  ('00000000-0000-7000-8000-000000000723', 23, 'FAMILY', 'SPEAKING_3',
   'Why do some young people move out of their parents'' home early?',
   'Vì sao một số người trẻ ra ở riêng sớm?', now()),
  ('00000000-0000-7000-8000-000000000724', 24, 'FAMILY', 'WRITING',
   'Write two sentences about something your parents taught you.',
   'Viết hai câu về một điều bố mẹ đã dạy bạn.', now());
