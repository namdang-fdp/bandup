# BAND-107: Lần đầu vào web và lần đầu mở từng tính năng

**Chờ owner duyệt, chưa code · 28/12/2026** · Kaneo BAND-107

## Mục đích

Người mới trả lời vài câu ngắn rồi vào ngay một việc hợp với mình. Sau đó, mỗi tính năng tự giới thiệu ở lần mở đầu tiên, ngay cạnh nút cần bấm. Không có tour dài qua cả web.

Owner đã chốt: hai lớp như trên, 9 tính năng có hướng dẫn, tài khoản cũ chỉ thấy lớp 2.

## Lớp 1: lần đầu vào

Trang riêng `/welcome`, không có menu. Mỗi màn một câu hỏi, có thanh tiến độ, nút quay lại và "Bỏ qua".

| Màn | Câu hỏi | Lưu khi bấm Tiếp tục |
|---|---|---|
| 1 | Bạn chuẩn bị cho kỳ thi nào? VSTEP hoặc IELTS | Chưa lưu: máy chủ không nhận kỳ thi mà thiếu mức |
| 2 | Bạn muốn đạt mức nào? Kèm ngày thi, không bắt buộc | Kỳ thi, mức, ngày thi. Mốc `GOAL` |
| 3 | Mỗi ngày bạn học được bao lâu? 10, 20 hoặc 40 phút. Kèm nhắc qua email, tắt sẵn | Thói quen học. Mốc `HABIT` |
| 4 | Bạn đang ở đâu? Bài kiểm tra nhanh, nhập điểm cũ, hoặc để sau | Mốc `START` |
| 5 | Một việc đầu tiên, một nút chính, và "Về trang chủ" | Không lưu |

- **Bỏ qua** đi tới màn sau và vẫn ghi mốc, nên không bị hỏi lại. Bỏ qua ở màn 1 là bỏ luôn màn 2.
- **Rời giữa chừng:** lần sau vào `/home` thì mở lại ở mốc đầu tiên còn thiếu. Rời ở màn 2 thì quay về màn 1.
- **Chọn bài kiểm tra nhanh** thì đó là việc đầu tiên: ghi `START`, mở luôn phần đầu tiên chưa làm (thường là Nghe), không có màn 5. Nộp xong thì về `/placement` như hiện nay để làm phần còn lại.
- **Chọn điểm cũ** thì form điểm cũ đang có ở `/placement` mở ngay trong màn 4. Lưu xong mới ghi `START` và sang màn 5.
- **Bài kiểm tra nhanh chỉ hiện** khi mục tiêu không phải IELTS và đã có đề được chọn, đúng luật hiện có của `/placement`. Không thì màn 4 còn hai lựa chọn.

### Việc đầu tiên ở màn 5

Lấy dòng đầu tiên khớp:

| Khi | Gợi ý |
|---|---|
| Vừa nhập điểm cũ | Luyện đề, lọc sẵn kỹ năng thấp điểm nhất. Bằng điểm thì theo thứ tự Nghe, Đọc, Viết, Nói |
| Còn từ 30 ngày trở xuống tới ngày thi, Thi thử đang mở và có đề | Thi thử |
| Có mục tiêu | Luyện đề, lọc sẵn phần Đọc |
| Còn lại, hoặc danh sách định gợi ý đang trống | Kho bộ thẻ |

### Vào `/welcome` từ đâu

`/home` là nơi mọi lần đăng nhập đi qua, kể cả Google. Trang này xem mốc: thiếu `GOAL`, `HABIT` hoặc `START` thì chuyển sang `/welcome`. Nhờ vậy sửa luôn lỗi người đăng ký bằng Google không gặp bước mục tiêu.

- Chỉ `/home` chuyển hướng. Link mời vào phòng, link bộ thẻ và bài đang làm mở thẳng như cũ.
- Trang đã ghi để quay lại sau khi liên kết Google (`takeReturn`) được ưu tiên trước.
- Admin không gặp: họ đã được đưa sang `/admin`.
- `/account/goal` giữ nguyên để đổi mục tiêu. Hai chỗ đang đưa người mới tới đó chuyển sang `/welcome`: `check-inbox.tsx` và `auth/src/http/navigation.ts`.

## Lớp 2: lần đầu mở từng tính năng

Bu hiện một thẻ nhỏ cạnh nút thật, nút đó có viền sáng. Không phủ tối trang, nên người học bấm luôn vào nút cũng được. Nút **?** cạnh tiêu đề trang mở lại hướng dẫn bất cứ lúc nào.

