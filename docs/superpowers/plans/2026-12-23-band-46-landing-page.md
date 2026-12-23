# BAND-46: Kế hoạch dựng trang giới thiệu

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.
>
> **Gate:** owner bảo bắt đầu làm (2026-12-23), làm thẳng trong một phiên. Q1 và Q3 của spec chưa có câu trả lời riêng, tạm theo đề xuất. Q2 trả lời khi owner xem trang chạy thật, sau Task 5.

> **Đã đổi sau góp ý lần 2 của owner (2026-12-23):** không còn nhãn "Sắp có", `features.ts` và phần "Tới lượt bạn" (`try-it.tsx`). Chỗ nào dưới đây khác với spec thì theo [spec](../specs/2026-12-23-band-46-landing-page-design.md). Task 6 vẫn giữ nguyên.

**Goal:** Khách mở `/` thấy đủ năm phần của trang "Leo hẻm", bằng tiếng Việt và tiếng Anh, trên máy tính và điện thoại.

**Architecture:** `features/town/` giữ mọi thứ 3D và chỉ mở ra `components/hill.tsx`. Cảnh con dốc là Three.js thuần (`createHill`), để cùng một mã vừa chạy trên trang vừa chụp ảnh tĩnh. `features/marketing/` giữ chữ, ảnh và cuộn. Phần nào không cần bấm hay cuộn thì là server component.

**Tech Stack:** Next 16.5.3, React 19.3.1, `three` 0.188.0, next-intl 4.17.4, Tailwind 4, Vitest + jsdom. Không thêm thư viện.

**Spec:** [2026-12-23-band-46-landing-page-design.md](../specs/2026-12-23-band-46-landing-page-design.md)

## Global Constraints

- Nhánh `feature/band-46-landing-page`, một PR. Commit tiếng Anh, mỗi commit một việc. Chỉ push khi owner bảo. Không merge.
- Không sửa file có sẵn trong `features/town/engine/` (BAND-42 đang dùng).
- Chỉ `hill-scene.tsx` và những gì nó import mới được import `three`. HTML của `/` không nhắc tới gói 3D.
- Mọi chữ nằm trong `messages/{vi,en}.json`, khoá giống nhau, lấy nguyên văn từ bảng "Chữ trên trang" của spec.
- Tiêu đề không quá hai dòng ở 360, 820 và 1440.
- Tính năng chưa có phải mang nhãn "Sắp có". Không số người dùng, điểm, lời khen, logo đối tác.
- Không giữ cờ thử (`?live`, `?still`) trong bản thật.

## Review Focus

1. Bật giảm chuyển động hoặc màn hình thấp: phải đọc được cả bốn chặng khi cuộn thường, không có khoảng trống dài. (Task 2)
2. Cuộn nhanh xuống cuối rồi ngược lên trong lúc 3D đang tải: chữ và hình phải khớp chặng. (Task 2)
3. Chỉ gõ dấu cách rồi nộp: nhắc viết trước, không lộ câu mẫu. (Task 3)
4. Câu khách viết có ký tự như `<b>`: hiện nguyên chữ, không thành HTML. (Task 3)
5. GPU bị ngắt giữa chừng: hiện lại ảnh tĩnh, không để ô trống. (Task 1)

---

### Task 1: Cảnh con dốc trong `features/town`

**Files:**
- Create: `src/features/town/hill/path.ts` (đường đi, chỗ nghỉ, góc camera, không import `three`)
- Create: `src/features/town/hill/props.ts` (đồ vật, chuyển từ `lab/kit.ts`)
- Create: `src/features/town/hill/shapes.ts` (dựng cảnh, chuyển từ `lab/scene-a.tsx`)
- Create: `src/features/town/hill/view.ts` (`createHill`)
- Create: `src/features/town/components/hill.tsx`, `src/features/town/components/hill-scene.tsx`
- Test: `tests/unit/features/town/hill.test.tsx`

**Interfaces:**
- Produces:
  - `path.ts`: `STOPS: number[]` (4 chỗ nghỉ), `groundAt(x: number): number`, `between(p: number): { from: number; to: number; k: number }`, `frameAt(p: number, aspect: number): Frame`
  - `view.ts`: `createHill(canvas: HTMLCanvasElement, family: string)` trả `{ draw(shot: { p: number; pointer: { x: number; y: number }; dt: number }), resize(width, height, dpr), evening(), dispose() }`
  - `hill.tsx`: `<Hill progress={RefObject<number>} />`. Tự kiểm máy, tự tải, tự bỏ khi lỗi. Phủ kín phần tử cha.

- [x] **Step 1: Viết test hỏng**
  - `groundAt` không giảm khi `x` tăng từ -10 tới 40, và bằng độ cao mặt phẳng ở cả bốn `STOPS`.
  - `between(0) = {from:0,to:1,k:0}`, `between(1/3).k` là 0 hoặc 1, `between(1) = {from:2,to:3,k:1}`.
  - `<Hill>` không tải cảnh khi: không có chuột, cửa sổ hẹp dưới 900, thấp dưới 600, giảm chuyển động. Tải khi đủ bốn điều kiện.
  - Cảnh báo hỏng (`onFail`) thì `<Hill>` gỡ cảnh ra.
