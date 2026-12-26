# BandUp v2: nền tảng ôn VSTEP — Thiết kế

- Ngày: 2026-12-19
- Trạng thái: bản nháp chờ duyệt
- Người định hướng và review: chủ dự án (contributor chính của BandUp, org OJT-BugHunters)
- Người build: Claude (code), mỗi tính năng một nhánh + PR trên fork

---

## 1. Bối cảnh và mục đích

BandUp là nền tảng luyện IELTS do nhóm OJT xây trong kỳ thực tập tại AWS (Next.js 15 + Spring Boot 3.5/Java 21, AI chấm Writing/Speaking bằng Gemini qua AWS Lambda, file qua S3 + CloudFront). Repo dừng phát triển từ 02/2026.

Hồi sinh BandUp thành **công cụ ôn thi VSTEP thật** cho hai nhóm người dùng đầu tiên:

- **Người nhắm C1**: đã có nền tiếng Anh khá.
- **Người nhắm B1/B2**: nền còn yếu, khó khăn lớn nhất là *có ý tưởng nhưng không biết dùng từ gì, đặt câu thế nào*.
- Mốc thi dự kiến đầu tiên: **tháng 3/2027**.

Mục đích phụ: dự án đang nằm trong CV như sản phẩm kỳ thực tập AWS. Bản v2 cho câu chuyện "tiếp tục bảo trì, dùng thật, ôn thật và đạt bậc X".

Về lâu dài có thể mở cho người khác dùng, theo mô hình gói thường/Pro: tính năng AI khoá với tài khoản thường, ai muốn dùng thì nạp tiền, tiền đó nuôi chi phí AI.

## 2. VSTEP: những gì nền tảng phải mô phỏng

Nguồn: trang định dạng đề và trang điểm/bậc của ULIS (vstep.vnu.edu.vn), tài liệu tiêu chí chấm Nói của ULIS.

- Một đề dùng chung cho cả B1, B2, C1. Thi **trên máy tính**, 4 kỹ năng trong một buổi.
- **Nghe** (~40 phút, 35 câu trắc nghiệm, 3 phần): thông báo/hướng dẫn ngắn, hội thoại, bài giảng/bài nói.
- **Đọc** (60 phút, 4 bài, 40 câu trắc nghiệm, 10 câu/bài, tổng 1.900–2.500 từ).
- **Viết** (60 phút): Task 1 thư/email ≥120 từ (1/3 điểm); Task 2 bài luận ≥250 từ (2/3 điểm).
- **Nói** (12 phút, 3 phần): Part 1 tương tác xã hội (3–6 câu, 2 chủ đề); Part 2 thảo luận giải pháp (một tình huống, 3 giải pháp gợi ý, chọn và bảo vệ giải pháp tốt nhất); Part 3 phát triển chủ đề (nói theo chủ đề với ý gợi ý, sau đó là câu hỏi thảo luận).
- Tiêu chí chấm Nói (ULIS): ngữ pháp, từ vựng, phát âm, độ lưu loát, bố cục nội dung. ULIS không công bố trọng số.
- Điểm: mỗi kỹ năng trên thang 10, làm tròn 0.5; điểm trung bình 4 kỹ năng làm tròn 0.5 rồi quy ra bậc: **4.0–5.5 → B1, 6.0–8.0 → B2, 8.5–10 → C1**, dưới 4.0 không đạt bậc.

Số câu từng phần Nghe (thường gặp là 8/12/15) phải xác minh lại theo đề mẫu ULIS trước khi chốt cấu trúc đề.

## 3. Mục tiêu, phạm vi không làm, điều phải tránh

**Mục tiêu**
1. Hai người dùng ôn VSTEP được trên BandUp hằng ngày, đủ 4 kỹ năng + từ vựng + thi thử, trước kỳ thi tháng 3/2027.
2. Giải quyết đúng khó khăn của người dùng yếu: biến ý tưởng thành câu tiếng Anh, và nhớ được những từ mình thiếu.
3. Thi thử cho biết điểm, bậc, *và* cảm giác làm bài (hiểu thật hay làm mò) mà không bắt người dùng bấm thêm gì trong lúc thi.
4. Chạy trên VPS sẵn có, chi phí AI nằm trong ngân sách credit có hạn trên Microsoft Foundry và đổi được nhà cung cấp khi hết credit.
5. Giữ nguyên toàn bộ phần IELTS để phát triển tiếp sau này.

