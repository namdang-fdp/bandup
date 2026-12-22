# BAND-18 — Kế hoạch nối frontend với API và song ngữ

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Owner đã duyệt spec và yêu cầu làm thẳng · 22/12/2026.** Làm trong một phiên, review sau task cuối.

**Goal:** Frontend gọi API thật cùng origin, có kiểu sinh từ OpenAPI, một cách xử lý lỗi và giao diện vi/en theo hồ sơ.

**Architecture:** Trình duyệt vào qua Caddy. Server Next chỉ đọc cookie ngôn ngữ, trình duyệt gọi Spring và đồng bộ cookie với hồ sơ. Test backend giữ `openapi.json` đúng, CI frontend giữ kiểu sinh đúng.

**Tech Stack:** Next 16.5.3, next-intl 4.17.4, openapi-typescript 7.13.0 (dev), Axios, TanStack Query, Vitest. Spring Boot 4, springdoc 3.3.0.

**Spec:** [2026-12-22-band-18-frontend-proxy-i18n-design.md](../specs/2026-12-22-band-18-frontend-proxy-i18n-design.md)

## Global Constraints

- Cookie `NEXT_LOCALE`, giá trị `vi` hoặc `en`, khác thì coi như `vi`, giữ một năm. Múi giờ next-intl `Asia/Ho_Chi_Minh`.
- Không đổi API backend, không bật `/v3/api-docs` khi chạy thật.
- `proxy` không phụ thuộc `frontend`. Không sửa Caddyfile.
- Code dùng chung không import từ `features/`.
- Mỗi commit một việc, tiếng Anh. Chạy `prettier` cho file frontend đã sửa, `spotless:apply` cho backend.

Trong plan, `F` là `frontend/src`, `U` là `frontend/tests/unit`.

## Review Focus

- Lệnh ghi đầu tiên sau khi mở lại trình duyệt (còn phiên, mất cookie CSRF): vẫn thành công (Task 4).
- Bấm đổi ngôn ngữ khi lần đồng bộ cũ còn đang chạy: lựa chọn cuối thắng (Task 6).
- Trình duyệt chặn cookie: không render lại vô hạn (Task 6).
- Caddy trả trang 502 không phải JSON: hiện câu báo lỗi kết nối (Task 4).
- 401 giữa lúc đang xem hồ sơ: dữ liệu cũ biến mất, không gọi lặp (Task 4).

---

### Task 1: Dev cùng origin

**Files:** Create `compose.dev.yml`. Modify `compose.yml`, `.env.example`, `README.md`, `frontend/README.md`, `auth/README.md`.

- [ ] `compose.dev.yml` ghi đè `frontend`: `node:24-bookworm-slim`, `user: "${UID:-1000}:${GID:-1000}"`, `HOME=/tmp`, mount `./frontend:/app`, lệnh `node_modules/.bin/next dev -p 3000`.
- [ ] `compose.yml`: bỏ `env_file`, `NEXT_PUBLIC_BACKEND_URL` và `depends_on` của `frontend`.
- [ ] Chạy `docker compose -f compose.yml -f compose.dev.yml up -d proxy frontend`. Kỳ vọng `/` trả 200, `/api/v1/profile` trả 401 qua cùng cổng proxy.
- [ ] Commit `build(frontend): run the dev server behind the proxy`

### Task 2: Spec OpenAPI có version

**Files:** Create `backend/src/main/java/com/bandup/common/config/OpenApiConfiguration.java`, `backend/src/test/java/com/bandup/OpenApiSpecTest.java`, `backend/openapi.json`. Modify `ProfileResponse.java`, `UpdateProfileRequest.java`, `backend/AGENTS.md`.

**Interfaces:** Produces `backend/openapi.json`, cập nhật bằng `sh mvnw test -Dtest=OpenApiSpecTest -Dopenapi.write=true`.

- [ ] Test `matchesCommittedSpec`: lấy `/v3/api-docs` bằng MockMvc không qua security, bỏ `servers` và `components.securitySchemes`, sắp khoá, so với file. Test `describesResponses`: mọi field của `ProfileResponse` nằm trong `required`, `uiLocale` có type `["string","null"]`.
- [ ] Chạy, thấy lỗi.
- [ ] `OpenApiCustomizer` đánh dấu bắt buộc mọi field của schema, trừ tên kết thúc bằng `Request` và envelope (`Api*`). Khai `types = {"string","null"}` cho `targetExam`, `targetLevel`, `examDate`, `uiLocale` ở response và ba field đầu ở request.
- [ ] Ghi file, chạy lại, PASS. Commit `feat(api): version the OpenAPI document and describe nullable fields`

### Task 3: Kiểu TypeScript và CI

**Files:** Create `F/lib/api/schema.d.ts`. Modify `frontend/package.json`, `bun.lock`, `.prettierignore`, `.github/workflows/ci.yml`.

**Interfaces:** Produces `components['schemas'][...]`, script `api:types`.

- [ ] Script `api:types`: `openapi-typescript ../backend/openapi.json -o src/lib/api/schema.d.ts`.
- [ ] CI: job frontend chạy `bun run api:types` rồi `git diff --exit-code`. `backend/openapi.json` và `backend/src/main/java/*Error.java` kích hoạt thêm job frontend.
- [ ] Sửa thử một field trong `openapi.json`, sinh lại, `git diff --exit-code` phải lỗi. Hoàn lại.
- [ ] Commit `feat(frontend): generate API types from the OpenAPI document`

