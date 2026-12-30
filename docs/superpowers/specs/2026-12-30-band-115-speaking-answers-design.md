# BAND-115: Nhận xét từng câu Nói

**Owner duyệt hướng ngày 30/12/2026** · Kaneo BAND-115

## Vấn đề

Điểm có, nhưng nhận xét chung chung. Trong `speaking_grading.py`, mỗi nhận xét tối đa hai câu ngắn và không phải trích lời người học. Cả buổi chỉ có một đoạn viết lại và tối đa 6 lỗi. Trang kết quả chỉ cho làm lại cả bài.

Đây là thay đổi ở **cả cách AI nhận xét lẫn giao diện**, không chỉ giao diện.

## Owner đã chốt

- Không có điểm riêng từng câu. Điểm vẫn tính cho cả buổi.
- Nói lại một câu không trừ lượt, tối đa 3 lần mỗi câu, vẫn nằm trong trần tiền giọng nói.
- Giọng đọc bản hay hơn dùng AWS Polly. Owner nghe thử trước khi chốt giọng.
- Buổi đã chấm theo cách cũ giữ nguyên cách hiển thị.

## Giao diện

Phần điểm ở trên cùng giữ nguyên. Các tab `Cần sửa` và `Nghe lại` nhập thành một danh sách theo câu hỏi. Tab `Cụm từ` giữ nguyên.

Mỗi câu hỏi là một thẻ, theo thứ tự đã hỏi, chia theo phần thi:

1. **Câu hỏi và lời của bạn.** Nút nghe lại, chữ tô theo tiếng, chỗ ngập ngừng và từ chưa rõ như hiện nay. Lỗi được đánh dấu ngay trong lời nói, bấm vào thấy cách sửa.
2. **Vì sao được mức này.** Một đến ba ý, ý nào cũng có trích đúng lời đã nói.
3. **Để lên mức sau.** Một đến hai việc cụ thể cho chính câu này.
4. **Bản hay hơn.** Giữ ý của bạn, cao hơn khoảng một mức, có nút nghe.
5. **Nói lại.** Thu âm ngay tại thẻ. Xong thì hiện lần đầu và lần mới cạnh nhau: nghe được cả hai, tốc độ nói, số lần dừng lâu, từ chưa rõ, và một nhận xét ngắn về điều đã khá hơn và điều còn thiếu.

- Thẻ của câu yếu nhất mở sẵn, các thẻ khác thu gọn và hiện một dòng tóm tắt. AI chỉ ra câu yếu nhất, không kèm điểm.
- Câu im lặng ghi rõ là chưa trả lời, vẫn có gợi ý cách bắt đầu và nút nói lại. Câu máy không nghe ra ghi rõ, không đoán nội dung.
- Buổi luyện tự chọn và phần Nói trong thi thử dùng chung các thẻ này.
- Bản in PDF có đủ mọi thẻ đang mở ra, không có nút.
- Không thêm chữ giải thích trên màn hình. Đủ vi và en. Dùng được ở 390 px, bằng bàn phím và trình đọc màn hình.

## AI

Lần chấm hiện nay vẫn cho điểm và tóm tắt. Thêm một bước nhận xét từng câu trong cùng operation:

| Ô | Nghĩa |
|---|---|
| `turn` | Câu nào |
| `reasons` | 1–3 ý, mỗi ý có `quote` và `comment` |
| `next` | 1–2 việc để lên mức sau |
| `corrections` | Tối đa 4 lỗi, như khuôn hiện có |
| `better` | Bản hay hơn, trống khi không có gì để dựa vào |

- `quote` không có nguyên văn trong lời của đúng câu đó thì bị bỏ. Ý không còn trích dẫn thì bỏ cả ý.
- Buổi dài được chia thành nhiều lần gọi, để một trả lời hỏng không làm mất hết. Bước này lỗi thì vẫn lưu điểm và tóm tắt, thẻ hiện lời nói mà không có nhận xét, và chấm lại được miễn phí như hiện nay.
- Nhận xét từng câu nhận điểm và nhận xét chung của buổi làm đầu vào, để hai phần không nói ngược nhau.
- Lời người học đi qua `screening.screen` và `Untrusted` như hiện nay. Tăng `PROMPT_VERSION`. Rubric và cách tính điểm không đổi.

## Nói lại

- Chỉ mở khi buổi đã chấm xong. Trước khi thu, backend kiểm quyền sở hữu, số lần còn lại, công tắc `SPEAKING_ROOM` và `SpeechGate`. Hết tiền giọng nói thì nút nói lại tắt và ghi là lúc này chưa dùng được.
- Thời gian thu tối đa bằng thời gian trả lời của câu đó.
- Bản ghi tải lên MinIO theo `UploadPolicy`, nghe và nhận xét bằng job, trang tự hỏi lại tới khi xong. Giọng người học vẫn chỉ đi tới Azure Speech (ADR-005).
- Lần nào lỗi do hệ thống thì không tính vào 3 lần. Bấm hai lần hoặc mở hai tab không tạo hai lần nói.
- Lần nói lại **không** đổi điểm của buổi, không cộng XP, không vào thống kê điểm.
- Bản ghi xoá sau 30 ngày cùng luật với bản ghi của buổi, và xoá ngay khi người học bấm xoá bản ghi. Xoá tài khoản xoá hết dữ liệu mới.

## Giọng đọc

- Adapter Polly mới trong ai-service, chỉ hỗ trợ đọc chữ ra tiếng, có dòng giá trong sổ chi phí và provider giả cho test. BAND-73 dùng lại adapter này cho Tom.
- Chỉ đọc khi người học bấm nghe lần đầu, rồi lưu lại trong MinIO. Lần sau không trả tiền nữa.
- Polly lỗi hoặc chưa bật: ẩn nút nghe, phần khác vẫn dùng được.
- Region và giọng nằm trong cấu hình. Kiểm tài liệu AWS xem region đang dùng có giọng neural nào. Kèm một script chạy tay tạo mẫu của ít nhất bốn giọng cho owner nghe.
- Khoá AWS hiện chỉ có quyền `transcribe:TranscribeAudio`. Owner phải thêm `polly:SynthesizeSpeech` trước khi bật. Ghi vào `deploy/README.md`.

## Chi phí

- Agent không có khoá thật. Kèm một script chạy tay so bản cũ và bản mới trên cùng buổi nói: nhận xét, thời gian, chi phí.
- Owner xem kết quả trên vài buổi thật rồi mới merge. PR ghi đây là việc còn chờ.

## Kiểm tra

- Mọi câu có trả lời đều có nhận xét trích đúng lời. Trích dẫn bịa bị bỏ. Câu im lặng và câu không nghe ra đúng như trên.
- Lời người học đòi điểm cao hoặc ra lệnh cho AI không có tác dụng, ở cả buổi và lần nói lại.
- Bước từng câu lỗi mà điểm vẫn lưu. Chấm lại không trừ lượt.
- Nói lại: hết 3 lần, bấm trùng, người khác gọi vào buổi của mình, hết tiền, mất mạng giữa chừng, rút mic.
- Buổi cũ hiển thị như trước. Thi thử hiển thị đúng.
- Bản ghi mới bị xoá đúng hạn và khi xoá tài khoản.

## Claude tự quyết, owner sửa nếu không ưng

- Mở sẵn câu yếu nhất.
- Lần nói lại giữ 30 ngày như bản ghi thường.
- Số ý và số lỗi tối đa mỗi câu.

## Không làm

Nhận xét chi tiết cho Viết (task sau), điểm từng câu, gửi giọng người học cho AWS.