- [x] **Step 2:** `bun run test hill` → FAIL vì chưa có module.
- [x] **Step 3:** Viết các file. Vòng vẽ nằm ở `hill-scene.tsx`: dừng khi khuất màn hình hoặc ẩn tab, gọi `onFail` khi `webglcontextlost` hoặc khi trung bình 60 khung quá 40 ms.
- [x] **Step 4:** `bun run test hill && bun run check-types` → PASS.
- [x] **Step 5:** Commit `feat(town): add the stair hill scene (BAND-46)`.

### Task 2: Khung trang, chữ và đoạn leo

**Files:**
- Modify: `messages/vi.json`, `messages/en.json`, `src/app/layout.tsx`, `src/app/(public)/page.tsx`, `src/config/site.ts`
- Create: `src/features/marketing/{fonts.ts,landing.css}`, `components/{header,climb}.tsx`, `hooks/use-scroll-step.ts`
- Modify: `src/features/marketing/components/landing.tsx`
- Create: `scripts/hill-stills.ts`, `public/landing/hill-{0,1,2,3,end}-{wide,tall}.webp`, `public/landing/share.jpg`
- Test: `tests/unit/features/marketing/climb.test.tsx`

**Interfaces:**
- Consumes: `<Hill progress>`, `createHill`.
- Produces: `useScrollStep(steps: number): { section, progress, step }`; `stepAt(p: number, steps: number): number`; class `.landing` mang token, `.btn`, `.quiet`; `<Landing signedIn={boolean} language={ReactNode} />`.

- [x] **Step 1: Viết test hỏng:** `stepAt` cho `0, 0.16, 0.17, 0.5, 0.84, 1` với 4 chặng ra `0, 0, 1, 2, 3, 3`. HTML dựng ở server có đủ chữ của bốn chặng ở cả hai ngôn ngữ.
- [x] **Step 2:** Chạy, thấy FAIL.
- [x] **Step 3:** Viết phần khung. CSS mặc định là bốn chặng xếp dọc. Chỉ ghim cảnh khi `(scripting: enabled) and (prefers-reduced-motion: no-preference) and (min-height: 600px)`. Bỏ `landing` khỏi chữ gửi cho trình duyệt trong `layout.tsx`.
- [x] **Step 4:** Viết `hill-stills.ts`, chạy để ra ảnh.
- [x] **Step 5:** Test và check-types PASS, mở trang ở 1440 và 390 để nhìn.
- [x] **Step 6:** Commit `feat(landing): climb the hill from B1 to C1 (BAND-46)`.

### Task 3: Tới lượt bạn

**Files:** Create `components/try-it.tsx`, `public/bu-happy.svg`. Test: `tests/unit/features/marketing/try-it.test.tsx`

**Interfaces:** Produces `<TryIt text={TryItText} />`, nhận chữ đã dịch từ server.

- [x] **Step 1: Test hỏng:** trước khi nộp HTML không có câu mẫu. Nộp ô trống hoặc toàn dấu cách thì hiện "Viết một câu trước đã nhé." và vẫn không có câu mẫu. Nộp `I like <b>ngủ</b>` thì thấy đúng chuỗi đó dưới dạng chữ, cùng hai câu mẫu. Bấm "Viết câu khác" thì về ô trống.
- [x] **Step 2–4:** FAIL, viết, PASS.
- [x] **Step 5:** Commit `feat(landing): let visitors write before they see a sample (BAND-46)`.

### Task 4: Năm tính năng, đề thi, đoạn kết

**Files:** Create `features.ts`, `components/{daily,exam,ending}.tsx`. Test: `tests/unit/features/marketing/daily.test.tsx`

**Interfaces:** `features: { key: 'vocabulary' | 'reading' | 'writing' | 'speaking' | 'mock'; ready: boolean }[]`

- [x] **Step 1: Test hỏng:** mỗi tính năng `ready: false` có đúng một nhãn "Sắp có" trong tấm của nó, `ready: true` thì không. Tổng số phút trong `exam.tsx` bằng 172.
- [x] **Step 2–4:** FAIL, viết, PASS.
- [x] **Step 5:** Commit `feat(landing): show the daily steps, the exam and the way in (BAND-46)`.

### Task 5: Thẻ chia sẻ, smoke, đo và cho owner xem

**Files:** Modify `tests/smoke.ts`, `src/app/(public)/page.tsx`, `README.md`. Xoá ba thư mục `lab`.

- [x] **Step 1:** Smoke: `/` có tiêu đề chính, `og:image`, `description` ở cả hai ngôn ngữ, và vẫn không nhắc tới gói 3D.
- [x] **Step 2:** `bun run lint && bun run check-types && bun run test && bun run build && bun run test:smoke` → xanh.
- [x] **Step 3:** Xem từng dòng trong bảng "Từng tình huống" của spec ở 360, 820, 1440, cả vi và en.
- [x] **Step 4:** Lighthouse di động ba lần, GPU khi cuộn ở 1920x1080. Ghi số vào spec, mục "Kết quả".
- [x] **Step 5:** Commit, mở trang ở cổng 34605, mời owner xem.

**Khác với kế hoạch:** Task 2 đến 4 vào chung một commit vì dùng chung CSS và file chữ. Test của ba task này viết sau code, không phải trước.

### Task 6: Sau khi owner xem và BAND-36 merge

- [ ] Sửa theo ý owner.
- [ ] Rebase lên `main`. Gắn link thật và thử từng link. Dùng chung token và font với BAND-36.
- [x] Đối chiếu số liệu đề thi với trang ULIS.
- [ ] Đo lại, mở PR tiếng Anh.