Tên và chữ dưới đây khớp chữ đang có trên trang. Hướng dẫn không nhắc lại câu trang đã ghi sẵn.

| Trang | Bước | Chỉ vào | Tiêu đề | Lời |
|---|---|---|---|---|
| Luyện đề `/practice` | 1 | Hàng kỹ năng | Chọn kỹ năng muốn luyện | Bấm một kỹ năng để chỉ xem đề của phần đó. |
| | 2 | Đề đầu tiên | Không cần làm hết cả đề | Mở đề ra, bạn chọn phần muốn làm và có tính giờ hay không. |
| Thi thử `/mock-exams` | 1 | Đề đầu tiên | Rảnh trọn buổi rồi hãy thi | Vào thi là đồng hồ chạy, kể cả khi bạn đóng trang. Trước đó có sảnh để thử tai nghe. |
| Luyện nghe `/listening` | 1 | Bài đầu tiên | Hai cách luyện một đoạn | Nghe chép: gõ lại từng câu. Nói theo: AI chấm phát âm của bạn. |
| | 2 | Ô chọn bậc | Khó quá thì đổi bậc | Chọn bậc để chỉ thấy đoạn vừa sức. |
| Phòng nói `/speaking` | 1 | Bắt đầu | Chưa vào phòng ngay đâu | Bạn chọn chủ đề, giám khảo, giọng rồi thử micro. Chưa nói gì thì không mất lượt. |
| Từ vựng `/review` | 1 | Ô có nút Ôn ngay | Mỗi từ ôn theo hai chiều | Nhớ nghĩa và gõ lại từ. Mỗi chiều có lịch ôn riêng. |
| | 2 | Bộ lọc danh sách | Xem riêng từ khó | Chọn Từ khó để ôn những từ bạn hay vấp. |
| Bộ thẻ `/decks` | 1 | Kho bộ thẻ | Lấy sẵn một bộ | Lưu một bộ về là có từ để ôn ngay. |
| | 2 | Tạo bộ | Hoặc gom từ của riêng bạn | Từ sắp quên sẽ tự hiện ở trang Từ vựng. |
| Biến ý thành câu `/ideas` | 1 | Câu hỏi đầu tiên | Viết vài câu là đủ | Bu sửa bài và chỉ từ tiếng Anh cho chỗ bạn viết tiếng Việt. |
| | 2 | Từ bạn còn thiếu | Từ thiếu gom về đây | Bấm Lưu để đưa từ đó vào bộ thẻ. |
| Phòng học `/rooms` | 1 | Tạo phòng | Rủ bạn vào học cùng | Tạo phòng rồi gửi link hoặc mã cho bạn bè. |
| | 2 | Ô tìm phòng | Bạn có mã phòng? | Dán mã hoặc link vào đây để vào thẳng. |
| | 3 | Học một mình | Muốn học một mình? | Vào đây, không ai khác vào phòng của bạn. |
| Giải đấu tuần `/league` | 1 | Tab Bạn bè | Chỉ muốn đua với bạn bè? | Mở tab này để so XP với riêng bạn của bạn. |
| | 2 | XP tính thế nào? | XP đến từ đâu? | Bấm vào đây để xem việc nào được bao nhiêu XP. |

Khi code, từng câu phải được so lại với hành vi thật của trang, nhất là "Từ khó" và "Học một mình".

### Luật hiện

- Tự hiện một lần cho mỗi tài khoản, trên mọi máy. **Ghi mốc ngay khi thẻ hiện ra**, nên rời trang giữa chừng cũng không bị nhắc lại.
- Chỗ cần chỉ không có trên trang thì bỏ qua bước đó. Không còn bước nào thì không hiện, không ghi mốc và không có nút ?.
- Trang trống của Từ vựng đã tự giải thích, nên chưa hiện. Có từ đến hạn thì mới hiện.
- Tính năng đang tắt với người đó (`SPEAKING_ROOM`, `IDEA_FEEDBACK`, `ROOMS`, `MOCK_EXAM`) thì không có hướng dẫn. Chờ máy chủ trả lời xong rồi mới xét, vì `useOpen` tạm coi là mở. `SHADOWING` tắt thì lời của Luyện nghe bỏ câu "Nói theo".
- Hướng dẫn chỉ gắn vào 9 trang danh sách. Trang làm bài, thi thử, phòng nói và phòng học không có nên không thể hiện nhầm.

### Dùng được với mọi người

