# BAND-109: Bài nghe không còn thiếu bản dịch

**Owner đã duyệt ngày 28/12/2026** (phương án A) · Kaneo BAND-109 · Code sau khi BAND-108 đã merge, vì cùng sửa `clips.py`

## Vấn đề

Câu tiếng Anh ở phần nghe chép và nói theo có một dòng dịch tiếng Việt. Đếm trên production tối 28/12/2026, **15 trên 56 bài thiếu, tổng cộng 464 câu**:

| Nguồn | Bài thiếu |
|---|---|
| Cam 18 | 7 phần không có câu nào, 1 phần thiếu 13 trên 66 câu |
| VOA | 7 bài không có câu nào |

Riêng bài VOA "Up for Grabs" đủ bản dịch nhưng không có mốc giờ (`timing = NONE`).

**Nguyên nhân:** tìm mốc giờ và dịch nằm trong một operation có hạn 540 giây. Tìm mốc giờ chờ lâu thì `_translate` dừng, log ghi "translate: no time left". Bài vẫn thành `READY` và không có gì quay lại dịch.

## Kết quả cần có

- Câu nào thiếu bản dịch thì tự được dịch, không nghe lại audio.
- 15 bài trên tự đủ sau khi release, không ai phải bấm gì.
- "Up for Grabs" được tìm lại mốc giờ bằng AWS.
- Không có vòng lặp gọi AI mãi cho một câu không dịch được.

**Không làm:** sửa bản dịch đã có, nút dịch lại cho admin, đổi model dịch, dịch sang tiếng khác.

## Phương án

| | Cách | Đánh giá |
|---|---|---|
| **A** | **Tách dịch thành việc riêng, chạy sau khi có mốc giờ** | Chọn. Hết nguyên nhân gốc: hai việc không còn chung giờ. Bài mới và bài cũ đi cùng một đường |
| B | Giữ như cũ, thêm một job dịch bù | Hai đường cùng làm một việc |
| C | Chỉ tăng hạn 540 giây | Bên dịch lỗi thì vẫn thiếu, bài cũ không được sửa |

Owner đã duyệt phương án A ngày 28/12/2026.

## Thiết kế

```mermaid
flowchart LR
    A[Đăng bài] --> B[Tìm mốc giờ và phiên âm]
    B --> C[Bài mở cho người học]
    C --> D{Còn câu chưa dịch?}
    D -->|có| E[Dịch từng nhóm, lưu ngay]
    E --> D
    D -->|không| F[Xong]
```

### ai-service

- `clip-preparation` thôi dịch. Bỏ bước `translate` khỏi route và bỏ `translation` khỏi `PreparedSentence`.
- Use case mới `clip-translation`, đường `POST /internal/v1/clip-translations`:
  - Nhận 1 đến 100 câu, tổng tối đa 3.000 ký tự, theo đúng thứ tự trong bài. Trả về số bản dịch bằng số câu, cùng thứ tự.
  - Dùng lại `TRANSLATOR`, cách kiểm câu trả lời và thứ tự `SMALL` (Cloudflare rồi Foundry). Bỏ phần đếm giờ và chia nhóm.
  - Câu gửi đi vẫn là `Untrusted`. Thêm mẫu vào `SAMPLES` của `test_content.py`.
  - Hạn 100 giây, backend chờ 120 giây.
- Thêm mẫu `clip-translations.json` và sửa `clip-preparations.json` trong `tests/contract`, vì hai bên cùng đọc.

### Backend

- `ClipReconcileJob` chạy mỗi 5 phút, nay thêm bước thứ ba: tìm bài đang mở, không ở `WAITING`, còn câu có `translation IS NULL`, và `translation_tries < 5`. Mỗi bài một `ClipTranslationJob`.
- Bước này hỏi `AiGate` và công tắc tổng `AI`, không phụ thuộc công tắc `SHADOWING`, vì nghe chép cũng dùng bản dịch. `AiGate` chỉ biết ngân sách, nên không hỏi `AI` thì admin tắt hết AI mà việc dịch vẫn chạy.
- Job lấy các câu còn thiếu, chia nhóm, gọi AI từng nhóm và **lưu ngay sau mỗi nhóm**. Đứt giữa chừng thì lần sau chỉ làm phần còn lại.
- Một nhóm không nối qua câu đã dịch. Nhờ vậy chạy tiếp sau khi đứt vẫn ra đúng các nhóm cũ, và nhóm từng bị từ chối không bị gửi lại, trả tiền lại, cùng câu khác.
- Trước khi lưu phải khoá bài và so `preparationId`. Lời bài vừa đổi thì bỏ kết quả. Chỉ ghi vào câu đang `NULL`.
- Lần đầu mỗi nhóm tối đa 3.000 ký tự. Từ lần thứ hai tối đa 600, để một câu lạ không kéo cả nhóm hỏng theo.

