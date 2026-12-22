# BAND-17 — Nâng Next 16 và bảo vệ giao diện chuyển tiếp

Trạng thái: **owner đã duyệt Q1–Q5** (2026-12-22) · Task: BAND-17 · Phụ thuộc: BAND-4, BAND-9 (xong) · Mở khoá: BAND-18

## Mục đích

Giao diện hiện tại sẽ được thay theo Claude Design, nhưng trong lúc chờ nó vẫn là bản đang có. Task này làm nó đủ an toàn để đứng tạm và đưa nền lên Next 16, để BAND-18 (proxy, kiểu sinh, i18n) không phải dựng trên bản cũ rồi nâng lại. Task không đổi thiết kế màn hình nào.

Căn cứ: [ADR-011](../../adr/011-web.md) F2 và F8, [audit frontend](../../audit/frontend.md) mục 3.1, 3.2, 3.5, 3.14.

## Hiện trạng

| Vấn đề | Đã kiểm trong code |
|---|---|
| Next 15.5.7 có 37 advisory, 3 critical (số của audit 2026-12-21) | Ghim cứng trong `package.json`. Bản mới nhất là 16.5.3 |
| `/admin/*` mở cho mọi người | `admin/layout.tsx` chỉ dựng sidebar |
| Chưa có cách biết ai là admin | `GET /api/v1/auth/me` chỉ trả `id` và `displayName`. Role đến BAND-19 mới có. Form đăng nhập vẫn gọi API legacy |
| HTML người dùng nhập được render thẳng | 6 chỗ `dangerouslySetInnerHTML` ở 5 file: blog, `reading-passage`, 2 bản `audio-player`, `writing-editor` (2 chỗ) |
| `/flashcard/[id]` trả 500 | Đọc `localStorage` ngay khi render. 4 trang con (`edit`, `learn`, `memorize`, `test`) cùng lỗi. Đã chạy bản standalone hiện tại (2026-12-22): 40 route, chỉ 5 trang này lỗi, 35 route còn lại trả 200 |
| Không có test frontend | CI chỉ chạy lint, typecheck và build |

## Phạm vi

1. **Flashcard.** Năm trang dùng chung một hook đọc bộ thẻ an toàn khi render phía server. Không có bộ thẻ thì hiện thông báo ngắn và link về `/flashcard`.
2. **Admin.** Tắt toàn bộ `/admin/*` (Q2).
3. **HTML.** Một component `SafeHtml` lọc theo allowlist, thay cả 6 chỗ (Q3). Lint cấm `dangerouslySetInnerHTML` ở nơi khác.
4. **Next 16.** Nâng `next`, `eslint-config-next` lên 16.5.3, React lên 19.3.1, sửa các điểm vỡ bên dưới.
5. **Lint.** Chuyển từ `next lint` (đã bị gỡ) sang ESLint CLI (Q4).
6. **Kiểm thử.** Vitest cho bộ lọc HTML, smoke test chạy trên bản build standalone. Cả hai vào CI.
7. **Tài liệu.** Cập nhật ADR-011 (Q1), bảng ADR và README frontend. Đo lại cache `.next/cache` trong CI như ghi chú trên Kaneo.

Thứ tự: sửa ba lỗ hổng trên Next 15 trước, sau đó mới nâng. Smoke test xanh trước khi nâng, nên lỗi xuất hiện sau đó là do việc nâng gây ra.

## Ngoài phạm vi

- Proxy cùng origin, kiểu OpenAPI, xử lý 401/403, i18n (BAND-18). Role và guard admin thật (BAND-19).
- Lọc HTML khi lưu ở backend: làm khi port community (BAND-29) và content (BAND-21). Backend mới chưa nhận HTML.
- Tải bộ thẻ từ API khi `localStorage` trống (BAND-25). Ẩn menu room/blog (F5, chưa duyệt).
- Đổi giao diện, xoá component, dọn ảnh và thư viện thừa.

## Thiết kế

### Khoá admin

ADR-011 F8 ghi: chưa xác minh được quyền thì tắt route. Hiện đúng là trường hợp đó.

