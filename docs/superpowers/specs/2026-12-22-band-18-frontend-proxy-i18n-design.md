# BAND-18 — Nối frontend với API, kiểu OpenAPI và song ngữ

**Owner đã duyệt Q1–Q5** · 22/12/2026 · [Kaneo BAND-18](https://kaneo.dorriss.com/dashboard/workspace/L2xwoDH5loB5xcW8pEwbZ3zmA3uZALpN/project/qiwtlv5jjfkwisvajnkvunxy/task/ebbf6pmgx0pytplcvs75ifda) · [Kế hoạch triển khai](../plans/2026-12-22-band-18-frontend-proxy-i18n.md)

BAND-11, 13, 17, 19 và 38 đã Done. BAND-18 đang chặn BAND-36 (màn hình auth và hồ sơ) và BAND-30.

## Task này làm gì

Frontend hiện chỉ có một trang chờ, chưa gọi API nào và chữ viết cứng tiếng Việt. Sau BAND-18:

- Khi dev, mở một địa chỉ duy nhất là thấy cả giao diện, auth và API. Sửa code thì trang tự cập nhật.
- Backend đổi API mà frontend chưa theo thì CI báo lỗi.
- Giao diện có tiếng Việt và tiếng Anh. Người đã đăng nhập đổi ngôn ngữ ở máy này thì máy khác thấy theo.
- BAND-36 chỉ cần dựng màn hình: hook hồ sơ, xử lý lỗi và chữ song ngữ đã có sẵn.

**Ngoài phạm vi:** màn đăng nhập, đăng xuất, hồ sơ và chuyển hướng về trang đăng nhập (BAND-36), màn admin, deploy VPS (BAND-31, BAND-32).

## Quyết định của owner

| # | Câu hỏi | Đề xuất | Nếu chọn khác |
|---|---|---|---|
| Q1 | Duyệt F3, F4 của [ADR-011](../../adr/011-web.md) và phần cookie, SSR của [ADR-007](../../adr/007-locale.md)? | Có, theo cách làm trong spec này | Dừng, chưa code |
| Q2 | Dev server chạy ở đâu? Tường lửa trên máy hiện chặn container gọi ra dev server | Chạy `next dev` trong Docker Compose | Vẫn chạy trên máy, owner mở tường lửa cho Docker và Caddy cần thêm biến địa chỉ |
| Q3 | Server Next có gọi Spring để lấy hồ sơ không? | Không. Server chỉ đọc cookie ngôn ngữ, trình duyệt tự lấy hồ sơ | Không bị nháy ngôn ngữ ở lần đầu trên máy mới, nhưng phải xử lý thêm việc gia hạn phiên |
| Q4 | Hồ sơ chưa có ngôn ngữ thì có tự lưu không? | Chỉ lưu khi khách đã tự chọn (có cookie). Chưa chọn thì để trống | Lưu luôn `vi`: hồ sơ ghi một lựa chọn mà người dùng chưa hề chọn |
| Q5 | Cho sửa nhẹ backend để kiểu sinh ra dùng được? | Có. Chỉ sửa tài liệu OpenAPI, không đổi API | Frontend tự khai lại field nào bắt buộc, dễ lệch, trái mục đích của F3 |

## 1. Chạy cùng một địa chỉ khi dev

Spring và auth kiểm `Origin` khi ghi, nên trình duyệt phải vào qua Caddy (`PROXY_PORT`), không vào thẳng cổng dev server.

| Phương án | Đánh giá |
|---|---|
| **A. `next dev` trong Compose** (đề xuất) | Cùng đường đi với production, không sửa Caddyfile. Đã thử: trang trả 200 và trình duyệt tự cập nhật khi sửa code |
| B. `next dev` trên máy, Caddy gọi ra | Đã thử: timeout, nhiều khả năng do tường lửa. Mỗi máy phải tự mở |
| C. Next tự chuyển tiếp API | Bỏ qua Caddy nên dev khác production, mất header IP dùng cho giới hạn tần suất |

- Thêm `compose.dev.yml` ghi đè service `frontend`: image Node 24, mount thư mục `frontend/`, chạy bằng user của máy để file sinh ra không thuộc root.
- Dọn `frontend` trong `compose.yml`: bỏ `NEXT_PUBLIC_BACKEND_URL` và `.env.frontend`, không còn code nào đọc.
- `proxy` không phụ thuộc `frontend`, để `test:cross` vẫn chạy khi không có image frontend.

## 2. Kiểu sinh từ OpenAPI

```mermaid
flowchart LR
    A[Spring] -->|test backend| B[openapi.json]
    B -->|openapi-typescript| C[schema.d.ts]
    C --> D[Hook viết tay]
```

- `backend/openapi.json` và `frontend/src/lib/api/schema.d.ts` đều commit.
- **CI backend:** test so spec sinh ra với file đã commit. **CI frontend:** sinh lại kiểu rồi kiểm diff. Đổi `openapi.json` phải kích hoạt cả job frontend.
- Không bật `/v3/api-docs` khi chạy thật.

Đã sinh thử và thấy spec hiện tại chưa đủ tốt (Q5):

| Vấn đề | Cách sửa |
|---|---|
| Mọi field trả về đều thành tuỳ chọn | Một customizer chung đánh dấu bắt buộc. Đã thử, chạy đúng |
| `uiLocale`, `targetExam`, `targetLevel`, `examDate` không ghi là có thể `null` | Khai `types = {"string", "null"}` ở từng field. `@Nullable` không có tác dụng |
| Lỗi 4xx dùng chung kiểu với thành công | Để nguyên. Frontend khai tay một kiểu lỗi chung vì mọi lỗi Spring cùng dạng |
| Spec lẫn địa chỉ máy và cấu hình chỉ có trong test | Loại khỏi file commit |

## 3. Gọi API và xử lý lỗi

Dùng `apiClient` (Axios) sẵn có. Tên cookie và header CSRF mặc định của Axios trùng với Spring. Khi chưa có cookie CSRF, client gọi một GET trước lệnh ghi đầu tiên, nếu không lệnh đó bị 403.

Mọi lỗi được đưa về một dạng: `status`, `code`, `details`, `retryAfter`. Hàm này đọc được lỗi của cả Spring và auth, để BAND-36 dùng lại.

| Tình huống | Hành vi |
|---|---|
| 401 | Coi là chưa đăng nhập, xoá dữ liệu cá nhân khỏi cache. BAND-36 thêm chuyển trang |
| 403 | Báo không có quyền, không coi là đăng xuất |
| 429 (chỉ từ auth) | Báo chờ bao nhiêu giây theo `X-Retry-After`, không tự thử lại |
| 503, 502, mất mạng | Báo lỗi kết nối. Chỉ thử lại lệnh đọc, tối đa hai lần |
| Mã lạ | Câu báo lỗi chung, không hiện nguyên văn từ server |

Hook mới: đọc phiên (`/auth/me`), đọc và sửa hồ sơ, đổi ngôn ngữ.

## 4. Song ngữ

Dùng `next-intl` không có locale trong URL. Chữ nằm ở `frontend/messages/vi.json` và `en.json`. Cookie `NEXT_LOCALE` nhận `vi` hoặc `en`, giá trị khác coi như `vi`, giữ một năm.

| Tình huống | Hành vi |
|---|---|
| Khách đổi ngôn ngữ | Ghi cookie, render lại |
| Người đã đăng nhập đổi | Lưu hồ sơ trước, thành công mới đổi cookie. Lỗi thì báo và giữ ngôn ngữ cũ |
| Phiên hết hạn đúng lúc đổi | Xử lý như khách |
| Hồ sơ khác cookie | Theo hồ sơ: đổi cookie, render lại |
| Hồ sơ `null`, có cookie | Lưu cookie lên hồ sơ (Q4) |
| Hồ sơ `null`, không cookie | Giữ `vi`, không lưu |
| Đăng xuất | Xoá cookie, để máy dùng chung không giữ lựa chọn cũ. BAND-36 gọi khi dựng nút đăng xuất |

Trang chờ có thêm ô chọn ngôn ngữ, BAND-36 dùng lại. Chỉ gọi hồ sơ khi có cookie phiên, để khách không gây lỗi 401 mỗi lần mở trang.

**Vì sao server không gọi Spring (Q3):** Spring có thể trả cookie phiên gia hạn, nhưng server component của Next không chuyển được cookie đó về trình duyệt. Auth chỉ gia hạn mỗi ngày một lần, nên nếu server luôn gọi trước, người dùng vẫn bị đăng xuất sau 30 ngày dù học hằng ngày. Khi có màn hình thật sự cần gọi từ server thì thiết kế lúc đó.

## 5. Route chờ đối chiếu với design

| Màn | Đường dẫn đề xuất | Căn cứ |
|---|---|---|
| Trang giới thiệu | `/` | Design |
| Đăng nhập | `/auth/login` | Design |
| Đăng ký, chờ xác minh, 2FA | `/auth/register`, `/auth/verify-email`, `/auth/two-factor` | Chưa có trong design |
| Quên mật khẩu | `/auth/forgot-password` | Design không ghi đường dẫn |
| Đặt lại mật khẩu | `/reset-password` | Email của auth đang trỏ tới đây |
| Tài khoản, trang chủ | `/account`, `/home` | Design |
| Quản lý người dùng | `/admin/users` | Design không ghi đường dẫn |

BAND-36 chốt bảng này. BAND-18 không tạo route nào.

## Nghiệm thu

| Yêu cầu trên Kaneo | Bằng chứng |
|---|---|
| SSR hai ngôn ngữ | Smoke test: không cookie, `vi`, `en`, cookie lạ. Kiểm cả chữ và `<html lang>` |
| 401, 403 | Vitest cho từng dòng ở bảng lỗi, gồm phản hồi không phải JSON |
| Đổi ngôn ngữ với hồ sơ thật | Vitest cho từng dòng ở bảng song ngữ. Chạy tay trên trình duyệt qua Caddy với hai phiên thật, ghi kết quả vào PR |
| Cùng origin | Lần chạy trên không có request nào ra ngoài địa chỉ proxy |
| Kiểu không lệch | CI đỏ khi sửa thử một field mà không sinh lại |
| Đủ bản dịch | Test `vi.json` và `en.json` cùng tập khoá. Mã lỗi trong `openapi.json` không được liệt kê nên test đọc thẳng các enum lỗi của Spring |

Lint, typecheck, build, backend `verify` và `test:cross` vẫn xanh. Không thêm Playwright ở đây: BAND-36 mới có luồng đăng nhập để tự động hoá.

## Rủi ro và giới hạn

- Đọc cookie ở layout gốc khiến mọi trang render theo từng request, không còn trang tĩnh.
- Máy mới có thể hiện tiếng Việt trong chốc lát rồi mới đổi sang ngôn ngữ của hồ sơ.
- Bản tiếng Anh do agent viết, owner đọc lại trong PR.
- Email auth vẫn theo ngôn ngữ trình duyệt, không theo hồ sơ.