**Lỗi và số lần thử:**

| Tình huống | Làm gì |
|---|---|
| AI đang hỏng hoặc bận (`AiUnavailableException`) | JobRunr tự thử lại, tối đa 8 lần. Không tính vào 5 lần. Hôm sau có job mới |
| AI từ chối nhóm này (`AiRefusedException`) | Làm tiếp nhóm khác. Hết bài thì `translation_tries` cộng 1 |
| Đủ 5 lần | Dừng, log cảnh báo có mã bài và số câu còn thiếu, không ghi chữ của bài |
| Lời bài thay đổi | `translation_tries` về 0 |

- Mã job gồm ngày, `translation_tries` và `preparationId`, nên lịch 5 phút không tạo job trùng.
- `requestId` tính từ `translation_tries` và chữ của nhóm. Chạy lại cùng nhóm thì nhận kết quả cũ, không trả tiền hai lần.

### Migration

Một migration mới trong `practice`, lấy số kế tiếp lúc code:

```sql
ALTER TABLE practice.clip
  ADD COLUMN translation_tries int NOT NULL DEFAULT 0;

-- Azure found no times for these. Another provider may.
UPDATE practice.clip
SET
  timing = 'WAITING',
  preparation_id = gen_random_uuid(),
  updated_at = now()
WHERE timing = 'NONE'
  AND open;
```

Hiện chỉ có "Up for Grabs" khớp câu `UPDATE`. Câu này không xoá câu nào nên kết quả luyện của người học còn nguyên. `ClipServiceImpl.finish` không được đụng tới bản dịch, nếu không bài này sẽ mất 17 câu đã dịch.

15 bài thiếu không cần migration: lịch 5 phút sẽ tự thấy.

## Người học thấy gì

- Bài mới mở ra ngay khi có mốc giờ. Bản dịch có thể tới sau vài phút. Câu chưa dịch thì không hiện dòng dịch, đúng như giao diện đang làm.
- Không có thay đổi giao diện.

## Tiền

Khoảng 464 câu. Cloudflare miễn phí làm trước. Nếu tất cả rơi sang Foundry thì ước tính dưới 0,3 USD, dựa trên một lần dịch thật tốn 0,006 USD.

## Kiểm chứng

**Test tự động:**

- Bài mới: có mốc giờ thì mở ngay, bản dịch được điền sau.
- Bài `READY` thiếu một phần: chỉ gửi các câu thiếu, câu đã có không đổi.
- Dịch bù không tạo cuộc gọi `clip-preparations` nào.
- Nhóm thứ hai lỗi: nhóm đầu vẫn được lưu, lần sau chỉ gửi phần còn lại.
- AI từ chối 5 lần thì dừng. AI hỏng tạm thời thì không bị trừ lần nào.
- Lời bài đổi trong lúc đang dịch: không ghi bản dịch cũ vào câu mới.
- Tìm lại mốc giờ cho bài đã có bản dịch: bản dịch và kết quả luyện còn nguyên.
- Công tắc `SHADOWING` tắt: vẫn dịch.

**Sau khi release**, đếm lại trên production sau khoảng một giờ:

```sql
SELECT
  count(DISTINCT c.id) AS clips,
  count(*) AS sentences
FROM practice.clip c
JOIN practice.clip_sentence s ON s.clip_id = c.id
WHERE c.open
  AND s.translation IS NULL;
```

Phải ra 0. "Up for Grabs" phải là `READY`; lần thử với AWS tìm được 16 trên 17 câu, nên một câu có thể vẫn không có nút nghe riêng. Owner đọc thử bản dịch của một bài VOA và một phần Cam 18.
