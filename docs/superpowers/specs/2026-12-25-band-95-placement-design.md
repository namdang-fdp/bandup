# BAND-95: Điểm xuất phát

**Làm một mạch theo lời owner, các mục Q chờ owner xem lại · 25/12/2026** · Kaneo BAND-95 · [Giao việc](../plans/2026-12-25-learner-personalisation-wave-2.md#band-95) · Bản vẽ `design/screens/Onboarding`

## Mục đích

Người mới biết mình đang ở đâu trước khi có bài làm nào: làm một bài kiểm tra ngắn, hoặc nhập điểm thi cũ. Trang Tiến độ hiện điểm đó theo từng kỹ năng và luôn ghi là ước tính.

## Hiện trạng buộc phải khác bản vẽ

| Bản vẽ | Hiện nay | Bản này làm |
|---|---|---|
| Một bài gồm Nghe, Đọc và một câu Viết | Một đề chỉ là đủ bốn kỹ năng, đủ một kỹ năng, hoặc đúng một phần. Luật này nằm ở `content`, ngoài phạm vi | Hai lượt ngắn, một Nghe và một Đọc. Mỗi lượt là một đề một phần |
| Có câu Viết | AI chấm Viết chưa mở cho người học (BAND-84) | Chưa có Viết. Điểm xuất phát của Viết và Nói chỉ có khi nhập điểm cũ |
| Chọn ngay trong bước đặt mục tiêu | Bước đó thuộc `features/identity` | Trang riêng `/placement`, BAND-78 gắn link |

## Các quyết định

| # | Câu hỏi | Đã làm | Phương án khác |
|---|---|---|---|
| Q1 | Mô hình | **Một chế độ của bài làm, `PLACEMENT`.** Dùng lại màn làm bài, lưu đáp án, nộp, thu thao tác. Nằm trong mảng `attempt` | Loại đề mới: phải sửa `content` và thêm migration chưa được giao |
| Q2 | Đề nào là đề đầu vào? | **Người có quyền `content:publish` chọn** một đề VSTEP một phần đã xuất bản cho mỗi kỹ năng, ngay trên `/placement` | Ghi mã đề trong cấu hình: đề có bản mới là phải deploy lại |
| Q3 | Tính điểm | **Tỉ lệ đúng × 10, làm tròn 0,5**, cùng phép tính của VSTEP nhưng mã riêng `VSTEP_PLACEMENT_V1`, vì đề 10 đến 12 câu không ngang đề đủ | Chỉ hiện số câu đúng: không ra điểm xuất phát |
| Q4 | IELTS | **Chỉ nhập điểm cũ.** Bảng band chỉ dùng được cho đề 40 câu | Tự đặt bảng cho hơn chục câu: là đoán |
| Q5 | Đồng hồ | **Không ép giờ**, chỉ ghi "khoảng 8 phút". Nhờ vậy bỏ dở hôm nay, mai quay lại vẫn làm tiếp được | Ép giờ: đóng tab là hết giờ, và không được làm lại |
| Q6 | Bỏ qua | **Luôn được.** Trang có nút "Để sau", không lưu gì, không nhắc lại | |
| Q7 | Làm lại | **Mỗi đề một lần**, vì lần sau đã biết đáp án. Có đề mới thì làm lại được. Đã luyện đề đó ở mục Luyện đề thì cũng không tính nữa. Điểm cũ nhập lại lúc nào cũng được | |
| Q8 | Chọn điểm nào khi có cả hai? | **Cái người học làm sau cùng.** Nhập lại điểm cũ thì cả bộ điểm mới thay bộ trước của cùng kỳ thi. Dữ liệu cũ vẫn giữ (ADR-008) | |
| Q9 | Khi nào hết giá trị? | Kỹ năng **có điểm đầu tiên từ một bài đủ phần** thì trang dùng điểm đó, điểm xuất phát lui thành mốc so sánh. Điểm thi cũ quá 2 năm thì không nhận, theo hạn của IELTS | Mất dần theo ngày: người học không hiểu vì sao |
| Q10 | Tính vào "Sẵn sàng" và đường điểm? | **Không.** Cũng không tính vào phần yếu và tỉ lệ chắc của trang Tiến độ. Đề ngắn và trộn mức khó, nên không so được với đề thật | |
| Q11 | Điểm IELTS khi mục tiêu là VSTEP | **Giữ nguyên, không quy đổi.** Thẻ hiện "IELTS 6.0" kèm một câu giải thích. Không có bảng quy đổi chính thức cho từng kỹ năng | Quy ra bậc B1, B2, C1: dễ hiểu hơn, nhưng ADR-004 không cho ghi bậc theo từng kỹ năng |

## Màn hình

```text
/placement   Điểm xuất phát                                [Để sau]
┌ Làm bài kiểm tra nhanh · khoảng 15 phút ─────────────────┐
│ Nghe   12 câu · khoảng 7 phút               5.5 ước tính │
│ Đọc    10 câu · khoảng 8 phút                 [Làm tiếp] │
└──────────────────────────────────────────────────────────┘
┌ Mình đã có điểm cũ ──────────────────────────────────────┐
│ [VSTEP | IELTS]   Ngày thi [__/__/____]                  │
│ Nghe [ ]  Đọc [ ]  Viết [ ]  Nói [ ]     thang 0 đến 10  │
│ [Lưu điểm]                                               │
└──────────────────────────────────────────────────────────┘
┌ Đề của bài kiểm tra nhanh (chỉ người có content:publish) ┐
```

- Chưa có đề nào được chọn, hoặc mục tiêu là IELTS: chỉ có khung nhập điểm cũ.
- Nộp xong một lượt thì về lại `/placement`, không qua bước hỏi câu phân vân. Lượt còn lại chờ sẵn ở đó.
- `/progress`: kỹ năng chưa có điểm thì hiện điểm xuất phát, nguồn và ngày. Có điểm rồi thì còn một dòng "Xuất phát". Trang trống có thêm đường tới `/placement`.
- 390 px: một cột.

## Backend

| Route trong `/api/v1` | Việc |
|---|---|
| `GET /placement` | Từng lượt: `READY`, `IN_PROGRESS`, `DONE` hoặc `SEEN`, kèm số câu, thời lượng, điểm. Lượt không có đề đang mở thì vắng mặt |
| `POST /placement/{skill}/attempts` | Bắt đầu, hoặc trả về bài đang dở |
| `PUT /placement/papers/{skill}` | Chọn đề, `testId` trống là bỏ chọn. Cần `content:publish` |
| `POST /analytics/reported-scores` | Lưu một bộ điểm cũ của một kỳ thi |
| `GET /analytics/progress` | Mỗi kỹ năng có thêm `start`: kỳ thi, điểm, nguồn, thời điểm |

- **practice V6:** thêm `PLACEMENT` vào `CHECK` của `attempt.mode`, thêm `VSTEP_PLACEMENT_V1` vào `score_result.scoring_policy`, bảng `placement_paper`. Unique index để mỗi người chỉ có một bài đầu vào chưa bỏ cho mỗi đề; hai lần bấm cùng lúc ra một bài. Chạy được khi có hoặc chưa có V5.
- **analytics V3:** thêm `PLACEMENT` vào `CHECK` của `skill_progress.mode`, bảng `reported_score`, chỉ thêm dòng. Tổng số bảng thành 70.
- **identity V6 không dùng tới.** Điểm cũ để ở `analytics`, nơi duy nhất đọc nó, nên không phải mở thêm `IdentityApi`.
- Điểm bài đầu vào tới `analytics` qua `AttemptSubmittedEvent` có sẵn. Sự kiện trùng, muộn hay đảo thứ tự vẫn ra một kết quả.
- Phần đã gặp trong bài đầu vào được coi là đã làm, nên luyện lại đề đó không tính vào "Sẵn sàng".
- Thang điểm: VSTEP 0 đến 10, IELTS 1 đến 9, bước 0,5. Ngày thi không ở tương lai theo múi giờ người học, không quá 2 năm.

## Các cách đã cân nhắc

1. **Chế độ của bài làm (đã chọn).** Ít code nhất, có sẵn làm tiếp và thu thao tác.
2. **Loại đề mới trong `content`.** Một đề trộn đúng như bản vẽ, nhưng ngoài phạm vi.
3. **Mảng con `placement` riêng.** Bị cấm trong bản giao việc.

## Đề nháp

`docs/samples/band-95/`: một đề Nghe 12 câu (theo luật Nghe phần 2) và một đề Đọc 10 câu (luật của mọi bài Đọc), mỗi đề ba đoạn khó dần từ B1 tới C1. Claude viết riêng cho BandUp, nguồn `AI_GENERATED`. **Chưa nhập, chưa đăng.** Đề Nghe chưa có file âm thanh, vì tạo giọng đọc là dịch vụ có phí.

## Chữ cho `/privacy`

> **vi:** Nếu bạn nhập điểm thi cũ, chúng tôi lưu kỳ thi, ngày thi và điểm từng kỹ năng, kể cả những lần nhập trước, để cho bạn biết điểm xuất phát. Kết quả bài kiểm tra đầu vào được lưu như các bài làm khác. Người học khác không thấy những điểm này.
>
> **en:** If you enter scores from an earlier exam, we store the exam, its date and the score of each skill, including your previous entries, to show your starting point. The placement test is stored like any other test you take. Other learners do not see these scores.

## Nghiệm thu

- Bỏ dở rồi quay lại: cùng một bài, đáp án còn nguyên. Hai lần bắt đầu cùng lúc ra một bài.
- Điểm ngoài thang, sai bước, ngày tương lai, quá 2 năm: từ chối.
- Điểm IELTS khi mục tiêu VSTEP: giữ nguyên thang, không vào đường điểm VSTEP.
- Bài đầu vào không đổi phần yếu, tỉ lệ chắc, "Sẵn sàng".
- Sự kiện nộp bài đến hai lần. Người khác không đọc được. Không đăng nhập là 401, thiếu quyền chọn đề là 403.
- Chưa có đề: chỉ hiện nhập điểm cũ.

## Giới hạn

- Đề đầu vào là đề đã xuất bản, nên vẫn hiện trong Luyện đề. Muốn giấu phải sửa `content`.
- Nhập nhầm điểm thì nhập lại cả bộ. Chưa có nút xoá hết.
- Độ khớp giữa điểm ước tính và điểm thật chưa được kiểm với người học thật.

## Không làm

Viết và Nói trong bài thử, bài thử IELTS, quy đổi giữa hai kỳ thi, nhắc làm bài, thanh bên, trang chủ, bước đặt mục tiêu, sửa `/privacy`.
