# BAND-118: Luyện đề chọn theo phần

**Owner đã duyệt hướng ngày 28/12/2026, bản mẫu đã sửa theo góp ý ngày 29/12/2026, spec đã duyệt ngày 29/12/2026** · Kaneo BAND-118

Bản mẫu bấm thử nằm ngoài Git, trên máy owner: `~/orca/workspaces/bandup/.mockups/band-118.html`. Bố cục và nút bấm làm theo bản mẫu.

## Vấn đề

Người học chọn tab Đọc nhưng thấy thẻ "đủ bốn kỹ năng · 166 phút". Bộ lọc hiện hiểu là "đề nào có phần Đọc", mà IELTS Đọc chỉ nằm trong đề trọn bộ. Người chỉ muốn luyện Phần 1 và 2 phải mở từng đề rồi bỏ chọn phần thừa.

Đo trên production ngày 28/12/2026:

- 22 đề đã đăng, gồm 28 bài đọc lẻ. 4 đề Nghe IELTS dạng `SKILL` trùng từng câu với phần Nghe của 4 đề `FULL`.
- Không đề nào có `topic` hay `difficulty`, nên hai bộ lọc đó luôn ra trống.
- 16 bài đọc VSTEP chỉ có tên "Passage 1" tới "Passage 4".

## Kết quả cần có

- Mỗi thẻ là đúng những phần người học đã chọn.
- Từ thẻ tới màn làm bài mất hai lần bấm.
- Trang không có chữ giải thích cách dùng. Nút phải tự rõ.

**Không làm:** trang Luyện nghe và Kho bộ thẻ (task sau), đổi màn làm bài, luyện Nói (có phòng nói riêng), gộp phần của nhiều đề khác nhau.

## Phương án

| | Cách | Đánh giá |
|---|---|---|
| A | Mỗi thẻ là một phần | Muốn làm Phần 1 và 2 phải mở hai lần |
| B | Mỗi đề một hàng, có nút từng phần | Vẫn là chọn đề trước |
| **C** | **Chọn phần trước, thẻ đổi theo** | Owner chọn |

## Giao diện

### Tab Nghe, Đọc, Viết

- Hàng nút: `Phần 1`, `Phần 2`, … và `Cả đề`. Viết dùng `Task 1`, `Task 2`. Số nút theo cấu trúc kỳ thi trong `exam-structure.ts`.
- Chưa chọn gì: mỗi phần một thẻ. Chọn từ một phần trở lên: mỗi đề một thẻ, gộp đúng các phần đó. Đề thiếu một phần đã chọn thì không hiện.
- `Cả đề` chọn hết các phần, bấm lần nữa thì bỏ hết. Không phần nào được chọn khi mở trang lần đầu.
- Lựa chọn nhớ trên máy theo kỳ thi và kỹ năng. Cùng lúc ghi vào địa chỉ trang (`parts=1,2`), địa chỉ thắng. Các tham số `skill`, `exam`, `title` giữ như cũ vì trang chào và trang Tiến độ đang dùng.
- Bên phải: chọn dạng câu hỏi và ô tìm theo tên bài hoặc tên đề. Bỏ bộ lọc chủ đề và độ khó. Dùng `Select` của shadcn, không dùng thẻ `select` của trình duyệt.
- Thẻ gồm: bìa có nhãn phần, tên bài, số phút, tên đề, các dạng câu hỏi. Thẻ gộp hiện bìa và tên của từng phần.
- Đã nộp mọi phần trên thẻ: hiện điểm lần gần nhất và xếp cuối. Thẻ gộp chỉ hiện "Đã làm". Phần Viết chưa chấm cũng chỉ hiện "Đã làm".
- Phần không có tên, hoặc tên chỉ là "Passage 1", "Part 1", "Writing Task 1" và tương tự: tên thẻ là tên đề, và không lặp tên đề ở dòng dưới.

### Bảng bắt đầu

Bấm thẻ thì mở `Dialog`: các phần cùng kỹ năng của đề đó, chọn sẵn đúng phần trên thẻ, công tắc tính giờ (mặc định tắt), nút `Bắt đầu Phần 1 và 2`. Gọi `POST /attempts` như hiện nay, kể cả các lỗi đang được xử lý ở `practice-test.tsx` (`TEST_NOT_OPEN`, giới hạn số lần).

Đang có lượt làm dở của đúng đề đó thì bảng hiện "Làm tiếp" trước, như trang cũ.

Trang `/practice/[testId]` giữ nguyên để link cũ và nút "Làm lại" còn chạy. Trang này không còn được mở từ danh sách.

### Tab Tất cả

1. Bài đang làm dở, dùng `OpenAttempt` như hiện nay.
2. **Hôm nay làm bài này**: một bài lớn, lý do, `Bắt đầu`, `Đổi bài khác`.
3. Mỗi kỹ năng một kệ kéo ngang, tối đa 8 bài chưa làm, có `Xem tất cả`. Kệ là danh sách cuộn của trình duyệt có scroll-snap, có nút lùi và tới, không thêm thư viện.

Chọn bài gợi ý theo thứ tự, lấy bài đầu tiên tìm được và chưa làm:

| Thứ tự | Điều kiện | Lý do hiện ra |
|---|---|---|
| 1 | `GET /analytics/progress` có phần yếu (`weak.status` là đã tìm thấy) | "Bạn đúng 12/30 câu ở Phần 2" |
| 2 | Kỹ năng chưa nộp bài nào | "Bạn chưa luyện Viết" |
| 3 | Kỹ năng lâu nhất chưa nộp | "Lần gần nhất bạn luyện Nghe là 12/12" |

