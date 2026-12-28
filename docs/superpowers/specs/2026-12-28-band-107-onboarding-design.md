# BAND-107: Lần đầu vào web và lần đầu mở từng tính năng

**Owner duyệt ngày 28/12/2026** · Kaneo BAND-107

## Mục đích

Người mới trả lời vài câu ngắn rồi vào ngay một việc hợp với mình. Sau đó, mỗi tính năng tự giới thiệu ở lần mở đầu tiên, bằng một dialog có hình chuyển động. Không có tour dài qua cả web.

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
| Vừa nhập điểm cũ, thấp nhất là Nói | Phòng nói, vì Luyện đề không có phần Nói. Phòng nói đang tắt thì xét các dòng dưới |
| Còn từ 30 ngày trở xuống tới ngày thi, Thi thử đang mở và có đề | Thi thử |
| Có mục tiêu | Luyện đề, lọc sẵn phần Đọc |
| Còn lại, hoặc danh sách định gợi ý đang trống | Kho bộ thẻ |

### Vào `/welcome` từ đâu

`/home` là nơi mọi lần đăng nhập đi qua, kể cả Google. Trang này xem mốc: thiếu `GOAL`, `HABIT` hoặc `START` thì chuyển sang `/welcome`. Nhờ vậy sửa luôn lỗi người đăng ký bằng Google không gặp bước mục tiêu.

- Chỉ `/home` chuyển hướng. Link mời vào phòng, link bộ thẻ và bài đang làm mở thẳng như cũ.
- Trang đã ghi để quay lại sau khi liên kết Google (`takeReturn`) được ưu tiên trước.
- Admin không gặp: họ đã được đưa sang `/admin`.
- `/account/goal` giữ nguyên để đổi mục tiêu. Hai chỗ đang đưa người mới tới đó chuyển sang `/home`, để chỉ có một nơi quyết định: `check-inbox.tsx` và `auth/src/http/navigation.ts`.

## Lớp 2: lần đầu mở từng tính năng

Bản đầu chỉ vào từng nút trên trang. Owner bỏ hướng đó: nút đã rõ, cái người học chưa biết là bấm vào thì **nhận được gì**. Nay mỗi tính năng có một dialog lớn với 2 hoặc 3 hình, mỗi hình diễn lại một kết quả thật của tính năng.

| Trang | Hình | Tiêu đề |
|---|---|---|
| Luyện đề `/practice` | Câu sai và lời giải | Sai câu nào, hiểu ngay câu đó |
| | 40 ô câu hỏi, ba ô "chắc mà sai" | Tìm ra những câu bạn chắc mà vẫn sai |
| | Bài viết được sửa, bốn tiêu chí | Bài Viết được Bu chữa từng chỗ |
| Thi thử `/mock-exams` | Đồng hồ và bốn phần thi | Ngồi trọn một buổi thi |
| | Bốn điểm thành điểm chung và bậc | Biết mình đang ở bậc nào |
| Luyện nghe `/listening` | Câu được chép lại, từ sai hiện đỏ | Tai bạn sót từ nào, lộ ngay từ đó |
| | Sóng âm, phiên âm, âm cần sửa | Sửa phát âm tới từng âm |
| Phòng nói `/speaking` | Giám khảo đặt câu hỏi | Ngồi đối diện giám khảo |
| | Ba phòng và các giọng | Chọn phòng, chọn giọng, rồi vào |
| | Câu của người học được nói lại hay hơn | Nói xong là biết sửa gì |
| Từ vựng `/review` | Đường nhớ và ba lần ôn | Từ quay lại đúng lúc bạn sắp quên |
| | Lật thẻ và gõ từ | Nhớ để hiểu, và nhớ để dùng |
| Bộ thẻ `/decks` | Năm bộ thẻ | Lấy một bộ về là học được ngay |
| | Ghép cặp | Một bộ thẻ, sáu cách học |
| | Hai cột thành thẻ | Có sẵn danh sách từ? Dán vào là xong |
| Biến ý thành câu `/ideas` | Từ tiếng Việt lật thành tiếng Anh | Bí từ thì cứ viết tiếng Việt |
| | Ba câu cùng một ý | Vẫn ý đó, lên một bậc |
| | Hai lần viết | Lần sau hết bí |
| Phòng học `/rooms` | Hạ Long, đồng hồ, bốn người | Học cùng nhau, dù mỗi người một nơi |
| | Năm cảnh, ba tiếng nền | Đổi chỗ ngồi học trong một giây |
| | Bảng chăm nhất và lịch hẹn | Có hẹn thì khó bỏ |
| Giải đấu tuần `/league` | Người học vượt lên nhóm thăng hạng | Mỗi tuần một cuộc đua mới |
| | Ba huy hiệu | Từ Đồng lên Bạc, rồi Vàng |
| | Bốn cách có XP | Mỗi từ, mỗi câu đều thành XP |

