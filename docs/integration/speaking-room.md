# Gắn phòng nói vào tính năng khác

Tài liệu này dành cho bất kỳ tính năng nào muốn mở phòng nói. Thi thử (BAND-53) đã gắn theo cách này, xem `ExamSpeakingServiceImpl`. Đọc xong là gắn được, không cần sửa phòng nói. Thiết kế đầy đủ nằm ở [spec BAND-76](../superpowers/specs/2026-12-26-band-76-speaking-room-design.md).

## Phòng nói đã lo sẵn

- Vé vào phòng, micro, kịch bản ba phần, đồng hồ, giọng đọc, giám khảo 3D, phụ đề.
- Nối lại khi rớt mạng, đóng phòng khi hết giờ, khi đăng xuất, khi gói hết hạn.
- Lưu câu trả lời, bản ghi (30 ngày), chấm điểm, trang kết quả.

Bên gọi chỉ quyết định ba việc: ai được mở, trừ lượt thế nào, và đi đâu khi xong.

## Mở một buổi từ backend

Trong module `practice`, gọi `SpeakingService.open(SpeakingOrder)`:

```java
var session = speaking.open(
        new SpeakingOrder(userId, testId, sectionIds, SpeakingMode.EXAM, examinerId, voice, room, attemptSectionId));
```

| Trường | Ý nghĩa |
|---|---|
| `testId`, `sectionIds` | Đề và các phần Nói. `null` là mọi phần Nói của đề |
| `mode` | `EXAM`: đúng kịch bản và thời gian từng phần, không hiện chữ nghe được, không hỏi thêm, không giải thích và không tạm dừng |
| `examinerId` | Giám khảo dùng chung hoặc của người học. `null` thì dùng Bu |
| `voice` | Mã giọng của Azure. `null` thì dùng giọng của giám khảo |
| `room` | `EXAM`, `LIBRARY` hoặc `CAFE`. `null` là phòng thi |
| `attemptSectionId` | Phần của bài làm mà buổi này trả lời. **Bên gọi phải kiểm trước** là nó thuộc người học này |

`open` **không trừ lượt**: bên gọi tự giữ, chốt và trả lượt của mình. Một người chỉ có một buổi đang mở. Buổi chưa vào sẽ bị đóng để nhường chỗ, buổi đang nói thì báo `SPEAKING_RUNNING`.

Phòng nói không chặn hai buổi cho cùng một `attemptSectionId`. Nếu mỗi phần chỉ được nói một lần, bên gọi phải tự kiểm trước khi gọi `open`.

Buổi có `attemptSectionId` không hiện trong danh sách ở trang Phòng nói. `GET /api/v1/speaking/sessions/{id}` vẫn đọc được, chỉ cho chủ buổi.

## Biết khi nào xong

Nghe `SpeakingFinishedEvent(sessionId, userId, attemptSectionId, graded)`:

| `graded` | Đã xảy ra | Bên gọi nên làm |
|---|---|---|
| `true` | Có điểm. Đọc bằng `SpeakingService.get(userId, sessionId)` | Chốt lượt, ghi điểm |
| `false` | Không nói gì, phòng hỏng, hoặc AI không chấm được | Xem `status` và `endReason` rồi quyết định |

- Event phát **mỗi lần chấm**: người học bấm "Chấm lại" thì có thêm một event. Hãy xử lý sao cho nhận hai lần vẫn đúng.
- Điểm trên thang của đề: VSTEP 10, IELTS 9. Luôn là điểm ước tính.
- Buổi không ai kết thúc sẽ tự đóng: chưa vào sau 30 phút mà không đứng trong hàng đợi, đang nói sau 25 phút.

Các lý do kết thúc: `COMPLETED`, `TIME_UP`, `LEFT`, `DISCONNECTED`, `REVOKED` (đăng xuất hoặc mất gói), `EXPIRED`, `BUSY`, `FAILED`. Hai cái cuối là lỗi phía BandUp, nên trả lượt.

## Mở phòng từ frontend

```tsx
import { Room } from '@/features/speaking/components/room';

<Room id={sessionId} next={`/mock-exams/${runId}`} />;
```

- Đặt trang ngoài nhóm `(menu)`: phòng chiếm cả màn hình.
- `next` là nơi tới khi buổi kết thúc, và khi người học rời phòng sớm hoặc rời lúc mất mạng. Lúc đó buổi có thể chưa đóng xong, nên trang này phải đọc lại trạng thái. Bỏ trống thì mở trang kết quả của buổi nói.
- Phòng chỉ mở được sau một cú bấm của người học, vì trình duyệt không cho phát tiếng trước đó. Nút "Bắt đầu" trong phòng lo việc này.
- Phải cho người học thấy thông báo ghi âm trước khi vào. Bước cuối của `components/setup/` (`step-room.tsx`) có sẵn thông báo này và phần thử micro.

## Giới hạn phải biết

- **Tối đa 5 người nói cùng lúc** (`SPEAKING_ROOMS`, đặt giống nhau cho backend và ai-service). Người đầu dùng key miễn phí của Azure Speech, những người sau dùng key trả tiền. Người thứ sáu đứng trong [hàng đợi](../superpowers/specs/2026-12-29-speaking-queue-design.md), không bị từ chối.
- **Hàng đợi nằm trong phòng nói.** Bên gọi `open` không phải làm gì thêm: `Room` tự xin chỗ, hiện màn chờ rồi vào khi được gọi. Buổi đang chờ vẫn là `CREATED` và không bị đóng sau 30 phút. Người học rời hàng, lỡ hai lượt gọi hoặc mất kết nối quá 3 phút thì buổi đóng với `EXPIRED` và bên gọi trả lượt như thường.
- **`BUSY` chỉ còn khi hai bên lệch nhau.** Backend đưa buổi về `CREATED` ở đầu hàng, lần thứ ba mới đóng buổi.
- **Hết phần Azure của tháng** thì `open` báo như khi phòng nói đang tắt. Buổi đang nói vẫn đi tiếp.
- Một buổi dài tối đa 15 phút (`MAX_SECONDS`), đủ cho cả VSTEP (12 phút) và IELTS (14 phút).
- `AI_SERVICE_URL` trống thì `open` báo `SPEAKING_UNAVAILABLE`.

## Migration

Phòng nói dùng tới `practice/V10`. Thi thử dùng **V11**.

## Test

- Backend: kế thừa `SpeakingTestBase`, có sẵn hàm `ticket` tự xin chỗ rồi lấy vé, và các hàm đóng vai ai-service (`exchange`, `said`, `end`).
- Chạy thật với AI giả: `docker compose up`, đặt `AI_PROVIDER=fake`. Giọng đọc là file mẫu, máy nghe trả về câu mẫu theo độ dài âm thanh.
- Chrome có micro giả: `--use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<file.wav>`.