`Đổi bài khác` đi tiếp trong danh sách này, hết thì quay lại đầu. Không có số liệu thật cho lý do thì không hiện lý do. Hết bài chưa làm thì bỏ khối này.

Trang phải dùng được ở 390 px, bằng bàn phím, và với màn hình đọc. Số thẻ đổi sau khi chọn phần thì báo qua `role=status` ẩn.

## Backend

### Danh sách phần

`GET /api/v1/tests/parts?examCode=IELTS` trong module content. Trả mọi đề `PUBLISHED` của kỳ thi, mới nhất trước:

```json
[{"testId": "…", "title": "…", "coverUrl": null,
  "parts": [{"sectionId": "…", "skill": "READING", "partCode": "READING_PASSAGE_1",
             "title": "…", "topic": "HISTORY", "durationSeconds": null,
             "questionTypes": ["COMPLETION", "TRUE_FALSE_NOT_GIVEN"]}]}]
```

- Một lần gọi, lọc và tìm ở trình duyệt. Tối đa 300 đề mới nhất, vượt thì ghi log cảnh báo. Ghi chú `shortcut:` tại chỗ.
- Không đọc `section.content`: đoạn văn dài. Dùng truy vấn chiếu, không nạp entity `TestSection`.
- Không có phần Nói. Số phút thiếu thì frontend lấy từ `minutesOf`, như trang hiện nay.
- Đề trùng: đề mà mọi `question_print` đều nằm trong một đề `PUBLISHED` khác cùng kỳ thi thì không trả về. Hai đề giống hệt nhau thì giữ đề đăng trước. Đề có `prints_version = 0` hoặc không có print thì luôn hiện. Đề bị giấu vẫn mở được bằng link, và bài nghe chép lấy từ nó không đổi.

### Phần đã làm

`GET /api/v1/attempts/parts` trong module practice: lần nộp gần nhất của người học cho từng đề và phần, gồm `testId`, `partCode`, `rawScore`, `maxScore`, `submittedAt`.

- Bài làm ở phiên bản cũ của đề tính cho phiên bản đang đăng. `ContentApi.versions` hiện hỏi từng đề, nên thêm một hàm trong `ContentApi` nhận nhiều id và trả id đang đăng, tránh gọi lặp.
- Tính cả thi thử và bài đầu vào, vì người học đã thấy các câu đó.
- Khi `ContentApi.underExam` đúng với một đề thì bỏ điểm của đề đó, như danh sách bài làm hiện nay.
- Bài làm ở đề trùng đã giấu không tính. Chấp nhận, vì hiện chỉ có 4 đề như vậy.

### Tên và chủ đề của phần

- Migration content: `section.topic text`, cùng danh sách giá trị với `test.topic`, được để trống.
- `PATCH /api/v1/admin/tests/{testId}/parts/{sectionId}` nhận `title` và `topic`, quyền `content:review`, chạy được với đề đã đăng, có ghi nhật ký như các thao tác admin khác. Hai trường này không ảnh hưởng câu hỏi hay đáp án nên không cần phiên bản mới. Sửa câu trong tài liệu của `ContentApi` đang nói đề không bao giờ đổi.
- Trang `/admin` có một bảng: đề, phần, tên, chủ đề, sửa ngay tại dòng. Owner điền cho các đề đang đăng.
- `ExamTest.revise` và `TestSection.copy` chép cả `topic`.
- Bìa: có `topic` thì vẽ theo chủ đề, không có thì dùng hình theo kỹ năng như hiện nay. Đề có ảnh tải lên vẫn dùng ảnh đó cho thẻ một phần. Các hình chủ đề trong bản mẫu dùng lại được: cây, hành tinh, đá, robot, thành phố, xe, mũ tốt nghiệp, địa cầu.

## Kiểm thử

- Backend: đề trùng bị giấu, đề giống hệt giữ đúng một, đề chưa có print vẫn hiện, không lộ đề nháp, phần Nói không có, bài làm ở phiên bản cũ được tính, đề đang thi thử không lộ điểm, `PATCH` đòi đúng quyền và không đổi câu hỏi.
- Frontend: chưa chọn gì ra từng phần, chọn 1 và 2 ra thẻ gộp, `Cả đề` bật và tắt, địa chỉ thắng lựa chọn đã nhớ, lọc dạng câu hỏi, bài đã làm xuống cuối, bảng bắt đầu gửi đúng `sectionIds`, bài gợi ý theo từng dòng của bảng trên, không có số liệu thì không có lý do.
- Sửa test cũ của `practice.tsx`. Test của `practice-test.tsx` giữ nguyên.
- Tạo lại `openapi.json` và `schema.d.ts`. Đủ vi và en.
- Bộ kiểm thử đầy đủ để CI chạy, không chạy trên máy owner.

## Tranh chấp với việc khác

- BAND-117 sửa màn làm bài, không sửa trang danh sách. Hai bên chỉ gặp nhau ở `messages/*.json`, `openapi.json` và `schema.d.ts`: ai merge sau thì tạo lại hai file sau.
- Migration này ở schema content. BAND-109 và BAND-117 ở schema practice.

## Việc của owner sau khi release

- Điền tên và chủ đề cho các phần trên trang admin.