**Không làm (trong v2)**
- Không đập hay viết lại phần IELTS. VSTEP thêm vào qua adapter.
- Không làm app iPhone/iOS (không có máy Mac, không dùng Xcode).
- Không crawl Facebook hay bất kỳ trang nào.
- Không dùng machine learning phức tạp cho phân tích hành vi; công cụ DA/DE cơ bản là đủ.
- Không dùng model realtime giọng-ra-giọng bản đầy đủ (quá đắt).
- Thu phí qua payOS theo ba gói tháng, tài khoản thường có ít lượt AI miễn phí. Owner đổi ngày 2026-12-24, thay câu "không thu phí ở v2": [BAND-23](2026-12-24-band-23-billing-payos-design.md). Chỉ mở bán khi BAND-24 chạy thật.
- Owner đổi ngày 2026-12-23: ai cũng tạo tài khoản và dùng thử được. Hệ quả theo mục bản quyền bên dưới, cách làm chưa chốt: đề từ sách và đề cộng đồng phải ẩn với người ngoài.
- Không đầu tư thêm cho phòng học chung, phần IELTS; giữ nguyên, không xoá. Blog được làm đủ từ ngày 26/12/2026 ([BAND-29](2026-12-26-band-29-blog-design.md)).

**Điều phải tránh (làm đúng kỹ thuật vẫn là thất bại nếu dính vào)**
- Thêm thao tác bắt người dùng bấm trong lúc làm bài (phá cảm giác phòng thi).
- Đưa gợi ý trước khi người học tự làm (ở phần "biến ý thành câu", Viết, Nói).
- Đề từ sách hay đề cộng đồng chia sẻ lọt ra ngoài nếu sau này mở public.
- Chi phí AI vượt credit mà không ai biết.

## 4. Tính năng (theo Epic)

### E0. Nền tảng

0. **Nguyên tắc: chuẩn chỉ từ đầu, không phải đập đi xây lại.** Mục tiêu không phải code thật nhanh. Trước khi thêm tính năng: audit backend và frontend hiện có, refactor kiến trúc, bổ sung khung kiến trúc còn thiếu; sau đó mới thêm code tính năng.
1. **Chuyển lên VPS.** Tài nguyên AWS đã được gỡ sau kỳ thực tập; việc còn lại là gỡ phần code còn phụ thuộc AWS và chạy trên VPS.
   - File: S3 → **MinIO** sẵn có trên VPS (giao diện tương thích S3, code upload giữ gần như nguyên). Bỏ link ký CloudFront, thay bằng presigned URL của MinIO hoặc stream qua backend.
   - Hàng đợi/job nền: SQS → **JobRunr** trong Spring Boot (lưu job trên Postgres, có retry, lịch chạy, dashboard). Redis chỉ còn dùng cho cache, giới hạn tần suất, trạng thái tạm.
   - Lambda chấm Writing/Speaking, flashcard RAG → gộp vào service AI mới (mục 6).
   - Triển khai: Docker Compose + **nginx** sẵn có trên VPS, domain sẵn có.
   - Gỡ thư mục `aws-infrastructure/` (Terraform, Lambda) khỏi cây mã nguồn. Khi cần đối chiếu v1, tra lịch sử Git.
   - **Dữ liệu cũ trên AWS đã mất hết** (database, S3). Không có việc chuyển dữ liệu. Phần IELTS chạy trên database mới; đề IELTS nếu cần sẽ nhập lại sau qua chính công cụ nhập đề ở E2 (`crawler/web_scraping/parsed` còn JSON bài đọc, không có audio).
2. **Adapter kỳ thi IELTS/VSTEP trong Spring Boot.** Mỗi đề có loại kỳ thi. Theo loại kỳ thi: cấu trúc phần/section, dạng câu hỏi cho phép, cách tính điểm (IELTS band 9; VSTEP thang 10 + quy đổi bậc), bộ tiêu chí chấm AI cho Viết/Nói. Code IELTS hiện có chạy y như cũ.
3. **Gói Pro và khoá tính năng AI.** Năm gói và hạn mức ở [BAND-23](2026-12-24-band-23-billing-payos-design.md). Admin bật gói trọn đời `PRO_LIFETIME` cho một số tài khoản, gói này không bán. Mọi tính năng gọi AI kiểm tra gói trước khi gọi.
4. **Sổ chi phí AI.** Mỗi lần gọi AI ghi: người dùng, tính năng, nhà cung cấp, model, đơn vị tính (token, giây audio, ký tự), chi phí ước tính. Có ngưỡng cảnh báo theo tháng. Tham khảo `api/docs/ai-cost.md` của RoleCue.
5. **Ghi sự kiện làm bài** từ ngày đầu (chi tiết ở E4), kể cả trước khi có phần phân tích.
6. **Đăng nhập: service Better Auth standalone**, thay phần auth tự viết hiện tại (Spring Security + JWT + Google OAuth). Service này lo toàn bộ hạ tầng và logic đăng nhập (email/mật khẩu, Google, phiên, quên mật khẩu, 2FA nếu cần), lưu phiên trong Postgres. Spring Boot và ai-service chỉ **xác minh phiên** với service auth (theo cách RoleCue: gửi cookie phiên sang service auth, cache kết quả ngắn hạn) rồi ánh xạ người dùng sang tài khoản nghiệp vụ. Không còn tự phát hành JWT trong Spring.
7. **Đa ngôn ngữ giao diện (i18n).** Giao diện hiện chỉ có tiếng Anh, chưa có thư viện i18n. Thêm i18n cho toàn bộ frontend: **tiếng Việt mặc định**, tiếng Anh chọn qua dropdown. Lựa chọn lưu theo tài khoản. Chuỗi mới từ đây trở đi đều viết qua i18n.

