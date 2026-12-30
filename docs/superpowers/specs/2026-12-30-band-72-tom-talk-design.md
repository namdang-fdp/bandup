# BAND-72: Tom trò chuyện được, phần máy chủ

**Owner duyệt hướng ngày 30/12/2026** · Kaneo BAND-72

Cập nhật [thiết kế BAND-70](2026-12-24-band-70-town-talk-design.md). Chỗ nào khác nhau thì theo file này. Phần chơi, tính cách Tom và cách xử lý khi có chuyện (mục 4, 7, 8 của BAND-70) giữ nguyên.

## Kết quả cần có

Backend nhận một câu bạn nói hoặc gõ và trả lời của Tom, trong hạn mức. Chưa có gì đổi trên màn hình: mic và tiếng của Tom trong hẻm là BAND-73.

## Owner đã chốt

- Q1: thêm module `town`, schema `town`.
- Q2: kết quả tạm của Tom xoá sau 1 giờ. Không lưu giọng.
- Q3: chỉ cần đăng nhập và email đã xác minh, không cần liên kết Google.
- Mỗi người một lượt mỗi ngày, trần chung 1 USD mỗi ngày, chỉnh ở trang admin. Thay cho trần 7 lượt.
- Nghe bằng Amazon Transcribe, đọc bằng AWS Polly, thay cho Azure. Nhờ vậy Tom không lấn giờ giọng nói của phòng nói và nói theo.

## Phạm vi so với BAND-70

- **Có:** module `town`, hạn mức, công tắc, API, nghe, nghĩ, script đo.
- **Chuyển sang BAND-73:** đọc giọng của Tom. Adapter Polly do BAND-115 làm, hai nhánh chạy song song nên không viết hai lần. API ở đây chỉ trả chữ.

## API

| API | Việc |
|---|---|
| `GET /api/v1/town/visit` | Hôm nay còn nói với Tom được không, lý do nếu không, còn mấy câu |
| `POST /api/v1/town/turns` | Một câu: `requestId`, bước, món đang nghiêng về, việc Tom cần nói, tối đa 6 câu gần nhất, và audio **hoặc** chữ |

Trả lời của `turns`: câu máy nghe được, `say`, `answered`, `suggested`, số câu còn lại. Bước, món và lý do phân vân là danh sách cố định, khớp với `frontend/src/features/town/engine/story.ts`. Có test hợp đồng để hai bên không lệch.

- Audio: PCM 16 kHz mono, tối đa 15 giây. Chữ: tối đa 300 ký tự.
- Người học đang đợi, nên gọi thẳng trong request như chấm một câu nói (BAND-85), không giữ transaction, tối đa 12 giây.
- AI không đổi bước, không đổi món, không chấm người chơi. Câu chốt món vẫn do game ghép.

## Hạn mức

- Ngày tính theo giờ Việt Nam. Lượt được giữ ở câu đầu tiên. Một lượt tối đa 12 câu.
- Câu đầu tiên mà AI lỗi thì trả lại lượt. Không nghe thấy gì thì không tính là một câu và không gọi LLM.
- Gọi lại cùng `requestId` không trừ hai lần. Hai request cùng tranh câu cuối thì chỉ một bên được.
- Trần chung: cộng chi phí trong ngày của các feature bắt đầu bằng `town-` từ sổ chi phí. Không đọc được sổ thì không nhận câu mới. Hai người gọi cùng lúc có thể vượt trần một chút: chấp nhận, ghi trong code.
- Hết lượt, hết trần, công tắc tắt hoặc AI tắt đều có mã riêng, để BAND-73 chuyển sang thoại sẵn.
- Có giới hạn tần suất riêng cho `turns`.

## Trang admin

- Công tắc mới `TOM`, thuộc `AI`, mở được cho từng người, **mặc định tắt**.
- Mức mới `TOM_DAY_USD`, mặc định 1. Có vi và en trong trang admin.

## AI

- Nghe: `AWS_STT`, lỗi thì `GROQ_STT`, theo cách nối đã có. Đây là lần đầu giọng người học đi tới AWS và Groq. ADR-005 đang ghi giọng người học chỉ tới Azure, nên thêm ngoại lệ này vào ADR.
- Nghĩ: `FAST`. Lời người chơi và các câu gần nhất chỉ đi qua `Untrusted`. Sai khuôn thì coi như lỗi.
- Mỗi use case đặt được thời hạn giữ kết quả riêng. Của Tom là 1 giờ, các tính năng khác vẫn 7 ngày.
- Không ghi audio hay lời thoại vào log, sổ chi phí hoặc database của backend.

## Dữ liệu

- `town.visit`: một dòng cho mỗi người mỗi ngày, đếm số câu.
- Module cài đặt `PersonalData` để xoá tài khoản xoá luôn dữ liệu này.
- **Trước khi merge PR release,** owner chạy trên VPS, vì role của app không được tạo schema:

```sql
CREATE SCHEMA town AUTHORIZATION bandup_app;
REVOKE ALL ON SCHEMA town FROM public;
```

Ghi vào `deploy/README.md` và mô tả PR. Quên bước này thì backend mới không khởi động được.

## Riêng tư

Chữ mới của `/privacy` nằm trong commit cuối cùng: khi nói với Tom, giọng gửi tới Amazon Web Services để chuyển thành chữ, dự phòng là Groq; chữ gửi tới Groq, Cloudflare hoặc Microsoft để Tom trả lời; BandUp không lưu giọng. Công tắc chỉ được bật sau khi trang mới đã lên production.

## Kiểm tra

- Hạn mức: tranh câu cuối, gọi lại, AI lỗi ở câu đầu, qua nửa đêm giờ Việt Nam, hết trần, không đọc được sổ.
- AI với provider giả: sai khuôn, quá giờ, đòi bỏ vai, nói tục, tiếng Việt, lạc đề.
- Người chưa đăng nhập, chưa xác minh email, công tắc tắt, mở cho người được chọn.
- Luật kiến trúc nhận đủ mười ba module. Cập nhật ADR-001, ADR-005, `modules.md`, `database.md` và `backend/AGENTS.md`.
- Script chạy tay với AI thật: tốc độ và chi phí mỗi câu, bộ câu thử ở mục 13 của BAND-70. Agent không có khoá thật nên ghi là chưa chạy. Mục tiêu một nửa số câu dưới 4 giây, chưa đo.

## Không làm

Không đổi file nào trong `frontend/src/features/town`. Không mic, không tiếng, không trí nhớ (BAND-74).