| Cách | Đánh đổi |
|---|---|
| **A. Đổi `app/admin` thành `app/_admin` (đề xuất)** | Next loại [thư mục `_`](https://nextjs.org/docs/app/getting-started/project-structure#private-folders) khỏi routing. Không còn route nên không có guard để lách, kể cả request RSC. Code vẫn được typecheck. Bật lại bằng cách đổi tên |
| B. `proxy.ts` trả 404 | Thêm code chạy ở mọi request khớp. Audit đã ghi nhận nhiều advisory lách lớp này nên không nên là lớp duy nhất |
| C. Chỉ yêu cầu đăng nhập | Chặn được khách ẩn danh, nhưng mọi tài khoản đều vào được admin |

Với A, **owner cũng không vào được `/admin`** cho đến khi BAND-19 có role. Các trang đó gọi API legacy không còn chạy hoặc hiện dữ liệu mẫu, nên không mất chức năng đang dùng. Đăng nhập xong luôn về `/`, vì đích `/admin` cũ sẽ là 404.

Phía API không cần sửa: Spring mặc định từ chối và hiện chỉ có `/api/v1/auth/me`.

### Lọc HTML

Dùng `dompurify`, chỉ chạy trong trình duyệt. Không dùng `isomorphic-dompurify` vì nó kéo jsdom vào server và cần Node mới hơn Node 20 trong Dockerfile. Dữ liệu ở cả 6 chỗ đều được tải phía client nên server không cần render HTML này.

**Không lọc được thì không hiện.** Khi thiếu DOM, DOMPurify không lọc: hoặc không có hàm `sanitize`, hoặc trả nguyên đầu vào. `sanitizeHtml` phải trả chuỗi rỗng trong trường hợp đó.

Allowlist lấy theo hai nguồn tạo HTML là trình soạn thảo blog và công cụ crawl đề:

- **Thẻ:** đoạn văn, tiêu đề, danh sách, bảng, định dạng chữ, `a`, `img`, `pre/code`, `blockquote`, `figure`, `div/span`.
- **Thuộc tính:** `href target rel src alt title width height colspan rowspan start` và `style`.
- **`style`** chỉ giữ `color`, vì trình soạn thảo có chọn màu chữ.
- **Bỏ `class` và `id`.** Class Tailwind như `fixed inset-0` đủ để phủ một link giả lên cả trang.
- **Ảnh `data:`** được giữ vì trình soạn thảo chèn ảnh base64.

`reading-passage` tách đoạn văn và câu hỏi dựa vào class, nên lọc sau khi tách.

Hai chỗ không đổi: `ui/chart.tsx` (CSS sinh từ hằng số) và nút in chứng chỉ (`document.write` lại nội dung React đã escape).

### Flashcard

`useStoredDeck(id)` dùng `useSyncExternalStore`: server nhận `null`, client đọc `localStorage`. Cách `useEffect` + `setState` bị quy tắc lint mới của Next 16 báo lỗi.

Hành vi còn lại: app xoá mọi `deck:*` mỗi lần tải trang (`initDeckAutoClear`), nên tải lại hoặc mở link trực tiếp sẽ thấy thông báo "không có bộ thẻ" thay vì lỗi 500. Muốn hiện đúng bộ thẻ cần API của BAND-25 (Q5).

### Điểm vỡ khi lên Next 16

| Thay đổi ([hướng dẫn chính thức](https://nextjs.org/docs/app/guides/upgrading/version-16)) | Chỗ phải sửa |
|---|---|
| `searchParams` chỉ còn dạng bất đồng bộ | `payment/success` đang đọc đồng bộ. Audit chưa ghi nhận chỗ này |
| Chỉ cho phép `quality` 75 | Đang dùng 85, 90, 100: khai báo `images.qualities` |
| `images.domains` deprecated | Bỏ. Host CloudFront đã có trong `remotePatterns`, `api.microlink.io` không nơi nào dùng |
| Gỡ `next lint`, cấu hình ESLint dạng flat | Đổi script, bỏ `FlatCompat` và `@eslint/eslintrc` |
| `eslint-plugin-react-hooks` v7 thêm rule mức error | Xem Q4 |
| Turbopack là mặc định | Bỏ cờ `--turbopack` |

Giữ ESLint 9 và TypeScript 5. `eslint-config-next` 16.5.3 chưa hỗ trợ TypeScript từ 6.1.

## Nghiệm thu

- `bun run lint`, `check-types`, `test`, `build` và smoke test xanh trong CI.
- Smoke trên bản standalone: mọi trang còn định tuyến trả 200, gồm 5 trang flashcard. `/admin` và 6 trang con trả 404, cả khi có header `RSC: 1`. `payment/success` hiện đúng tham số.
- Vitest: script, `onerror`, `javascript:`, iframe, form, SVG và class phủ trang đều bị vô hiệu. Bảng, ảnh và màu chữ còn nguyên. Không có DOM thì trả rỗng.
- Smoke test cũng xanh trên image Docker build từ nhánh. Đây là bằng chứng chạy tay, CI chưa build image frontend.
- `bun audit` không còn advisory nào của `next` đã báo ở 15.5.7. Ghi lại nếu 16.5.3 có advisory mới.
- Fixture HTML tự viết, không lấy đề đã crawl.

## Rủi ro

- **Số lỗi lint mới chưa biết.** 56 file có dùng `useEffect`. Chưa cài thử vì chờ duyệt, và đây là phần ảnh hưởng thời gian nhiều nhất.
- **Allowlist có thể bỏ sót** thẻ trong đề crawl, vì repo không có mẫu thật. Chữ bên trong thẻ lạ thường vẫn được giữ, riêng ô nhập liệu trong đề sẽ mất. Trả lời vẫn dùng ô riêng của app.
- **Không kiểm được với dữ liệu thật**, vì backend mới chưa có API blog, đề thi và flashcard.

## Câu hỏi cho owner

| # | Câu hỏi | Đề xuất |
|---|---|---|
| Q1 | Duyệt ADR-011 F2 và F8, giữ F3–F7 ở Proposed? | Có. F3 và F4 thuộc BAND-18 |
| Q2 | Tắt hẳn `/admin` với mọi người, gồm cả owner, đến khi BAND-19 có role? | Có, cách A |
| Q3 | Bỏ `class` và mọi `style` trừ màu chữ trong HTML người dùng? | Có. Ảnh trong đề có thể mất khoảng cách lề |
| Q4 | Rule React mới báo lỗi trên code cũ thì sửa hết hay hạ xuống cảnh báo? | Hạ đúng những rule đang có lỗi xuống `warn`, sửa ở file task này chạm tới. Phần lớn UI cũ sẽ bị thay |
| Q5 | Tải lại trang flashcard sẽ mất bộ thẻ và hiện thông báo, chấp nhận đến BAND-25? | Có. Giữ bộ thẻ qua lần tải lại thì dễ, nhưng bộ thẻ riêng tư sẽ nằm lại trên máy dùng chung |