### E1. Từ vựng

Đây là Epic quan trọng nhất với người dùng yếu, làm sớm nhất.

1. **Kho từ cá nhân.**
   - Nhập file từ vựng người dùng đang có (định dạng chưa biết: hỗ trợ CSV/XLSX có bước chọn cột; nếu là Google Sheets thì xuất CSV).
   - Mỗi mục từ có: từ/cụm từ, nghĩa tiếng Việt, phiên âm, audio phát âm, câu ví dụ, các cụm hay đi kèm, chủ đề, nguồn (tự nhập, file, lưu từ phần sửa câu...). Phần nào thiếu thì AI bổ sung (người dùng sửa được).
   - Ôn **hai chiều** như thói quen hiện tại: Anh → Việt (nhìn và nhớ nghĩa) và Việt → Anh (**gõ ra** từ, không chỉ lật thẻ).
   - **Lặp lại ngắt quãng**: mỗi người, mỗi mục từ, mỗi chiều có trạng thái ôn riêng (lần ôn cuối, nhớ tốt hay kém, hạn ôn tiếp theo).
2. **Theo chủ đề VSTEP.** Mỗi chủ đề Nói/Viết hay gặp có: bộ ý thường gặp, cụm từ diễn đạt từng ý, vài khung câu mẫu; chia theo mức B1, B2, C1. Nội dung do AI sinh và người duyệt đề duyệt (dùng quy trình ở E2).
3. **Biến ý thành câu.**
   - Hệ thống đưa một chủ đề hoặc câu hỏi. Người học **tự viết hoặc tự nói trước**; được trộn tiếng Việt vào chỗ không biết từ (ví dụ "I usually bring *túi vải* to the market").
   - **Không có gợi ý trước khi nộp.**
   - Sau khi nộp, AI: (1) giữ và khen phần đúng; (2) điền chỗ bỏ trống bằng tiếng Việt, sửa lỗi; (3) đưa câu mẫu ở **bậc mục tiêu** của người dùng; (4) đưa bản "nâng cấp" cao hơn một bậc; (5) cho bấm lưu cụm từ vào kho từ.
   - Mỗi câu mẫu tiếng Anh luôn có **bản dịch tiếng Việt** đi kèm, và phần giải thích từ/cụm từ:
     ```
     ✨ B2: I usually bring a cloth bag to cut down on single-use plastic.
        🇻🇳 Em thường mang túi vải để hạn chế đồ nhựa dùng một lần.
        Giải thích: "cut down on" = cắt giảm, tự nhiên hơn "reduce"...
     ```
   - Những chỗ người học phải dùng tiếng Việt được gom thành danh sách "từ bạn còn thiếu" và gợi ý đưa vào kho từ.
4. **Ngôn ngữ giải thích của AI**: mỗi người tự chọn (tiếng Việt hoặc tiếng Anh). Câu mẫu luôn là tiếng Anh kèm bản dịch tiếng Việt như trên.
5. Flashcard/deck IELTS hiện có giữ nguyên.

### E2. Nguồn đề

1. **Quy trình chung Nháp → Duyệt → Xuất bản** cho mọi đề và mọi nội dung chủ đề. Dùng trạng thái `Draft`/`Published` sẵn có của đề. Thêm vai trò **người duyệt đề** (role mới cạnh `Admin`), có quyền xuất bản mà không cần quyền admin. Sau này có thể mở cho người khác đăng đề qua đúng quy trình này.
2. **Mỗi đề, mỗi câu ghi nguồn**: đề mẫu chính thức / sách / cộng đồng chia sẻ / AI sinh. Dùng để lọc, thống kê, và sau này ẩn đề sách + đề cộng đồng nếu mở public.
3. **Luồng 1: AI sinh đề.**
   - Sinh đề Nghe/Đọc trắc nghiệm theo đúng cấu trúc VSTEP, đề Viết, đề Nói 3 phần.
   - Phần Nghe: AI sinh kịch bản, Azure Speech đọc thành audio (nhiều giọng cho hội thoại).
   - Dùng đề mẫu ULIS và đề nhập từ sách làm mẫu về định dạng và độ khó (đưa vào prompt).
   - Đề sinh ra vào trạng thái nháp, người duyệt đề sửa và xuất bản.
