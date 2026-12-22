# BandUp v2 design

Nguồn tham chiếu giao diện cho web và app. Đây không phải code chạy trong frontend.

| Thư mục | Nội dung |
|---|---|
| [system/](system/README.md) | Token, component mẫu, [logo](system/logo.md), [mascot Bu](system/mascot.md) |
| `screens/` | 74 file màn hình và thành phần (`*.dc.html`), `canvas.json`, CSS, logo và icon dùng trong màn |

- **Màu chuẩn:** [system/tokens.css](system/tokens.css), bản hồng pastel đã duyệt. Các màn trong `screens/` dùng chung file này.
- File `.dc.html` có cú pháp mẫu `{{...}}` và `<sc-for>`, mở thẳng bằng trình duyệt sẽ không hiển thị đúng. Đọc chúng để lấy cấu trúc, nội dung, class và token.
- Tên người, email và số liệu trong màn hình là dữ liệu mẫu.
- Màn nào có, màn nào thiếu cho BAND-36: [coverage.md](coverage.md).
- Giấy phép của font, icon và thư viện kèm theo: [THIRD-PARTY.md](THIRD-PARTY.md).

## Một số quyết định thiết kế cần biết khi code

- **Đăng nhập:** Google, Facebook và Microsoft (cấu hình qua Better Auth). Thiết kế chỉ ghi tên, logo từng hãng lấy từ bộ nhận diện chính thức của họ.
- **Thanh bên thu gọn được** thành dải 76px. Màn Tài khoản đang hiển thị trạng thái thu gọn. Nên lưu lựa chọn này cho từng người dùng.
- **Ngôn ngữ giao diện:** tiếng Việt mặc định, có English. Ô chọn ngôn ngữ nằm trên navbar trang giới thiệu.
- **Điểm do AI chấm** luôn ghi "ước tính". Kết quả thi có bảng 4 ô chắc/phân vân × đúng/sai, nổi bật ô "chắc mà sai".
- **Phòng thi:** không có nút thừa, chỉ chuyển câu, đánh dấu và nộp bài.
- **Mascot Bu** chỉ dùng ở các khoảnh khắc (chào, ăn mừng, lỗi, khoá PRO) và trong vai giám khảo phòng Nói, không đặt ở các màn làm việc.
- **Số câu từng phần Nghe** (8/12/15) vẫn là giả định, cần đối chiếu đề mẫu ULIS.

## Danh sách màn hình

### 1 · Bắt đầu & tài khoản

- `Main.dc.html` — Trang giới thiệu (/)
- `Login.dc.html` — Đăng nhập (/auth/login)
- `Onboarding.dc.html` — Đăng ký + đặt mục tiêu
- `Account.dc.html` — Tài khoản & cài đặt (/account)
- `ResetPassword.dc.html` — Quên / đặt lại mật khẩu
- `OnboardingHabit.dc.html` — Đăng ký · bước 3 thói quen
- `ProLocked.dc.html` — Tính năng AI bị khoá (tài khoản thường)
- `NotFound.dc.html` — Không tìm thấy trang (404)

### 2 · Học hằng ngày

- `Home.dc.html` — Trang chủ (/home)
- `Vocab.dc.html` — Kho từ
- `ReviewEnVi.dc.html` — Ôn từ: Anh → Việt
- `ReviewViEn.dc.html` — Ôn từ: Việt → Anh (gõ)
- `VocabImport.dc.html` — Nhập file từ vựng
- `Topic.dc.html` — Chủ đề VSTEP
- `IdeaBefore.dc.html` — Biến ý thành câu · trước khi nộp
- `IdeaAfter.dc.html` — Biến ý thành câu · sau khi nộp
- `IdeaTopics.dc.html` — Biến ý thành câu · chọn câu hỏi
- `VocabAdd.dc.html` — Thêm / sửa mục từ
- `ReviewDone.dc.html` — Ôn từ · hoàn thành buổi ôn

### 3 · Luyện kỹ năng