### Task 4: Client API và lỗi

**Files:** Create `F/lib/api/errors.ts`, `F/lib/query-client.ts`. Modify `F/lib/api/client.ts`, `F/providers/query-provider.tsx`. Test `U/lib/api/errors.test.ts`, `U/lib/api/client.test.ts`, `U/lib/query-client.test.ts`.

**Interfaces:**
- `class ApiError extends Error { status: number | null; code: string; details?: unknown; retryAfter?: number }`
- `toApiError(status: number | null, body?: unknown, retryAfter?: string | null): ApiError`
- `apiClient`: mọi lỗi HTTP hoặc mạng thành `ApiError`. Request bị huỷ giữ nguyên lỗi gốc.
- `makeQueryClient(): QueryClient`, `sessionKey = ['session']`

- [ ] Test `toApiError`: envelope Spring lấy `error.code` và `details`. `{error:"AUTH_UNAVAILABLE"}` lấy chuỗi. `{error:"REQUEST_REJECTED"}` và thân không phải JSON lấy theo status: 400 `INVALID_REQUEST`, 401 `UNAUTHORIZED`, 403 `FORBIDDEN`, 404 `NOT_FOUND`, 502/503/504 `SERVICE_UNAVAILABLE`, khác `UNKNOWN`. `{code}` của Better Auth lấy `code`. 429 luôn `RATE_LIMITED` và đọc `retryAfter`. Không có status là `NETWORK_ERROR`.
- [ ] Test client: lệnh PUT khi không có cookie `XSRF-TOKEN` gọi GET `/auth/me` trước. Có cookie thì không.
- [ ] Test query client: 401 đặt session thành `null`, xoá dữ liệu query khác, không gọi lặp. 401, 403, 429 không thử lại. 502 và lỗi mạng thử lại hai lần. Lệnh ghi không thử lại.
- [ ] Chạy thấy lỗi, viết code, chạy lại PASS. Commit `feat(frontend): normalize API errors and handle expired sessions`

### Task 5: Nền song ngữ

**Files:** Create `F/i18n/locale.ts`, `F/i18n/request.ts`, `F/i18n/types.d.ts`, `frontend/messages/vi.json`, `messages/en.json`, `F/lib/hooks/use-error-message.ts`. Modify `next.config.ts`, `F/app/layout.tsx`, `F/config/site.ts`, `landing.tsx`, `tests/smoke.ts`. Test `U/i18n/locale.test.ts`, `U/i18n/messages.test.ts`, `U/lib/hooks/use-error-message.test.tsx`.

**Interfaces:**
- `type Locale = 'vi' | 'en'`, `isLocale(value: unknown): value is Locale`, `LOCALE_COOKIE`
- `readLocaleCookie(): Locale | null`, `writeLocaleCookie(locale: Locale | null): void` (`null` là xoá)
- `useErrorMessage(): (error: unknown) => string`

- [ ] Smoke trước: `/` không cookie và cookie `xx` có `lang="vi"` và chữ Việt. Cookie `en` có `lang="en"` và chữ Anh.
- [ ] Test `messages`: hai file cùng tập khoá, cùng tham số. Mọi mã trong enum `*Error.java` của Spring có `errors.<MÃ>`.
- [ ] Test `useErrorMessage`: mã đã biết, 429 kèm số giây, mã lạ và lỗi thường ra câu chung, không lộ chữ gốc.
- [ ] Viết code, tất cả PASS. Commit `feat(frontend): add Vietnamese and English with a locale cookie`

### Task 6: Hồ sơ và đổi ngôn ngữ

**Files:** Create `F/lib/session-cookie.ts`, `F/features/identity/api/identity.ts`, `F/features/identity/hooks/use-identity.ts`, `F/features/identity/hooks/use-change-locale.ts`, `F/features/identity/components/locale-sync.tsx`, `locale-switcher.tsx`. Modify `layout.tsx`, `(public)/page.tsx`, `landing.tsx`. Test `U/features/identity/locale.test.tsx`.

**Interfaces:**
- `hasSessionCookie(): Promise<boolean>` (server, nhận cả tên `__Secure-`)
- `useSession()`, `useProfile()`, `useUpdateProfile()`, `useUpdateUiLocale()`, `useChangeLocale(signedIn: boolean)`
- `<LocaleSync />` chỉ render khi có cookie phiên. `<LocaleSwitcher signedIn />`

- [ ] Test: mỗi dòng trong bảng mục 4 của spec, trừ đăng xuất. Thêm: ghi cookie không ăn thì chỉ render lại một lần, và lệnh ghi ngôn ngữ chạy tuần tự.
- [ ] Viết code, PASS. Commit `feat(frontend): connect the profile and sync the UI locale`

### Task 7: Kiểm chứng và tài liệu

**Files:** Modify ADR-007, ADR-011, `docs/adr/README.md`, `docs/architecture/target.md` nếu lệch, `frontend/README.md`.

- [ ] Chạy song song: `lint`, `check-types`, `test`, `build` + `test:smoke`, `mvnw verify`, `test:cross`.
- [ ] Trình duyệt thật qua Caddy, hai phiên cùng tài khoản: đổi `en` ở phiên A, tải lại phiên B thấy `en`. Xoá cookie CSRF rồi đổi, vẫn được. Không lỗi hydration, không request ra ngoài proxy.
- [ ] Commit tài liệu, mở PR, chuyển Kaneo sang In Review.