4. **Luồng 2: nhập đề.**
   - Người duyệt đề upload ảnh chụp, PDF, file scan sách, hoặc dán chữ (bài chia sẻ trên Facebook do chủ dự án tự chụp lại).
   - AI đọc (OCR bằng model đa phương thức), tách thành đề có cấu trúc: bài đọc, câu hỏi, đáp án, transcript.
   - Phần Nghe từ sách: upload file audio (sách thường có QR tải audio) kèm transcript nếu có.
   - Có màn hình duyệt, sửa trực tiếp trước khi xuất bản.
   - Bài chia sẻ chủ yếu cho **chủ đề Viết/Nói** (hay lặp lại); không kỳ vọng trúng đề Nghe/Đọc (từ 2027 mỗi đơn vị thi phải có ngân hàng ≥70 đề).
5. **Câu hỏi tự báo lỗi**: khi đủ lượt làm, câu có tỉ lệ đúng bất thường (gần 0% hoặc gần 100%) hoặc nhiều người chọn cùng một đáp án sai thì được gắn cờ để người duyệt xem lại.
6. Đề mẫu ULIS (1 đề) nhập đầu tiên, làm chuẩn. Sách chủ dự án sẽ mua: *7 VSTEP Tests*, *10 bộ đề Đọc hiểu VSTEP* (NXB ĐHQG HN), *30 đề viết luận*, *Luyện thi B1/B2 VSTEP 4 kỹ năng* (có audio). Đề từ sách chỉ dùng riêng.

### E3. Luyện từng kỹ năng

1. **Nghe, Đọc**: luyện theo từng phần của đề VSTEP, có chấm ngay và giải thích đáp án (tiếng Việt hoặc tiếng Anh theo lựa chọn). Chọn kỹ năng hoặc phần yếu để luyện riêng.
2. **Dictation**: dùng lại tính năng dictation sẵn có, chạy trên audio Nghe VSTEP.
3. **Viết**: đúng 2 task VSTEP, đồng hồ đếm giờ và đếm từ như thi trên máy. Tự viết, nộp xong mới chấm theo tiêu chí Viết VSTEP và trọng số 1/3–2/3. Phản hồi theo cùng vòng lặp với "biến ý thành câu": giữ câu đúng, chỉ rõ lỗi, bản nâng cấp một bậc, lưu cụm từ vào kho từ.
4. **Nói: giám khảo AI nói chuyện trực tiếp**, chạy đúng 3 phần VSTEP.
   - Kiến trúc theo kiểu RoleCue: nhận giọng (Azure Speech, bật luôn chấm phát âm) → LLM giám khảo → đọc giọng (Azure Speech). Không dùng model realtime giọng-ra-giọng.
   - Hai chế độ dùng chung một bộ máy:
     - **Luyện**: giám khảo hỏi thêm dựa trên câu trả lời, nói chuyện tự nhiên.
     - **Thi thử**: bám kịch bản, không hỏi ngoài lề, đúng thời gian từng phần.
   - Kết thúc: chấm theo 5 tiêu chí ULIS, điểm thang 10, chỉ rõ từ phát âm sai, transcript có đánh dấu, lưu cụm từ vào kho từ.
   - **Làm theo thứ tự để không phải đập đi xây lại**: bộ máy giám khảo (WebSocket, nhận giọng, đọc giọng, kịch bản 3 phần, chấm) xây một lần, có sẵn khái niệm "chế độ". Chế độ **thi thử** (bám kịch bản) làm trước, dùng ngay trong phòng thi thử full. Chế độ **luyện** (LLM quyết định hỏi thêm) cắm vào sau, không đổi giao thức hay cách chấm.
   - Bản đầu: phòng nói 2D. Phòng 3D có avatar của RoleCue để Epic sau (E7).
5. Mọi chấm điểm và câu mẫu theo **bậc mục tiêu** của từng người; bản nâng cấp cao hơn một bậc.

### E4. Thi thử full, kết quả, tiến độ