- **Không dùng chữ "AI"** trong các dialog. Chỗ nào cần người làm thì là Bu. Điểm vẫn ghi "ước tính". Các ghi chú "AI ước tính" ở trang kết quả và trang riêng tư giữ nguyên.
- **Hình dựng bằng code**, không phải ảnh chụp màn hình: đổi theo ngôn ngữ, nét trên mọi máy. Ảnh giám khảo, phòng nói và cảnh học là file web đang dùng. Câu mẫu, tên và điểm là ví dụ.
- Mã của dialog chỉ tải khi mở, nên không làm nặng 9 trang.

### Luật hiện

- Tự hiện một lần cho mỗi tài khoản, trên mọi máy. **Ghi mốc ngay khi dialog mở**, nên rời trang giữa chừng cũng không bị nhắc lại.
- Nút **?** cạnh tiêu đề trang mở lại từ hình đầu.
- "Bỏ qua", dấu đóng, Esc và "Bắt đầu" đều chỉ đóng dialog, người học đứng ngay ở trang đó. Điện thoại không có dấu đóng vì nó che mất hình.
- Tính năng đang tắt với người đó (`SPEAKING_ROOM`, `IDEA_FEEDBACK`, `ROOMS`, `MOCK_EXAM`) thì không có dialog và không có nút ?. Chờ máy chủ trả lời xong rồi mới xét, vì `useOpen` tạm coi là mở. Riêng từng hình cũng vậy: `WRITING_GRADING` tắt thì bỏ hình bài Viết, `SHADOWING` tắt thì bỏ hình phát âm, `CALLS` tắt thì lời không nhắc gọi nhóm.
- Dialog chỉ gắn vào 9 trang danh sách. Trang làm bài, thi thử, phòng nói và phòng học không có nên không thể hiện nhầm.

### Dùng được với mọi người

- Dùng Dialog sẵn có: giữ focus bên trong, Esc đóng, đóng xong focus về nút ?.
- Trình đọc màn hình đọc "Hình 1 trên 3", tiêu đề và lời. Hình là trang trí nên bị ẩn với trình đọc.
- Ở 390 px, hình nằm trên, lời nằm dưới, nút không tràn.
- Bật giảm chuyển động thì hình hiện ngay trạng thái cuối.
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

## Các quyết định owner đã duyệt

| # | Câu hỏi | Chọn | Lý do, phương án khác |
|---|---|---|---|
| Q1 | Nhắc qua email bật sẵn hay tắt sẵn? | Tắt sẵn | Người học tự đồng ý nhận thư. Bật sẵn thì nhiều người quay lại hơn nhưng dễ bị coi là thư rác |
| Q2 | Số phút mỗi ngày | 10, 20, 40 | Đúng ba mức đang có. Bản vẽ cũ có 5 phút, cần đổi cả luật lưu |
| Q3 | Có bắt buộc trả lời không? | Không | Màn nào cũng bỏ qua được, như bước mục tiêu hiện nay |
| Q4 | Khi nào coi là đã xem? | Ngay khi dialog mở | Không làm phiền lần hai. Đổi lại, ai rời giữa chừng phải bấm ? để xem tiếp |
| Q5 | Gom 9 tính năng vào một tour? | Không | Lúc vừa đăng ký người ta chưa cần, sẽ bỏ qua hết |
| Q6 | Sát ngày thi là bao lâu? | 30 ngày | Đủ để thi thử rồi còn thời gian sửa |

## Không làm

- Hỏi ngôn ngữ giải thích của AI và nhập file từ vựng, dù bản vẽ cũ có. Cả hai đã có chỗ riêng.
- Trang admin để sửa lời hướng dẫn, thống kê số người bỏ giữa chừng.

## Kiểm thử

- Backend: thêm mốc hai lần, mốc lạ bị từ chối, tài khoản cũ đủ ba mốc sau migration, `PUT /profile` không đổi mốc, chỉ đọc và ghi mốc của mình.
- Frontend: tiếp tục đúng màn, Google vào `/home` thì sang `/welcome`, người cũ và người có trang quay lại không bị chuyển, IELTS không có bài kiểm tra nhanh, đủ bốn dòng gợi ý, dialog tự mở đúng một lần, tính năng tắt thì không hiện, bỏ hình của phần đang tắt, nút ? mở lại, mọi hình có đủ lời.
- Auth: link xác minh email đưa tới `/home`.
- Xem bằng mắt cả 24 hình ở máy tính và 390 px, hai ngôn ngữ.
