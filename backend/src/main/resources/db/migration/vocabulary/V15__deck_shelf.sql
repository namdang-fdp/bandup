-- BAND-137: whom a deck of the library is for and what it is about. Null for the words of a book,
-- which kind sorts, and for a deck a learner shared.
ALTER TABLE vocabulary.deck
  ADD COLUMN shelf text,
  ADD CONSTRAINT ck_deck_shelf CHECK (shelf IN (
    'BEGINNER_PEOPLE', 'BEGINNER_FOOD', 'BEGINNER_HOME', 'BEGINNER_DAILY',
    'BEGINNER_OUTSIDE', 'BEGINNER_LEISURE', 'WORK_OFFICE', 'WORK_HIRING',
    'WORK_BUSINESS', 'WORK_MONEY', 'WORK_SERVICE', 'WORK_TRADES',
    'EXAM_WRITING', 'EXAM_ACADEMIC', 'EXAM_PHRASES', 'EXAM_TOPICS',
    'B1_TOPICS'
  ));

ALTER TABLE vocabulary.deck_submission
  ADD COLUMN shelf text,
  ADD CONSTRAINT ck_deck_submission_shelf CHECK (shelf IN (
    'BEGINNER_PEOPLE', 'BEGINNER_FOOD', 'BEGINNER_HOME', 'BEGINNER_DAILY',
    'BEGINNER_OUTSIDE', 'BEGINNER_LEISURE', 'WORK_OFFICE', 'WORK_HIRING',
    'WORK_BUSINESS', 'WORK_MONEY', 'WORK_SERVICE', 'WORK_TRADES',
    'EXAM_WRITING', 'EXAM_ACADEMIC', 'EXAM_PHRASES', 'EXAM_TOPICS',
    'B1_TOPICS'
  ));