1. **Phòng thi thử** mô phỏng thi VSTEP trên máy: đủ 4 kỹ năng, đúng thời gian, đồng hồ, chuyển phần, đánh dấu câu để xem lại, audio Nghe chạy một lần như thi thật. **Không có nút nào khác** trong lúc làm.
2. **Ghi sự kiện làm bài** (Nghe/Đọc): xem câu, chọn đáp án, đổi đáp án, quay lại câu, phát audio, thời điểm. **Viết**: các lần dừng lâu, xoá/viết lại (tóm tắt ở trình duyệt, không ghi từng phím). **Nói**: khoảng lặng, tiếng ậm ừ, tự sửa (lấy từ thời điểm từng từ mà Azure trả về). Lưu vào bảng sự kiện append-only trong Postgres.
3. **Suy luận độ tự tin** bằng luật đơn giản, dễ giải thích, so với nhịp *của chính người đó* (không so với mốc chung). Ví dụ: đổi đáp án ≥2 lần, hoặc chậm gấp 2 lần trung vị của người đó cho dạng câu này → "phân vân". Với Nghe, thời gian ít ý nghĩa (audio chạy theo nhịp cố định), dựa chủ yếu vào đổi đáp án và quay lại câu.
4. **Xác nhận đúng một lần ở trang kết quả**: "Hệ thống đoán bạn phân vân ở các câu này", người dùng bỏ chọn câu đoán sai rồi bấm Xác nhận. Mỗi lần xác nhận là nhãn để chỉnh ngưỡng cho từng người.
5. **Trang kết quả**: điểm từng kỹ năng (thang 10), điểm trung bình, bậc; bảng 4 ô **chắc–đúng / chắc–sai / phân vân–đúng / phân vân–sai**, nhấn mạnh nhóm "chắc mà sai"; tỉ lệ câu làm chắc chắn so với lần trước.
6. **Tiến độ**: điểm và tỉ lệ chắc chắn theo thời gian, theo kỹ năng; chỉ ra kỹ năng/phần yếu để luyện. "Sẵn sàng đi thi" = điểm ổn định ở bậc mục tiêu qua vài lần thi gần nhất + tỉ lệ chắc chắn cao.
7. Phân tích bằng SQL/notebook (DA/DE cơ bản), không cần ML.

### E5. Thói quen kiểu Duolingo

- Mục tiêu mỗi ngày, chuỗi ngày học, nhắc hằng ngày khi có từ đến hạn ôn hoặc chưa đạt mục tiêu.
- Giọng nhắc vui vẻ, có tính cách (kiểu Duolingo).
- Kênh nhắc: email trước (web), thông báo đẩy khi có app Android (E6).

### E6. App Android

- Chỉ Android, không iOS.
- Ưu tiên các tính năng dùng trên điện thoại: ôn từ vựng, biến ý thành câu, luyện nghe/nói ngắn, nhắc học. Thi thử full vẫn trên laptop.
- Công nghệ (Expo/React Native hay Flutter) chọn khi tới Epic này.

### E7. Để sau

- Phòng nói 3D có avatar và môi trường của RoleCue (luồng tạo avatar, tối ưu Blender, dựng môi trường).
- Mở public: mở bán gói qua payOS, cộng đồng đăng đề qua quy trình duyệt.

## 5. Phương án đã cân nhắc

### Nguồn đề
- **A. Chỉ nhập đề** (sách, đề mẫu, bài chia sẻ): chất lượng cao, số lượng giới hạn, chỉ dùng riêng.
- **B. Chỉ AI sinh đề**: không giới hạn, không vướng bản quyền, chất lượng phải kiểm soát.
- **C. Kết hợp** — **đã chọn**: đề mẫu + sách làm chuẩn và làm mẫu cho AI; AI sinh để đủ số lượng; chủ dự án duyệt. Crawler Facebook bị loại (vi phạm điều khoản Facebook, dữ liệu thiếu và không có audio, giá trị trúng đề thấp từ 2027, rủi ro nếu public).

### Phần Nói
- **Ghi âm rồi chấm**: rẻ, giống thi, nhưng không tự nhiên.
- **Giám khảo AI nói chuyện trực tiếp** — **đã chọn**, theo kiến trúc chuỗi của RoleCue (nhận giọng → LLM → đọc giọng), có chấm phát âm. Chế độ "thi thử" bao luôn kiểu ghi âm rồi chấm.
- Ước tính chi phí (khoảng 150 buổi 12 phút đến tháng 3): kiến trúc chuỗi dưới 10 USD (phần lớn trong gói miễn phí F0 của Azure Speech: 5 giờ nhận giọng + 500.000 ký tự đọc giọng mỗi tháng); realtime mini khoảng 25–30 USD; realtime bản đầy đủ gần 90 USD (loại).

### Độ tự tin khi làm bài
- **Nút Chắc/Phân vân/Đoán trên từng câu**: nhiều dữ liệu nhưng phiền, phá cảm giác thi.
- **Tách theo chế độ** (nút khi luyện, hỏi cảm giác cuối phần khi thi thử): vẫn thêm thao tác.
- **Suy luận từ hành vi + xác nhận một lần ở trang kết quả** — **đã chọn** (ý của chủ dự án).