- Thẻ là hộp thoại không chặn trang. Focus vào thẻ khi người học chưa đứng ở ô nào. Esc hoặc "Bỏ qua" để đóng, rồi focus về nút đang được chỉ.
- Trình đọc màn hình đọc "Bước 1 trên 2", tiêu đề và lời.
- Ở 390 px, thẻ nằm dưới hoặc trên nút, không tràn màn hình. Nút ? cạnh tiêu đề, không chen vào hàng nút.
- Bật giảm chuyển động thì màn đổi ngay, Bu đứng yên, viền sáng không nhấp nháy.
- Đủ tiếng Việt và tiếng Anh.

## Lưu trạng thái

Một bảng, mỗi mốc một dòng, chỉ thêm:

```sql
-- identity V11
CREATE TABLE identity.onboarding_mark (
  user_id uuid NOT NULL,
  mark text NOT NULL,
  marked_at timestamptz NOT NULL,
  CONSTRAINT pk_onboarding_mark PRIMARY KEY (user_id, mark),
  CONSTRAINT fk_onboarding_mark_user_id
    FOREIGN KEY (user_id) REFERENCES identity.app_user (id) ON DELETE CASCADE,
  CONSTRAINT ck_onboarding_mark_mark CHECK (mark IN (
    'GOAL', 'HABIT', 'START',
    'PRACTICE', 'MOCK_EXAM', 'LISTENING', 'SPEAKING', 'REVIEW',
    'DECKS', 'IDEAS', 'ROOMS', 'LEAGUE'
  ))
);
```

- Migration thêm `GOAL`, `HABIT`, `START` cho mọi `app_user` đang có, nên tài khoản cũ không gặp lớp 1. `app_user` được tạo ở lần gọi máy chủ đầu tiên. Ai đã đăng ký mà chưa từng vào web thì vẫn được chào như người mới.
- Đọc: `ProfileResponse` thêm danh sách `onboarding`, chỉ trả ra. Hồ sơ đã được tải trước mọi trang, nên không thêm lượt gọi và `/home` không nháy. `PUT /profile` không nhận trường này nên không xoá được mốc.
- Ghi: `PUT /api/v1/profile/onboarding/{mark}`, gọi lại không sao. Ghi mốc hỏng thì trang vẫn dùng bình thường.

## Quyết định tôi tự chọn, xin owner xem

| # | Câu hỏi | Chọn | Lý do, phương án khác |
|---|---|---|---|
| Q1 | Nhắc qua email bật sẵn hay tắt sẵn? | Tắt sẵn | Người học tự đồng ý nhận thư. Bật sẵn thì nhiều người quay lại hơn nhưng dễ bị coi là thư rác |
| Q2 | Số phút mỗi ngày | 10, 20, 40 | Đúng ba mức đang có. Bản vẽ cũ có 5 phút, cần đổi cả luật lưu |
| Q3 | Có bắt buộc trả lời không? | Không | Màn nào cũng bỏ qua được, như bước mục tiêu hiện nay |
| Q4 | Khi nào coi là đã xem hướng dẫn? | Ngay khi thẻ hiện | Không làm phiền lần hai. Đổi lại, ai rời giữa chừng phải bấm ? để xem tiếp |
| Q5 | Có phủ tối trang không? | Không | Người đã biết dùng thì bấm luôn |
| Q6 | Sát ngày thi là bao lâu? | 30 ngày | Đủ để thi thử rồi còn thời gian sửa |

## Không làm

- Hỏi ngôn ngữ giải thích của AI và nhập file từ vựng, dù bản vẽ cũ có. Cả hai đã có chỗ riêng.
- Trang admin để sửa lời hướng dẫn, thống kê số người bỏ giữa chừng.

## Kiểm thử

- Backend: thêm mốc hai lần, mốc lạ bị từ chối, tài khoản cũ đủ ba mốc sau migration, `PUT /profile` không đổi mốc, chỉ đọc và ghi mốc của mình.
- Frontend: tiếp tục đúng màn, Google vào `/home` thì sang `/welcome`, người cũ và người có trang quay lại không bị chuyển, IELTS không có bài kiểm tra nhanh, đủ bốn dòng gợi ý, thiếu chỗ chỉ thì không hiện, tính năng tắt thì không hiện, Esc trả focus, nút ? mở lại.
- Auth: link xác minh email đưa tới `/welcome`.
- Smoke: đi hết lớp 1 và một hướng dẫn, ở 390 px và máy tính.