- `Practice.dc.html` — Luyện kỹ năng
- `ReadingPractice.dc.html` — Luyện Đọc · có giải thích
- `ListeningPractice.dc.html` — Luyện Nghe theo phần
- `Dictation.dc.html` — Dictation
- `WritingPractice.dc.html` — Luyện Viết · đang làm
- `WritingResult.dc.html` — Kết quả Viết
- `SpeakingRoom.dc.html` — Phòng nói 2D · luyện
- `SpeakingResult.dc.html` — Kết quả Nói
- `TestDetail.dc.html` — Chi tiết đề (/test/[skill]/[id])
- `WritingPick.dc.html` — Viết · chọn đề
- `SpeakingSetup.dc.html` — Nói · chọn chế độ và chủ đề
- `DictationList.dc.html` — Dictation · chọn bài

### 4 · Thi thử & tiến độ

- `ExamLobby.dc.html` — Thi thử · trước khi vào
- `ExamListening.dc.html` — Phòng thi · Nghe
- `ExamReading.dc.html` — Phòng thi · Đọc
- `ExamWriting.dc.html` — Phòng thi · Viết
- `ExamSpeaking.dc.html` — Phòng thi · Nói
- `ResultConfirm.dc.html` — Kết quả · xác nhận phân vân
- `Result.dc.html` — Kết quả thi thử
- `Progress.dc.html` — Tiến độ
- `History.dc.html` — Lịch sử làm bài
- `ExamBreak.dc.html` — Phòng thi · chuyển kỹ năng
- `ExamSubmit.dc.html` — Phòng thi · xác nhận nộp bài
- `ExamReview.dc.html` — Xem lại bài (/history/[id])

### 5 · Quản trị đề

- `ReviewQueue.dc.html` — Đề chờ duyệt
- `ImportExam.dc.html` — Nhập đề · duyệt OCR
- `Flagged.dc.html` — Câu hỏi tự báo lỗi
- `AdminOverview.dc.html` — Quản trị & chi phí AI
- `AIGenerate.dc.html` — Sinh đề bằng AI
- `ImportUpload.dc.html` — Nhập đề · bước 1 tải lên
- `AdminUsers.dc.html` — Người dùng & vai trò
- `AdminContent.dc.html` — Nội dung cũ (blog, flashcard, dictation, phòng)

### 6 · IELTS giữ nguyên

- `Blog.dc.html` — Blog
- `Room.dc.html` — Phòng học chung
- `FlashcardIelts.dc.html` — Flashcard IELTS
- `BlogDetail.dc.html` — Blog · bài viết
- `BlogEditor.dc.html` — Blog · viết / sửa bài
- `FlashcardLearn.dc.html` — Flashcard · học thẻ
- `FlashcardTest.dc.html` — Flashcard · kiểm tra

### 7 · App Android & nhắc học

- `AHome.dc.html` — App · Trang chủ
- `AReview.dc.html` — App · Ôn từ Việt → Anh
- `AIdea.dc.html` — App · Biến ý thành câu
- `AFeedback.dc.html` — App · Phản hồi sau khi nộp
- `AListen.dc.html` — App · Luyện nghe ngắn
- `ASpeak.dc.html` — App · Luyện nói ngắn
- `AProgress.dc.html` — App · Tiến độ & chuỗi
- `AProfile.dc.html` — App · Hồ sơ & nhắc học
- `EmailReminder.dc.html` — Email nhắc học
- `ALogin.dc.html` — App · Đăng nhập
- `AVocab.dc.html` — App · Kho từ
- `ASpeakResult.dc.html` — App · Kết quả nói ngắn
- `ADone.dc.html` — App · Xong mục tiêu ngày

### 0 · Thành phần dùng chung

- `Sidebar.dc.html` — Thanh bên (dùng chung)
- `TopChips.dc.html` — Chip đầu trang (dùng chung)
- `PhoneTabs.dc.html` — Thanh tab app (dùng chung)