### Kiến trúc tổng
- **A. Spring Boot làm lõi + một service AI bằng Python** — **đã chọn**. Hai backend, ranh giới rõ (nghiệp vụ / AI), tận dụng code Python đang có, chi phí AI nằm một chỗ. Đổi lại phải chuyển bộ máy giám khảo của RoleCue từ Go sang Python.
- **B. Gom hết vào Spring Boot**: ít service nhất, nhưng bỏ code Python đang có, Java bất tiện cho OCR/dữ liệu/prompt.
- **C. Như A + chạy bộ máy Go của RoleCue thành service thứ ba**: tận dụng code đã chạy thật, nhưng 3 ngôn ngữ backend và phải gỡ bộ máy khỏi phần đăng nhập/coin/tuyển dụng của RoleCue.

## 6. Kiến trúc

```
Trình duyệt / app Android
   │
 nginx (VPS, domain sẵn có)
   ├── frontend   Next.js 15 (hiện có)
   ├── auth       Better Auth standalone (mới) — đăng nhập, phiên
   │                 Postgres (schema riêng)
   ├── backend    Spring Boot 4 + Java 25 (nâng từ 3.5) — nghiệp vụ, JobRunr
   │                 Postgres, Redis, MinIO
   └── ai-service Python (mới) — mọi thứ liên quan AI
                     MinIO (audio)
                     Microsoft Foundry (LLM, đa phương thức), Azure AI Speech
```

**backend (Spring Boot)** giữ: tài khoản, gói, đề và câu hỏi (adapter IELTS/VSTEP), bài làm và chấm Nghe/Đọc, kho từ và lặp lại ngắt quãng, quy trình duyệt đề, sự kiện làm bài và kết quả phân tích, thói quen/nhắc học, quyền truy cập tính năng AI.

**ai-service (Python)** giữ: lớp nhà cung cấp chung (Foundry hôm nay, bên khác khi hết credit), sổ chi phí AI; chấm Viết; chấm Nói và giám khảo live; sửa câu ở "biến ý thành câu"; sinh đề + đọc audio; nhập đề (OCR, tách cấu trúc); bổ sung thông tin mục từ. Gộp các phần Python rời rạc hiện có (`writing_ai`, `speaking_ai`, `flashcard`, `ai-services`, Lambda evaluators) vào đây.

**Giao tiếp**
- Đăng nhập: trình duyệt nói chuyện với service auth; backend và ai-service xác minh phiên với service auth.
- backend → ai-service: REST. Tác vụ dài (chấm, sinh đề, OCR) là job **JobRunr** trong backend, job gọi ai-service rồi lưu kết quả; JobRunr lo retry và theo dõi.
- Phòng nói live: trình duyệt nối WebSocket thẳng tới ai-service bằng token ngắn hạn do backend cấp (backend kiểm tra phiên và gói). Giao thức tham khảo `docs/interview-ws-protocol.md` của RoleCue.
- Mọi lời gọi AI đi qua ai-service để có một chỗ ghi chi phí và khoá theo gói.

**Hạ tầng** (VPS `dorriss-server`: x86_64, 8 vCPU, 7,8 GiB RAM, còn khoảng 4,9 GiB khả dụng, đĩa còn 58 GB; chạy chung với nhiều app khác như liftping, opengym, kaneo, bộ giám sát):

- **Không dựng thêm dịch vụ nền**, dùng các dịch vụ dùng chung sẵn có, mỗi thứ tách riêng cho BandUp:
  - Postgres: database và user riêng `bandup` trên `core_postgres18` (service auth dùng schema riêng trong cùng database hoặc database riêng `bandup_auth`).
  - Redis: `core_redis`, dùng DB index riêng và tiền tố khoá `bandup:`.
  - MinIO: `core_minio`, bucket riêng `bandup-*` và access key riêng chỉ có quyền trên các bucket đó.
- **Đường vào**: Cloudflare Tunnel (`cloudflared_tunnel`) → `core_nginx` → các container BandUp trên mạng Docker dùng chung, theo một subdomain của domain sẵn có. WebSocket phòng nói đi qua Tunnel, nên phải có ping giữ kết nối.
- **Build và triển khai**: không build trên VPS (build JVM và Next.js nặng, VPS đang chạy chung). GitHub Actions trên fork build image và đẩy lên GHCR; VPS kéo về và chạy qua **doco-cd** sẵn có (cách opengym đang làm). Bỏ Jenkinsfile và các buildspec của AWS khỏi luồng triển khai.
- **Giới hạn bộ nhớ** cho từng container BandUp trong compose (ước tính tổng khoảng 1–1,3 GiB: Spring Boot giới hạn heap JVM, Next.js chạy bản standalone, ai-service Python), để không ảnh hưởng các app khác.
- **Giám sát**: nối vào Prometheus/Grafana/Loki sẵn có (metrics từ Spring Actuator và ai-service, log qua promtail).
- **Secrets mã hoá bằng SOPS** và commit vào git; doco-cd (GitOps) giải mã khi triển khai. Không có secret dạng chữ thường trong repo.