-- The decks written for BAND-136. A learner may use the same name, so only what came in a package
-- gets a place.
CREATE TEMPORARY TABLE deck_shelf (title text PRIMARY KEY, shelf text NOT NULL) ON COMMIT DROP;
INSERT INTO deck_shelf (title, shelf) VALUES
  ('Chào hỏi và làm quen', 'BEGINNER_PEOPLE'),
  ('Gia đình và họ hàng', 'BEGINNER_PEOPLE'),
  ('Tả ngoại hình một người', 'BEGINNER_PEOPLE'),
  ('Cảm xúc và tính cách', 'BEGINNER_PEOPLE'),
  ('Ăn uống: gọi món và nấu ăn', 'BEGINNER_FOOD'),
  ('Đi chợ và đồ ăn hằng ngày', 'BEGINNER_FOOD'),
  ('Vào bếp nấu ăn', 'BEGINNER_FOOD'),
  ('Gọi đồ uống ở quán', 'BEGINNER_FOOD'),
  ('Nhà ở và đồ đạc', 'BEGINNER_HOME'),
  ('Đồ dùng trong nhà', 'BEGINNER_HOME'),
  ('Quần áo và phụ kiện', 'BEGINNER_HOME'),
  ('Quần áo và mua sắm', 'BEGINNER_HOME'),
  ('Màu sắc, hình dạng và kích thước', 'BEGINNER_HOME'),
  ('Một ngày của tôi', 'BEGINNER_DAILY'),
  ('Thời gian và hẹn gặp', 'BEGINNER_DAILY'),
  ('20 động từ dùng mỗi ngày', 'BEGINNER_DAILY'),
  ('Nhiều, ít, bao nhiêu?', 'BEGINNER_DAILY'),
  ('10 cặp tính từ trái nghĩa', 'BEGINNER_DAILY'),
  ('Vị trí: ở đâu?', 'BEGINNER_DAILY'),
  ('Ở trường và trong lớp', 'BEGINNER_DAILY'),
  ('Môn học và đồ dùng học tập', 'BEGINNER_DAILY'),
  ('Hỏi đường và đi lại', 'BEGINNER_OUTSIDE'),
  ('Xe cộ và đi lại', 'BEGINNER_OUTSIDE'),
  ('Thời tiết và các mùa', 'BEGINNER_OUTSIDE'),
  ('Núi, biển và bầu trời', 'BEGINNER_OUTSIDE'),
  ('Con vật nuôi và con vật hoang dã', 'BEGINNER_OUTSIDE'),
  ('Sở thích và thể thao', 'BEGINNER_LEISURE'),
  ('Phim ảnh và âm nhạc', 'BEGINNER_LEISURE'),
  ('Lễ Tết và tiệc tùng', 'BEGINNER_LEISURE'),
  ('Cơ thể và đi khám bệnh', 'BEGINNER_LEISURE'),
  ('Khi gặp chuyện khẩn cấp', 'BEGINNER_LEISURE'),
  ('Một ngày ở văn phòng', 'WORK_OFFICE'),
  ('Họp và trao đổi công việc', 'WORK_OFFICE'),
  ('Viết email công việc', 'WORK_OFFICE'),
  ('Gọi điện và nhắn tin', 'WORK_OFFICE'),
  ('Trò chuyện với đồng nghiệp', 'WORK_OFFICE'),
  ('Cụm động từ nơi công sở', 'WORK_OFFICE'),
  ('Thuyết trình và nói về số liệu', 'WORK_OFFICE'),
  ('Đọc và báo cáo số liệu', 'WORK_OFFICE'),
  ('Phỏng vấn xin việc', 'WORK_HIRING'),
  ('Nghề nghiệp quanh ta', 'WORK_HIRING'),
  ('Nhân sự và quyền lợi', 'WORK_HIRING'),
  ('Marketing và bán hàng', 'WORK_BUSINESS'),
  ('Quản lý dự án', 'WORK_BUSINESS'),
  ('Đàm phán và hợp đồng', 'WORK_BUSINESS'),
  ('Lãnh đạo và làm việc nhóm', 'WORK_BUSINESS'),
  ('Khởi nghiệp', 'WORK_BUSINESS'),
  ('Tiền bạc và ngân hàng', 'WORK_MONEY'),
  ('Giao dịch ở ngân hàng', 'WORK_MONEY'),
  ('Kế toán và ngân sách', 'WORK_MONEY'),
  ('Chăm sóc khách hàng', 'WORK_SERVICE'),
  ('Làm việc ở khách sạn', 'WORK_SERVICE'),
  ('Phục vụ ở nhà hàng', 'WORK_SERVICE'),
  ('Hướng dẫn viên du lịch', 'WORK_SERVICE'),
  ('Đi công tác và khách sạn', 'WORK_SERVICE'),
  ('IT và làm phần mềm', 'WORK_TRADES'),
  ('Sản xuất, kho và giao hàng', 'WORK_TRADES'),
  ('Công trường và kỹ thuật', 'WORK_TRADES'),
  ('Làm việc trong ngành y', 'WORK_TRADES'),
  ('Thuê và mua bán nhà', 'WORK_TRADES'),
  ('Tả biểu đồ: lên, xuống, đi ngang', 'EXAM_WRITING'),
  ('Tả một quy trình', 'EXAM_WRITING'),
  ('Tả bản đồ và sự thay đổi', 'EXAM_WRITING'),
  ('Từ nối cho bài viết điểm cao', 'EXAM_WRITING'),
  ('Viết thư trong bài thi', 'EXAM_WRITING'),
  ('Nêu ý kiến và lập luận', 'EXAM_WRITING'),
  ('Động từ học thuật', 'EXAM_ACADEMIC'),
  ('Danh từ học thuật', 'EXAM_ACADEMIC'),
  ('Tính từ học thuật', 'EXAM_ACADEMIC'),
  ('Cụm động từ hay gặp trong bài thi', 'EXAM_PHRASES'),
  ('Make, do, have hay take?', 'EXAM_PHRASES'),
  ('Thành ngữ tự nhiên khi nói', 'EXAM_PHRASES'),
  ('Môi trường: ô nhiễm và khí hậu', 'EXAM_TOPICS'),
  ('Công nghệ và mạng xã hội', 'EXAM_TOPICS'),
  ('Giáo dục: học tập và thi cử', 'EXAM_TOPICS'),
  ('Khoa học và nghiên cứu', 'EXAM_TOPICS'),
  ('Sức khoẻ và lối sống', 'EXAM_TOPICS'),
  ('Thành phố và nông thôn', 'EXAM_TOPICS'),
  ('Truyền thông và quảng cáo', 'EXAM_TOPICS'),
  ('Văn hoá, nghệ thuật và lễ hội', 'EXAM_TOPICS'),
  ('Vấn đề xã hội', 'EXAM_TOPICS'),
  ('Kinh tế và tiêu dùng', 'EXAM_TOPICS'),
  ('Chính quyền và thế giới', 'EXAM_TOPICS'),
  ('Tâm lý và thói quen', 'EXAM_TOPICS'),
  ('Tội phạm và pháp luật', 'EXAM_TOPICS'),
  ('Nông nghiệp và thực phẩm', 'EXAM_TOPICS'),
  ('B1 · Vui chơi & giải trí', 'B1_TOPICS'),
  ('B1 · Học tập & làm việc', 'B1_TOPICS'),
  ('B1 · Đi lại & du lịch', 'B1_TOPICS'),
  ('B1 · Bạn bè & quan hệ', 'B1_TOPICS'),
  ('B1 · Mua bán & tiền bạc', 'B1_TOPICS'),
  ('B1 · Phát minh & khám phá', 'B1_TOPICS'),
  ('B1 · Giao tiếp & truyền thông', 'B1_TOPICS'),
  ('B1 · Con người & đời sống', 'B1_TOPICS'),
  ('B1 · Công việc & thu nhập', 'B1_TOPICS'),
  ('B1 · Cơ thể & lối sống', 'B1_TOPICS'),
  ('B1 · Sáng tạo & xây dựng', 'B1_TOPICS'),
  ('B1 · Thiên nhiên & vũ trụ', 'B1_TOPICS'),
  ('B1 · Cảm xúc & tính cách', 'B1_TOPICS'),
  ('B1 · Vấn đề & giải pháp', 'B1_TOPICS');

UPDATE vocabulary.deck d
SET shelf = p.shelf
FROM deck_shelf p
WHERE d.title = p.title AND d.kind IS NULL AND d.intake_item_id IS NOT NULL;

UPDATE vocabulary.deck_submission s
SET shelf = p.shelf
FROM deck_shelf p, vocabulary.deck d
WHERE s.title = p.title AND s.kind IS NULL
  AND d.id = s.deck_id AND d.intake_item_id IS NOT NULL;
