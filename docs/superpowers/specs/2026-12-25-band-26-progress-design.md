# BAND-26: Tiến độ

**Owner đã duyệt, Q1–Q7 theo đề xuất · 25/12/2026** · Kaneo BAND-26 · [Giao việc](../plans/2026-12-25-learner-personalisation.md#band-26) · [ADR-008](../../adr/008-events.md)

## Mục đích

Người học mở `/progress` và biết ba điều: điểm từng kỹ năng đang đi đâu, phần nào yếu nên luyện, đã đủ sức cho mục tiêu chưa. Sau mỗi bài, họ thấy những câu "chắc mà sai". Mọi thao tác làm bài được giữ lại để cá nhân hoá về sau.

## Bản vẽ khác hiện trạng ở đâu

| Bản vẽ | Hiện nay | Bản này làm |
|---|---|---|
| Điểm trung bình qua 5 lần thi thử đủ 4 kỹ năng | Chưa có thi thử, chưa làm được phần Nói. Người học hay làm riêng một kỹ năng hoặc một phần | Mỗi kỹ năng một đường điểm, không tính điểm trung bình |
| "Dạng câu suy luận", "Task 2 · ngữ pháp" | Câu Nghe và Đọc của VSTEP đều là `MCQ_SINGLE`, không có nhãn kỹ năng con | Phần yếu chỉ tính tới từng phần của đề, ví dụ "Nghe · Phần 2" |
| Biết đang nhìn câu nào | Cả phần nằm trên một trang cuộn | "Mở câu" là bấm hoặc focus vào câu, hay đi tới từ thanh số câu. Cuộn ngang qua không tính |
| Ô chuỗi ngày, ô ngày thi, "14 từ mới" | Thuộc BAND-27, trang cá nhân và BAND-82 | Không làm ở đây |

## Owner đã chốt

| # | Câu hỏi | Đã chốt | Phương án không chọn |
|---|---|---|---|
| Q1 | Xác nhận câu phân vân lúc nào? | **Trước khi xem điểm, như bản vẽ.** Biết đúng sai rồi thì câu trả lời không còn khách quan. Chờ kết quả đoán tối đa 3 giây; chưa có thì vào thẳng trang điểm và không hỏi nữa | Đặt trong trang điểm: đỡ một bước, nhưng nhãn kém tin cậy |
| Q2 | Lưu bản nháp bài viết dày cỡ nào? ADR-008 ghi "mỗi lần tự lưu", tức mỗi lần ngừng gõ 1 giây | **Cả bài, cách nhau ít nhất 10 giây**, cộng một bản khi rời trang hoặc nộp. Khoảng dừng vẫn ghi đủ. | Đúng từng lần tự lưu: đủ hơn, dung lượng gấp vài lần |
| Q3 | "Phần yếu" cần bao nhiêu câu? | **Từ 16 câu trong ít nhất 2 bài.** Lấy 5 bài gần nhất có phần đó. Phần yếu là phần có tỉ lệ đúng thấp nhất của kỹ năng và dưới 80%. Câu bỏ trống tính là sai | 30 câu: chắc hơn, nhưng Nghe Phần 1 chỉ 8 câu nên phải làm 4 bài |
| Q4 | "Sẵn sàng" là gì? | **Xét từng kỹ năng:** 3 bài đủ kỹ năng gần nhất đều đạt điểm mục tiêu. Nghe và Đọc cần thêm tỉ lệ chắc từ 80%. Chưa kết luận cho cả kỳ thi khi chưa có điểm Nói | Kết luận chung từ 3 kỹ năng: dễ hiểu hơn, nhưng là đoán |
| Q5 | Bài đã nộp trước đây? | **Đưa vào**, có điểm và phần yếu, không có độ tự tin. Cần thêm một lệnh ở `PracticeApi`, xem [Việc ngoài phạm vi](#việc-ngoài-phạm-vi) | Bắt đầu từ bây giờ: không sửa `practice`, nhưng người đã làm nhiều bài thấy trang trống |
| Q6 | Làm lại đề cũ có tính không? | **Lưu đủ, nhưng phần yếu chỉ tính lần đầu làm mỗi phần của mỗi đề**, vì lần sau đã biết đáp án. "Sẵn sàng" chỉ tính bài mà mọi phần của kỹ năng đó đều làm lần đầu | Tính hết: điểm tăng ảo |
| Q7 | Nhịp riêng của người học lưu ở đâu? | **Bảng `user_baseline` như thiết kế DB đã duyệt**: trung vị hiện tại theo kỹ năng và loại câu, cập nhật sau mỗi lần tính | Không dùng bảng, tính thẳng từ `question_signal`: ít code hơn, nhưng để trống một bảng đã duyệt |

Điểm mục tiêu lấy từ hồ sơ. VSTEP: B1 từ 4.0, B2 từ 6.0, C1 từ 8.5, theo `VstepScoringPolicy`. IELTS dùng thẳng band mục tiêu. Mốc này vốn cho điểm trung bình, nên áp cho từng kỹ năng là chặt hơn kỳ thi thật.

## Màn hình

```text
/progress                                        [4 tuần | Từ đầu]
┌ Mục tiêu VSTEP B2 ─────────────────────────────────────────────┐
│ Nghe   cần thêm 1 bài đủ kỹ năng đạt 6.0                       │
│ Đọc    đạt: 3 bài gần nhất từ 6.0, chắc 84%                    │
│ Viết   chưa có điểm                                            │
│ Chưa kết luận được cho cả kỳ thi vì chưa có điểm Nói.          │
└────────────────────────────────────────────────────────────────┘
┌ Nghe ──────────────────┐ ┌ Đọc ───────────────────┐
│ 5.5 ước tính           │ │ 7.0 ước tính           │
│   ·──·──·              │ │      ·──·──·           │
│ Câu chắc 65%           │ │ Câu chắc 84%           │
│ Yếu nhất: Phần 2       │ │ Cần thêm 6 câu ở       │
│ đúng 9/24 câu          │ │ Bài 4 để biết phần yếu │
│ [Luyện Nghe]           │ │ [Luyện Đọc]            │
└────────────────────────┘ └────────────────────────┘
┌ Viết: điểm, đường điểm, không có tỉ lệ chắc ─────┐
```

- 390 px: một cột, cùng thứ tự. Đường điểm có bảng số cho trình đọc màn hình.
- Chưa có bài nào: một lời mời làm bài. Chưa đặt mục tiêu: nút đặt mục tiêu thay cho khung đầu.
- `/progress` chọn kỳ thi theo mục tiêu trong hồ sơ. Có bài của cả hai kỳ thi thì hiện nút đổi.

```text
Sau khi nộp: "Hệ thống đoán bạn phân vân ở 6 câu này"
  [x] Nghe · Câu 14   Đổi đáp án 3 lần
  [ ] Đọc · Câu 7     Lâu gấp 2,4 lần nhịp của bạn
  Bỏ qua, xem điểm luôn              [Xác nhận 5 câu]

Trang kết quả, thêm một khung dưới bảng điểm:
  Cảm giác làm bài · chắc 65%
  ┌ Chắc mà sai · 9 câu ───────────── [Xem 9 câu] ┐
  chắc–đúng 40 │ phân vân–đúng 7 │ phân vân–sai 19
```

- Không có câu nào bị đoán phân vân thì bỏ qua bước xác nhận.
- `analytics` hỏng hoặc chậm: trang điểm vẫn hiện như hôm nay, khung này ghi "Chưa đủ dữ liệu".
- "Xem 9 câu" mở trang xem lại, chỉ lọc các câu đó. "Luyện Nghe" mở `/practice?exam=VSTEP&skill=LISTENING`, vì danh sách đề chưa lọc được theo phần. Dòng "Yếu nhất" cho biết nên chọn phần nào.

## Thu dữ liệu

Mỗi sự kiện có `id` (UUID v7), `attemptId`, `sectionId`, `questionId`, `type`, `schemaVersion` = 1, `sessionId` (một lần mở trang), `seq`, `elapsedMs`, `clientTs` và `payload`. `seq` cho biết có mất đoạn nào không. `elapsedMs` đo thời gian đúng cả khi đồng hồ máy bị chỉnh.

| Loại | `payload` |
|---|---|
| `ATTEMPT_OPEN` | loại thiết bị, cỡ màn hình và cửa sổ, ngôn ngữ, phiên bản app |
| `TAB_HIDDEN`, `TAB_VISIBLE` | trống |
| `PART_OPEN` | trống |
| `QUESTION_VIEW` | `via`: `FOCUS` hoặc `BAR` |
| `ANSWER_CHANGE` | `from`, `to`: `{choices, text}` |
| `QUESTION_FLAG` | `on` |
| `AUDIO_PLAY`, `AUDIO_PAUSE` | `mediaId`, `at` (giây) |
| `AUDIO_SEEK` | `mediaId`, `at`, `seekTo` |
| `AUDIO_RATE` | `mediaId`, `at`, `rate` |
| `WRITING_DRAFT` | `text` |
| `WRITING_PAUSE` | `ms`, từ 5 giây |

- **Không ghi từng phím.** Ô điền chữ chỉ ghi khi ngừng gõ 2 giây hoặc rời ô.
- "Quay lại câu", "số lần nghe lại" và "viết lại" suy ra được từ các loại trên, nên không có loại riêng.
- Theo dõi audio bằng listener ở pha capture của khung ngoài, vì sự kiện media không nổi bọt. Thẻ audio chỉ có link đã ký, nên `mediaId` tra ngược từ đề. Cách này tránh sửa `components/exam/audio-player.tsx`, file BAND-85 đang đổi; nếu tra ngược không chắc chắn thì tôi sẽ xin sửa file đó. Bỏ các lần tua và đổi tốc độ do trình phát tự làm khi thay link hết hạn.

**Gửi**

| | Đề xuất |
|---|---|
| Nhịp gửi | Mỗi 15 giây, khi đủ 50 sự kiện, khi ẩn tab và khi nộp |
| Một lô | Tối đa 100 sự kiện và 256 KB; mỗi `payload` tối đa 64 KB |
| Giới hạn | 30 lô mỗi phút, 5.000 lô mỗi ngày, 10.000 sự kiện mỗi bài |
| Mất mạng | Giữ tối đa 512 KB trong `localStorage`, khoá theo người học. Đầy thì bỏ bản nháp cũ trước, rồi sự kiện cũ nhất |
| Gửi lại | Giữ nguyên `id`. Lần sau mở một bài làm bất kỳ thì gửi nốt |

- Đáp án luôn được ưu tiên: `localStorage` đầy thì xoá sự kiện để lấy chỗ cho đáp án.
- Lúc ẩn tab: ghi phần còn lại vào `localStorage` rồi gửi bằng request thường. Trình duyệt cắt ngang thì lần sau gửi nốt. Không dùng `keepalive`, vì nó giới hạn 64 KB.
- Nộp bài không chờ gửi sự kiện. Màn xác nhận thì chờ lô cuối gửi xong rồi mới đọc kết quả đoán, tất cả trong 3 giây của Q1. Mọi lỗi gửi đều im lặng với người học. Lô bị từ chối vì sai thì bỏ, không gửi lại mãi.

## Độ tự tin, luật `CONFIDENCE_V1`

Chỉ tính cho câu Nghe và Đọc đã trả lời. **Phân vân** khi có ít nhất một dấu hiệu:

1. Đổi đáp án từ 2 lần. Chọn lần đầu, hay chọn thêm ở câu nhiều đáp án, không phải là đổi.
2. Quay lại câu từ 2 lần sau khi đã trả lời.
3. Còn đánh dấu xem lại lúc nộp, theo `QUESTION_FLAG` cuối cùng.
4. Chỉ với Đọc: lâu từ 2 lần trung vị của chính người đó cho cùng loại câu, khi đã có ít nhất 20 câu ở các bài nộp trước.

Còn lại là **chắc**. Thời gian của một câu tính từ lúc rời câu trước tới lần trả lời cuối ở câu này, trừ lúc ẩn tab. Đây là số gần đúng, vì gồm cả lúc đọc lại bài đọc. Câu làm đầu tiên của mỗi phần không xét dấu hiệu 4, vì gồm cả lần đọc bài đầu.

Câu đã trả lời mà không có sự kiện, hoặc phiên làm bị mất đoạn `seq`, thì để trống. Lý do đoán được lưu cùng để hiện cho người học. Xác nhận của người học nằm ở cột riêng, luôn thắng và không bị lần tính lại ghi đè.

## Backend

| Route trong `/api/v1/analytics` | Việc |
|---|---|
| `POST /events` | Nhận một lô của một bài làm |
| `GET /attempts/{id}` | Trạng thái `PENDING` hoặc `READY`, tín hiệu từng câu, đã xác nhận hay chưa |
| `PUT /attempts/{id}/confirmation` | `CONFIRMED` kèm từng câu đã hiện và lựa chọn, hoặc `SKIPPED` |
| `GET /progress?exam=&target=` | Điểm, tỉ lệ chắc, phần yếu, mức sẵn sàng. Trang tự lọc "4 tuần" |

- Bài của người khác và bài không tồn tại đều trả 404. Lô có câu không thuộc bài thì bị từ chối cả lô. `user_id` lấy từ phiên.
- `target` do trang gửi từ hồ sơ, nên không phải sửa `IdentityApi`. Backend kiểm giá trị này.
- `AttemptSubmittedEvent`, `AiGradingFinishedEvent` và lô đến sau khi nộp đều gọi chung một hàm tính lại. Hàm khoá dòng của bài, đọc trạng thái mới nhất từ `PracticeApi` rồi ghi đè kết quả cũ. Vì vậy sự kiện trùng, muộn hay đảo thứ tự cho cùng kết quả.
- Khi tính một bài, nhịp là trung vị của các bài nộp **trước** bài đó, không phải nhịp hiện tại, nên tính lại không bị bài sau làm lệch. Trung vị và số câu đã dùng được lưu trong `reasons`.
- Lô đến muộn chỉ tính lại bài đó và `user_baseline`. Các bài nộp sau giữ kết quả cũ cho tới khi tính lại toàn bộ theo thứ tự nộp.
- Loại câu là dạng trả lời (chọn một, chọn nhiều, điền chữ, tự luận) lấy từ `ContentApi.key`. `ContentApi` không cho module khác biết loại chi tiết. VSTEP không khác gì; với IELTS, các câu chọn một đáp án dùng chung một nhịp.
- `id` do trình duyệt đặt, nên `save()` của JPA có thể ghi đè dòng cũ. Entity chỉ cho thêm mới; service bỏ qua `id` đã có, kể cả của người khác. Hai lô trùng tới cùng lúc thì khoá chính chặn, lần gửi lại sẽ qua.

**Migration `analytics` V2**

- `attempt_event`: thêm `schema_version`, `session_id`, `seq`, `elapsed_ms`; đổi `attempt_section_id` thành `section_id`; thay `CHECK` loại sự kiện; index theo `attempt_id`. Chưa có code nào ghi vào bảng này.
- `question_signal`: thêm `part_code`, `reasons`; `inferred_confidence` được phép trống; index theo `user_id`.
- `skill_progress`: index theo `user_id`.
- Bảng mới `attempt_analysis`, một dòng mỗi bài: chủ bài, đề, kỳ thi, giờ nộp, trạng thái xác nhận, phiên bản luật, giờ tính. Tổng số bảng thành 68.

## Frontend

- `features/practice`: ghi và gửi sự kiện, bước xác nhận sau khi nộp, bộ lọc "chắc mà sai" ở trang xem lại.
- `features/analytics`: trang `/progress`, màn xác nhận, khung cảm giác làm bài. Route trong `src/app` ghép hai feature, không feature nào import ruột của feature kia.
- Chữ nằm trong nhóm khoá `analytics` của `vi.json` và `en.json`.

## Các cách đã cân nhắc

1. **Trình duyệt gửi sự kiện thô, server tính (đề xuất).** Đổi luật thì tính lại được từ đầu, đúng ADR-008.
2. **Trình duyệt tự tính rồi gửi tóm tắt.** Nhẹ hơn, nhưng mất dữ liệu thô và không sửa được luật cho bài cũ.
3. **Gửi kèm lúc lưu đáp án.** Bớt một đường gọi, nhưng lỗi ở phần sự kiện có thể làm hỏng việc lưu bài.

## Việc ngoài phạm vi

- **Q5, đã duyệt:** thêm vào `PracticeApi` lệnh liệt kê id bài đã nộp theo trang. Một job định kỳ mỗi giờ đưa vào các bài đã nộp mà chưa được tính: bài cũ, và bài có sự kiện bị lỡ. Chạy lại không tạo trùng.
- **Đề xuất làm sau, thuộc `content`:** lọc danh sách đề theo phần, để "Luyện Nghe Phần 2" tới đúng đề.
- **Sửa kèm, đã duyệt:** `docs/architecture/database.md` (số bảng, nhật ký migration), và hai file route kết quả và xem lại trong `src/app` để ghép hai feature.
- **BAND-78 gắn:** mục "Tiến độ" ở thanh bên.

**Chữ cho `/privacy`**, để BAND-78 đưa vào trước khi phát hành:

| | Dữ liệu | Để làm gì |
|---|---|---|
| vi | Thao tác khi làm bài: mở câu, đổi đáp án, đánh dấu, rời tab, nghe và tua audio, thời gian, các bản nháp bài viết; loại thiết bị, cỡ màn hình, ngôn ngữ, phiên bản app. Không ghi từng phím | Đoán câu nào bạn phân vân, chỉ ra phần yếu và cá nhân hoá việc học. Giữ tới khi bạn xoá tài khoản hoặc yêu cầu xoá |
| en | What you do during a test: opening questions, changing answers, flagging, leaving the tab, playing and seeking audio, timing, drafts of your writing; device type, screen size, language, app version. Single key presses are not recorded | To estimate which answers you were unsure of, show weak parts and personalise your study. Kept until you delete your account or ask us to delete it |

Câu tóm tắt "chỉ lưu những gì cần để bạn đăng nhập và học" không còn đúng, cần thêm "và để cá nhân hoá việc học" / "and to personalise your study". Câu về dữ liệu nằm tạm trong trình duyệt cần thêm "và thao tác làm bài" / "and test activity".

## Nghiệm thu

- Lô trùng, đảo thứ tự, khác chủ, sai loại, quá cỡ. Gửi lại `id` của người khác không ghi đè.
- Sự kiện nộp bài nhận hai lần, đến muộn, hoặc đến sau sự kiện chấm Viết: cùng một kết quả. Test bằng `CommittedEvents`.
- Lô đến sau khi nộp được tính lại và giữ nguyên xác nhận.
- Chặn hẳn đường gửi, và làm đầy `localStorage`: làm bài, lưu và nộp vẫn bình thường.
- Mỗi dấu hiệu của luật có test ở đúng ngưỡng và ngay dưới ngưỡng. Thiếu dữ liệu thì để trống.
- Phần yếu và "sẵn sàng" ở 15 và 16 câu, 2 và 3 bài, làm lại một phần của đề cũ, chưa có mục tiêu.
- Đo số byte mỗi bài làm (Nghe, Đọc, Viết), ghi vào báo cáo.
- Log không có đáp án hay bài viết.
- Các mục nghiệm thu chung trong kế hoạch, gồm vi và en, bàn phím, 390 px.

## Chưa kiểm

- Giới hạn cỡ request của nginx trên VPS. `auth/Caddyfile` và `deploy/` trong repo không đặt giới hạn này; lô 256 KB dưới mức mặc định 1 MB của nginx.
- Dung lượng thật của mỗi bài làm. Chỉ biết sau khi có code để đo.

## Không làm

Thống kê câu hỏi (BAND-58), điểm Nói, thi thử, tự chỉnh ngưỡng theo từng người, gợi ý ngữ pháp, thanh bên, trang chủ, sửa `/privacy`, pipeline dữ liệu.