**Quy trình code**: fork về tài khoản chủ dự án; `origin` = fork, `upstream` = repo org; không đẩy lên org. Mỗi task một nhánh + PR, chủ dự án review; Claude không tự merge/push main khi chưa được yêu cầu. Phần nào sửa thì viết test (backend hiện gần như không có test).

**Quản lý công việc**: **Kaneo** là nơi giữ trạng thái task (project BandUp). Repo giữ thiết kế, ADR và code. Không chép checklist trạng thái vào repo.

## 7. Thứ tự đề xuất

Không ép thời gian (chủ dự án đánh giá khi tập trung build thì nhanh). Ưu tiên của thiết kế là **không phải đập đi xây lại**: mỗi phần xây một lần với chỗ cắm cho phần sau. Thứ tự:

1. **E0 nền tảng**, theo đúng trình tự:
   1. Audit backend, audit frontend (cùng chủ dự án).
   2. Refactor kiến trúc theo kết quả audit; gỡ code phụ thuộc AWS.
   3. Bổ sung khung kiến trúc còn thiếu: service auth Better Auth, khung ai-service, JobRunr, adapter kỳ thi, i18n, gói/sổ chi phí, bảng sự kiện, CI/CD (GitHub Actions → GHCR → doco-cd + SOPS).
   4. Chạy trên VPS.
   Sau E0 mới làm **E1 từ vựng** + nhắc học qua email (một phần E5).
2. **Adapter VSTEP + E2 nhập đề** (đề mẫu ULIS trước, sau đó sách) + **E3 Nghe/Đọc/dictation/Viết**.
3. **E4 thi thử full, suy luận độ tự tin, kết quả, tiến độ** + **bộ máy giám khảo Nói ở chế độ thi thử** (bám kịch bản) + **E2 AI sinh đề**.
4. **E3 Nói chế độ luyện** (giám khảo hỏi thêm tự nhiên).
5. **E6 app Android** (kèm thông báo đẩy cho E5).
6. **E7** khi có thời gian.

## 8. Quyết định của chủ dự án

- Kỳ thi VSTEP; hỗ trợ mục tiêu B1/B2 và C1; mốc thi tháng 3/2027.
- Giữ IELTS, thêm VSTEP qua adapter trong Spring Boot; không đập xây lại.
- Fork, không contribute thẳng vào org; clone tại `~/Projects/work/bandup`.
- Bỏ toàn bộ AWS; dùng VPS, domain, MinIO, Redis, Docker Compose, nginx sẵn có.
- Bỏ Gemini, chuyển sang Microsoft Foundry. Đã xác nhận: deploy được **gpt-5.4 mini** và các model khác. BandUp dùng deployment/khoá riêng để tách chi phí, và sổ chi phí của BandUp chỉ tính phần của BandUp.
- Dữ liệu trên AWS đã mất; không chuyển dữ liệu.
- Giao diện: tiếng Việt mặc định, tiếng Anh chọn qua dropdown; làm i18n.
- Thứ tự: thi thử full đưa lên trước, giám khảo Nói chế độ luyện đẩy xuống sau.
- Nguồn đề theo hướng C, hai luồng: AI sinh đề có người duyệt (sau này có role riêng, có thể mở đăng đề); chủ dự án tự nhập đề từ bài chia sẻ và sách.
- Từ vựng là Epic riêng; người học tự làm trước, gợi ý chỉ hiện sau khi nộp; câu mẫu kèm bản dịch tiếng Việt và giải thích.
- Nói: giám khảo AI trực tiếp, xây theo cách RoleCue.
- Gói thường/Pro; Pro trọn đời cấp thủ công; tài khoản thường khoá tính năng AI.
- Kết quả thi thử: điểm + cảm giác làm bài; độ tự tin suy luận từ hành vi, xác nhận một lần ở trang kết quả; công cụ DA/DE cơ bản, không ML phức tạp.
- Đa số dùng laptop; có app riêng, **chỉ Android**.
- Ngôn ngữ giải thích của AI: mỗi người tự chọn.
- Nhắc học kiểu Duolingo.
- Kiến trúc A: Spring Boot + một service AI Python.
- Đăng nhập: service Better Auth standalone thay auth tự viết (như RoleCue).
- Job nền: JobRunr.
- Mục tiêu là chuẩn chỉ từ đầu, không phải code nhanh. Giai đoạn 1: audit BE/FE → refactor kiến trúc → bổ sung khung kiến trúc → rồi mới thêm code tính năng.
- Tài nguyên AWS đã gỡ từ trước; chỉ còn chuyển lên VPS.
- Triển khai GitOps bằng doco-cd, secrets bằng SOPS.
- Quản lý task bằng Kaneo.
- Nâng backend lên **Spring Boot 4 + Java 25** (API versioning có sẵn của Spring Framework 7).
- Redis/cache: Spring Cache cho cache đọc + helper có kiểu cho các dùng khác; quy ước chi tiết trong `docs/audit/backend.md` mục 6.
- Thiết kế lại DB hoàn toàn (Flyway baseline sạch), sau khi chốt ranh giới module.

## 9. Những điều Claude tự quyết (chủ dự án kiểm tra khi duyệt)

- Thêm role **người duyệt đề** riêng thay vì dùng `Admin`.
- Gắn **nguồn** cho từng đề/câu; **câu hỏi tự báo lỗi** theo thống kê.
- Ở "biến ý thành câu" được **trộn tiếng Việt** vào chỗ không biết từ; gom các chỗ đó thành danh sách từ còn thiếu.
- Ôn Việt → Anh bằng **gõ ra**, không chỉ lật thẻ.
- Bản nâng cấp cao hơn **một bậc** so với bậc mục tiêu.
- Ghi sự kiện ngay từ đầu; ngưỡng so với nhịp **của chính người dùng**; với Nghe dựa vào đổi đáp án hơn là thời gian.
- Viết: tóm tắt các lần dừng/xoá ở trình duyệt thay vì ghi từng phím.
- Phòng nói bản đầu là 2D; 3D để E7.
- Phòng học chung, flashcard IELTS: giữ nguyên, không đầu tư, không xoá.
- BAND-9 gỡ `aws-infrastructure/` theo quyết định của owner. Mã hạ tầng AWS v1 chỉ còn trong lịch sử Git.
- Hạ tầng: dùng chung Postgres 18 / Redis / MinIO sẵn có trên VPS, tách theo database/DB index/bucket riêng; build ở GitHub Actions → GHCR, triển khai qua doco-cd; đi vào qua Cloudflare Tunnel + `core_nginx`; giới hạn bộ nhớ từng container.
- Thứ tự giai đoạn ở mục 7.

## 10. Để lại cho người build

- Thuật toán lặp lại ngắt quãng (SM-2, FSRS...).
- Model cụ thể trên Foundry cho từng tác vụ (chọn theo chi phí/chất lượng, đo bằng sổ chi phí).
- Mở rộng `Deck`/`Card` hiện có hay tạo mô hình mục từ mới cho kho từ VSTEP.
- Framework web cho ai-service.
- Cách Spring xác minh phiên Better Auth (mặc định theo RoleCue: gọi service auth + cache ngắn; phương án JWT/JWKS ghi vào ADR nếu chọn).
- Chi tiết schema bảng sự kiện, cách lấy mẫu/tóm tắt sự kiện.
- Công thức quy đổi số câu đúng Nghe/Đọc ra thang 10 (ULIS không công bố bảng quy đổi chính thức; mặc định số câu đúng / tổng số câu × 10, làm tròn 0.5, ghi rõ là ước tính).
- Trọng số các tiêu chí chấm Viết/Nói (ULIS không công bố; chọn hợp lý và ghi rõ).
- Thiết kế giao diện chi tiết (theo phong cách hiện có của BandUp).

## 11. Rủi ro và điểm cần theo dõi

- **Credit Foundry có hạn**: deployment/khoá riêng cho BandUp, sổ chi phí + cảnh báo ngưỡng; lớp nhà cung cấp để đổi sang bên khác.
- **Chất lượng chấm AI so với giám khảo thật**: hiệu chỉnh bằng bài mẫu có điểm (từ sách) trước khi tin điểm; hiển thị điểm là "ước tính".
- **Chất lượng đề AI sinh**: người duyệt + câu hỏi tự báo lỗi.
- **Tín hiệu hành vi nhiễu**: luật đơn giản + bước xác nhận; không coi kết quả suy luận là tuyệt đối.
- **Dev lấn thời gian ôn của chủ dự án**: Claude code, chủ dự án chỉ review; ưu tiên cái dùng được ngay.
- **Bản quyền**: đề từ sách và đề cộng đồng chỉ dùng riêng, gắn nguồn để lọc nếu mở public. Owner đổi ngày 2026-12-25: đề từ sách được xuất bản công khai sau khi duyệt ([spec Nguồn đề](2026-12-25-epic-exam-sources-design.md), Q4).
