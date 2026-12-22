# BAND-41 — Kế hoạch dựng nền 3D trong Next

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Gate:** owner đã duyệt spec (Q1–Q4 theo đề xuất) và kế hoạch này, làm thẳng trong một phiên, review sau task cuối (2026-12-22).

**Goal:** Owner mở `/alley`, đi trên một mảnh sân thử có nét mực như spike, rời trang thì không sót gì.

**Architecture:** Luật (đi, va chạm, trời, âm thanh, phím) là TypeScript thuần trong `engine/`, có unit test. Component R3F mỏng, chỉ gọi luật mỗi khung hình. Một đối tượng `createTown()` cho mỗi lần mở trang giữ mọi thứ có trạng thái và dọn khi rời đi. Phần kiểm điều kiện máy không import Three.js.

**Tech Stack:** Next 16.5.3, React 19.3.1, `three` 0.188.0, `@react-three/fiber` 9.8.2, `@types/three` 0.188.0 (dev), next-intl, Tailwind 4, Vitest + jsdom.

**Spec:** [2026-12-22-band-41-town-engine-design.md](../specs/2026-12-22-band-41-town-engine-design.md)

## Global Constraints

- Nhánh `feature/band-41-town-engine`, một PR. Commit tiếng Anh, mỗi commit một việc, có dòng Co-Authored-By. Chỉ push lên `origin` khi owner bảo. Không merge.
- `spikes/town` chỉ để đọc. Không import, không sửa.
- Ghim đúng phiên bản ở trên (`bun add --exact`). Không thêm drei, rapier hay thư viện nào khác.
- Không giữ trạng thái đổi được ở cấp file trong `engine/`. Ngoại lệ duy nhất: bộ đếm mã nét, chỉ tăng.
- Không đọc `window`, `document`, `matchMedia` lúc nạp module.
- Chỉ `components/scene.tsx` và những gì nó import mới được import `three`. `town.tsx`, `support.ts`, `font.ts`, `fonts.ts` thì không.
- Trong `useFrame`, lấy `gl`, `scene`, `camera` từ tham số của callback, không từ `useThree()`. ESLint chặn việc sửa giá trị lấy từ hook.
- Tên thuộc tính hình học giữ như spike: `position`, `normal`, `color`, `partId`. Task 6 cần nạp được hẻm của spike.
- Số lấy nguyên từ spike: đi 1.9, chạy 3.6, nhảy 3.1, trọng lực 9.8, bán kính người 0.2, `dt` tối đa 0.05, chuột 0.0024 và 0.002 (kẹp ±120), pitch −0.3 đến 1.2, zoom 5.4 (2.2 đến 26), camera fov 42, near 0.2, far 90, dpr `[1.25, 1.5]`, bóng 4096 phủ ±13.
- Mọi chữ nằm dưới khoá `town` trong `messages/`. Mỗi commit qua `lint`, `check-types`, `test`. Chạy `prettier` cho file đã sửa.

Trong plan, `T` là `frontend/src/features/town`, `U` là `frontend/tests/unit/features/town`.

## Review Focus

1. Bộ gõ tiếng Việt đang bật (`event.key` là `Process`): vẫn đi được (Task 4).
2. Giữ W rồi Alt-Tab: nhân vật dừng (Task 4).
3. Tab ẩn 10 phút rồi quay lại: không vọt đi (Task 4), âm thanh đã tạm dừng và chạy lại (Task 5).
4. Vào lại `/alley` lần hai: chỉ một lớp tiếng gió, không chồng (Task 5).
5. Mất mạng nên không tải được font: cảnh vẫn mở, chữ dùng font thay thế (Task 1).

## Cấu trúc file

| File | Việc |
|---|---|
| `src/app/(public)/alley/page.tsx` | Route, tiêu đề, `noindex` |
| `T/fonts.ts`, `T/engine/font.ts` | Khai báo Baloo 2. Chờ font tải xong |
| `T/engine/support.ts` | Kiểm chuột và WebGL 2 |
| `T/components/town.tsx` | Chọn lời báo hay cảnh, tải gói 3D |
| `T/components/scene.tsx` | `<Canvas>`, nối engine với màn hình, dọn khi rời |
| `T/components/{sky,player,hud}.tsx` | Trời, nhân vật và camera, nút bấm |
| `T/engine/town.ts` | `createTown()`: tạo và dọn mọi thứ của một lần mở trang |
| `T/engine/{palette,batch,materials,ink,sign,world}.ts` | Dựng hình và nét mực |
| `T/engine/{sky,walk,player,controls,body,sound}.ts` | Luật |
| `T/hooks/use-mood.ts` | Buổi theo giờ thật hoặc theo lựa chọn |
| `T/maps/yard.ts` | Sân thử: hình và khối chắn |

---

### Task 1: Route và kiểm điều kiện máy

**Files:** Create `alley/page.tsx`, `T/fonts.ts`, `T/engine/font.ts`, `T/engine/support.ts`, `T/components/town.tsx`, `T/components/scene.tsx`. Modify `package.json`, `bun.lock`, `messages/vi.json`, `messages/en.json`, `tests/smoke.ts`. Test `U/town.test.tsx`, `U/font.test.ts`.

**Interfaces:**
- `type Support = 'checking' | 'ok' | 'no-mouse' | 'no-webgl'`
- `readSupport(): Support`, `subscribeSupport(onChange: () => void): () => void`
- `loadFont(family: string): Promise<void>`, không bao giờ reject
- `signFamily: string` (từ `Baloo_2(...).style.fontFamily`), `<Town />`, `<Scene />`

- [ ] **Step 1:** Ghi mốc trang chủ: `bun run build`, tổng gzip các file `/_next/static/**/*.js` mà HTML của `/` nhắc tới. Lần thử trước là 244.171 byte. Ghi số vào PR.
- [ ] **Step 2:** Thêm ba gói. `bun run check-types` vẫn xanh.
- [ ] **Step 3:** Viết `U/town.test.tsx` (jsdom, giả `matchMedia`, `HTMLCanvasElement.prototype.getContext`, mock `T/fonts` và `T/components/scene`):

```ts
it('asks for a computer when there is no mouse');          // matches=false: hiện town.needMouse, không gọi getContext, không nạp scene
it('opens the scene once a mouse is plugged in');          // matches false -> true, bắn 'change': thấy scene
it('explains a missing WebGL 2');                          // getContext('webgl2') trả null: hiện town.needWebgl
it('explains a missing float colour buffer');              // có webgl2, getExtension trả null cho cả hai EXT_color_buffer_*: town.needWebgl
it('opens the scene and frees the test context');          // đủ điều kiện: thấy scene, loseContext được gọi 1 lần
```

  Và `U/font.test.ts`: `document.fonts.load` reject thì `loadFont` vẫn resolve. `load` được gọi với `800 64px <family>` và chuỗi có dấu `Ngõ Bậc cà phê`, để trình duyệt tải cả phần chữ Việt.
- [ ] **Step 4:** Chạy `bun run test`. Kỳ vọng: lỗi vì chưa có module.
- [ ] **Step 5:** Viết code. Kiểm chuột bằng `(any-hover: hover) and (any-pointer: fine)`, kiểm trước WebGL. Đọc bằng `useSyncExternalStore` với giá trị phía server là `checking`. Kết quả WebGL chỉ tính một lần. `Town` tải cảnh bằng `next/dynamic` (`ssr: false`), chờ cả `import('./scene')` và `loadFont(signFamily)`. `Scene` ở bước này là `<Canvas>` trống nền `#f9d3de`.
- [ ] **Step 6:** Thêm chữ:

| Khoá `town.` | vi | en |
|---|---|---|
| `title` | Hẻm Bậc Thang | Hẻm Bậc Thang |
| `loading` | Đang dựng con hẻm… | Building the alley… |
| `needMouse` | Con hẻm cần máy tính có chuột và bàn phím. | The alley needs a computer with a mouse and keyboard. |
| `needWebgl` | Trình duyệt này chưa vẽ được cảnh 3D. Hãy cập nhật trình duyệt hoặc bật tăng tốc phần cứng rồi tải lại trang. | This browser cannot draw the 3D scene. Update it or turn on hardware acceleration, then reload the page. |
| `leave` | Về trang chủ | Back to home |
| `enter` | Bấm để đi lượn | Click to wander |
| `sky` | Bầu trời | Sky |
| `moods.morning`, `noon`, `dusk`, `night` | Sáng, Trưa, Chiều tà, Tối | Morning, Noon, Dusk, Night |
| `mute`, `unmute` | Tắt tiếng, Bật tiếng | Mute, Unmute |
| `keys` | `<k>WASD</k> đi <k>Chuột</k> nhìn <k>Shift</k> chạy <k>Space</k> nhảy <k>1–4</k> đổi trời <k>M</k> tiếng <k>Esc</k> thả chuột` | `<k>WASD</k> walk <k>Mouse</k> look <k>Shift</k> run <k>Space</k> jump <k>1–4</k> sky <k>M</k> sound <k>Esc</k> free the mouse` |

- [ ] **Step 7:** `tests/smoke.ts`: thêm `excludes?: string[]` cho `Check`. `/alley` phải có `content="noindex, nofollow"`. Khi không dùng `SMOKE_URL`, tìm các file trong `.next/static/chunks` có chữ `WebGLRenderer`. Danh sách phải có ít nhất một file, và HTML của `/` không được nhắc file nào trong đó.
- [ ] **Step 8:** Chạy `lint`, `check-types`, `test`, `build`, `test:smoke`. Kỳ vọng: xanh, tổng JS của `/` lệch mốc dưới 100 byte. Thử import tĩnh `three` vào trang chủ: smoke phải đỏ. Hoàn lại.
- [ ] **Step 9:** Commit `feat(town): add the /alley route with device checks (BAND-41)`

### Task 2: Dựng hình và nét mực

**Files:** Create `T/engine/{palette,batch,materials,ink,sign,world,town}.ts`, `T/maps/yard.ts`. Modify `T/components/scene.tsx`. Test `U/batch.test.ts`.

**Interfaces:**
- `type Random = (min?: number, max?: number) => number`, `createRandom(seed: number): Random`
- `newId(): number`
- `class Batch { constructor(random: Random, options?: { bend?: boolean; stack?: Matrix4[] }) }` với `at`, `add`, `box`, `cyl`, `blob`, `tube` như spike, `build(): BufferGeometry`
- `type WorldGeometry = { inked: BufferGeometry; glow: BufferGeometry; ticks: BufferGeometry; signs: { geometry: BufferGeometry; map: CanvasTexture }[] }`
- `createWorld(seed: number, family: string): { inked: Batch; glow: Batch; ticks: Batch; sign(...): void; finish(): WorldGeometry }`. Ba batch dùng chung `stack`, nên `at` trên một batch áp cho cả ba
- `createMaterials(): { ramp; toon; glow; flat; star; dispose(): void }`
- `createInk(): { render(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): void; dispose(): void }`
- `createTown(): { materials; ink; dispose(): void }`, `buildYard(family: string): WorldGeometry`

- [ ] **Step 1:** Viết `U/batch.test.ts`:

```ts
it('builds the same shapes from the same seed');           // position bằng nhau từng số
it('builds different shapes from another seed');
it('is not disturbed by another batch');                   // dựng batch B xen giữa, position của A không đổi
it('gives every part its own id past 2048');               // 3000 box: 3000 partId khác nhau
it('returns an empty geometry when nothing was added');    // spike từng trắng trang vì lô kính rỗng
```

- [ ] **Step 2:** Chạy, thấy lỗi. Viết `palette`, `batch`, `materials`, `world`, `sign` theo spike. Chạy lại, PASS.
- [ ] **Step 3:** Viết `ink.ts` theo spike với `SAMPLES = 0` (Q1). Đổi phần mã nét như sau, đã kiểm trên hình thật:

```glsl
// Lớp mã nét: hai kênh cho hướng bề mặt, hai kênh cho mã. Nền là vec4(0).
vec2 signOf(vec2 v){ return vec2(v.x >= 0. ? 1. : -1., v.y >= 0. ? 1. : -1.); }
vec2 encode(vec3 n){ n.xy /= abs(n.x) + abs(n.y) + abs(n.z);
  return n.z >= 0. ? n.xy : (1. - abs(n.yx)) * signOf(n.xy); }
float id = floor(vId + .5);
gl_FragColor = vec4(encode(normalize(vN)), mod(id, 2048.), floor(id / 2048.) + 1.);

// Lớp vẽ nét
vec3 decode(vec2 e){ vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); float t = max(-n.z, 0.);
  n.x += n.x >= 0. ? -t : t; n.y += n.y >= 0. ? -t : t; return normalize(n); }
if (any(greaterThan(abs(a.ba - b.ba), vec2(.5))) || any(greaterThan(abs(a.ba - c.ba), vec2(.5)))) e.x = 1.;
if (c.a > .5 && dot(decode(a.rg), decode(b.rg)) < .72) e.y = 1.;
```

- [ ] **Step 4:** Viết `buildYard` theo sơ đồ trong spec, khu 24 x 16 quanh gốc toạ độ: đường, vỉa hè cao 0.13, tường 6 x 3 có biển "Ngõ Bậc Thang" và ô cửa sáng đèn, tường thấp cao 1, một cây, hai thùng gỗ kề nhau, vài vết trên đường.
- [ ] **Step 5:** `Scene` giữ `createTown()` bằng `useState`, dọn trong cleanup của effect. Gọi `ink.render` trong `useFrame(..., 1)`. `dispose()` xong phải dùng lại được, vì dev mount hai lần.
- [ ] **Step 6:** Mở `PORT=34105 bun run dev`, vào `http://localhost:34105/alley`. Kỳ vọng: có viền giữa hai thùng gỗ, chữ biển đúng Baloo 2 và đủ dấu, console không lỗi. Cộng tạm 100.000 vào mã nét, hình không đổi. Hoàn lại.
- [ ] **Step 7:** Commit `feat(town): draw inked geometry with ids that scale (BAND-41)`

### Task 3: Bốn bầu trời

**Files:** Create `T/engine/sky.ts`, `T/hooks/use-mood.ts`, `T/components/sky.tsx`, `T/components/hud.tsx`. Modify `scene.tsx`. Test `U/sky.test.tsx`.

**Interfaces:**
- `type Mood = 'morning' | 'noon' | 'dusk' | 'night'`, `MOODS: Record<Mood, MoodLight>` với số của spike
- `moodAt(hour: number): Mood`
- `useMood(): [mood: Mood, choose: (mood: Mood) => void]`
- `<Sky mood town />`, `<Hud mood onMood />`

- [ ] **Step 1:** Viết `U/sky.test.tsx`:

```ts
it.each([[0,'night'],[4,'night'],[5,'morning'],[9,'morning'],[10,'noon'],[15,'noon'],[16,'dusk'],[18,'dusk'],[19,'night'],[23,'night']])('hour %i is %s');
it('follows the clock while the page stays open');         // 15:59 -> 16:01: noon -> dusk
it('keeps the mood the player picked');                    // chọn night lúc 15:59, sang 16:01 vẫn night
```

- [ ] **Step 2:** Chạy, thấy lỗi. Viết code. `useMood` xem lại giờ mỗi phút.
- [ ] **Step 3:** `Sky`: chuyển màu mượt như spike, chỉ vẽ lại bóng trong lúc đang chuyển. Sao và ba đám mây. Mây đứng yên khi `prefers-reduced-motion`. Vệt đèn trên đất không làm.
- [ ] **Step 4:** `Hud`: bốn nút có `aria-pressed` trong `<nav aria-label={t('sky')}>`, phím 1 đến 4, link "Về trang chủ" bằng `next/link`. Bỏ qua phím khi giữ Ctrl, Alt hoặc Cmd. Kiểu nút như spike, viền focus thấy rõ.
- [ ] **Step 5:** Chạy test, PASS. Xem đủ bốn buổi trên trình duyệt, ban đêm ô cửa sáng đèn.
- [ ] **Step 6:** Commit `feat(town): follow the real time of day (BAND-41)`

> **Vòng 1 cho owner:** xem nét và bốn bầu trời, đặt cạnh spike. Chốt Q1 bằng mắt. Đổi ý thì chỉ sửa `SAMPLES`.

### Task 4: Đi và nhìn

**Files:** Create `T/engine/{walk,player,controls,body}.ts`, `T/components/player.tsx`. Modify `yard.ts`, `town.ts`, `scene.tsx`, `hud.tsx`. Test `U/walk.test.ts`, `U/player.test.ts`, `U/controls.test.ts`.

**Interfaces:**

```ts
type Place = {
    spawn: { x: number; z: number; face: number; yaw: number };
    edge: { x0: number; x1: number; z0: number; z1: number };
    boxes: readonly (readonly [x0: number, x1: number, z0: number, z1: number, height: number])[];
    circles: readonly (readonly [x: number, z: number, radius: number])[];
    groundAt(x: number, z: number): number; // 0.13 trên vỉa hè, 0 dưới đường
};
collide(place: Place, x: number, z: number): [x: number, z: number];
clearDistance(place: Place, from: Vector3, direction: Vector3, want: number): number;

type Input = { x: number; z: number; run: boolean; jump: boolean };
createPlayer(place: Place): PlayerState; // x, z, y, air, speed, face, stride
stepPlayer(player: PlayerState, input: Input, yaw: number, dt: number, place: Place): { stepped: boolean; landed: boolean };

createControls(): {
    look: { yaw: number; pitch: number; zoom: number };
    read(): Input;
    connect(canvas: HTMLCanvasElement): () => void;
    lock(): void;
};
```

  `yard.ts` thêm `yardPlace: Place`. `buildBody(): { torso; head; leg; arm }` chỉ có nhân vật của bạn.

- [ ] **Step 1:** Viết `U/walk.test.ts` trên `yardPlace`, dùng `createRandom(1)` thay cho `Math.random`:

```ts
it('never lets a 150,000-step random walk into anything solid or past the edge');
it('starts clear of everything');                          // collide(spawn) trả đúng spawn
it('slides along a wall instead of sticking');             // đi chéo vào tường: một trục đứng, trục kia vẫn tiến
it('keeps the camera out of the tall wall but not the low one');
```

- [ ] **Step 2:** Viết `U/player.test.ts` (mỗi bước 1/60 giây):

```ts
it('walks at 1.9 and runs at 3.6');                        // sau 2 giây, sai số 0.05
it('stops when the keys are released');                    // speed < 0.01 sau 1 giây
it('moves at most one short step after a long pause');     // dt = 600: đi không quá 0.18
it('jumps about half a metre, once');                      // đỉnh từ 0.4 đến 0.5, giữ Space trên không không nhảy tiếp
it('steps in time with the distance walked');              // 3 giây: 9 đến 12 tiếng bước. Đẩy vào tường: 0
```

- [ ] **Step 3:** Viết `U/controls.test.ts`:

```ts
it('walks while a Vietnamese input method is on');         // key 'Process', code 'KeyW': z = -1
it('stops when the window loses focus');                   // giữ KeyW, blur: x = z = 0
it('leaves browser shortcuts alone');                      // ctrlKey, altKey, metaKey: không ghi nhận, không preventDefault
it('lets Space press a focused button');                   // target là button: jump = false, không preventDefault
it('turns only while locked or dragging, and caps a jump'); // movementX 5000 tính như 120
it('removes every listener and releases the mouse');       // sau disconnect: phím không tác dụng, exitPointerLock được gọi nếu canvas đang khoá
```

- [ ] **Step 4:** Chạy, thấy lỗi. Viết `walk`, `player`, `controls` theo công thức của spike. Dùng `event.code`. Chạy lại, PASS.
- [ ] **Step 5:** Viết `body.ts` và `player.tsx`: dáng đi, bóng tròn dưới chân, camera theo sau, ẩn nhân vật khi camera gần hơn 0.95. Mỗi khung hình chỉ gọi `stepPlayer` và đặt vị trí. Không có ghế, cửa, lời nhắc E, lò cò, mèo.
- [ ] **Step 6:** `Hud`: nút "Bấm để đi lượn" khi chưa khoá chuột và dòng hướng dẫn phím. Bấm nút bằng chuột thì trả focus để Space là nhảy. Bấm bằng bàn phím thì giữ focus.
- [ ] **Step 7:** Trên trình duyệt: đi vòng sân, leo vỉa hè, lùi camera vào tường, kéo chuột khi chưa khoá.
- [ ] **Step 8:** Commit `feat(town): walk, run, jump and look around (BAND-41)`

### Task 5: Âm thanh và dọn dẹp

**Files:** Create `T/engine/sound.ts`. Modify `town.ts`, `scene.tsx`, `player.tsx`, `hud.tsx`. Test `U/sound.test.ts`.

**Interfaces:** `createSound(): { start(): void; stop(): void; setNight(night: boolean): void; toggleMute(): boolean; footstep(hard: boolean, running: boolean): void }`. `createTown()` thêm `controls`, `sound`.

- [ ] **Step 1:** Viết `U/sound.test.ts` với `AudioContext` và các node giả, `vi.useFakeTimers()`:

```ts
it('stays silent until the first gesture');                // chưa start(): không tạo AudioContext, footstep không lỗi
it('closes everything on stop');                           // context.close được gọi, vi.getTimerCount() === 0, số listener visibilitychange về 0
it('plays one layer after leaving and coming back');       // start, start, stop, start: 2 context tạo ra, đúng 1 đang mở
it('pauses in a hidden tab and resumes');                  // hidden: suspend. visible: resume
it('stays muted after coming back from a hidden tab');
```

- [ ] **Step 2:** Chạy, thấy lỗi. Viết gió, chim ban ngày, dế ban đêm, bước chân đường và vỉa hè theo spike. Chạy lại, PASS.
- [ ] **Step 3:** Nối: âm thanh bắt đầu ở phím hoặc cú bấm đầu tiên, bước chân theo `stepped` và `landed`, nút tiếng và phím M. `createTown().dispose()` gọi `sound.stop()`.
- [ ] **Step 4:** Commit `feat(town): add ambient sound that stops with the page (BAND-41)`

> **Vòng 2 cho owner:** đi thử, khoá chuột thật, nghe bằng tai, bấm "Về trang chủ" xem còn tiếng không.

### Task 6: Đo, kiểm chứng và tài liệu

**Files:** Create `frontend/tests/town-probe.js` (nội dung ở phụ lục). Modify `frontend/README.md`, `docs/superpowers/specs/2026-12-22-band-40-town-stage-1-design.md`.

- [ ] **Step 1: Rời trang.** Bản build chạy bằng server standalone, nhớ chép `.next/static` vào `.next/standalone/.next/static` trước khi bật server. Nạp probe, mở `/`, lưu `townProbe.left()`. Lặp 18 lần: `next.router.push('/alley')`, chờ 1,4 giây, gửi một `keydown`, `next.router.push('/')`, chờ 0,9 giây. Kỳ vọng: `listeners` y như đầu, mọi `audio` là `closed`, mọi `contexts` là `lost`, `locked` là `false`, console không có `Too many active WebGL contexts`.
- [ ] **Step 2: So với spike.** Làm trên bản sao ngoài repo, không commit. Nạp `buildTown()` và `places.street` của spike vào nền mới. Ở bản sao spike, gỡ quán, Maggie, quạt và cánh hoa để hai bên vẽ cùng một thứ. Cả hai chạy bản build, cửa sổ tối đa, buổi trưa, góc nhìn lúc bắt đầu. Đo `townProbe.frames()` xen kẽ, mỗi bên ba lần. Kỳ vọng: `gpuP50` của nền mới không cao hơn spike.
- [ ] **Step 3: Sân thử.** Đo `townProbe.frames()` ở điểm bắt đầu, bốn buổi. Kỳ vọng: từ 50 fps.
- [ ] **Step 4: Hình.** Chụp hai bên ở Step 2 cùng góc, đặt cạnh nhau trong PR.
- [ ] **Step 5: Trình duyệt.** Tiếng Việt và tiếng Anh. Giả lập điện thoại thấy lời báo và không tải gói 3D. Ẩn tab rồi quay lại. Dùng Tab đi hết các nút. Console không lỗi.
- [ ] **Step 6:** README: thêm đoạn ngắn về `/alley`, cấu trúc `features/town` và cách dùng probe. Thiết kế chặng 1 mục 7: sửa dòng "tối đa 2.000" thành trần mới, dẫn link spec này.
- [ ] **Step 7:** Chạy `lint`, `check-types`, `test`, `build`, `test:smoke`, `docker build frontend`. Tổng JS của `/` so với mốc Task 1. Commit `test(town): add the browser probe` và `docs(town): record the engine and its measurements`.
- [ ] **Step 8:** Khi owner bảo: push, mở PR tiếng Anh kèm số đo, giới hạn và phần owner cần tự thử. Chuyển Kaneo sang In Review và viết tóm tắt.

---

## Phụ lục: `frontend/tests/town-probe.js`

Bản đang dùng là file trong repo, có thêm phần đếm listener gỡ bằng `AbortSignal`. Đã chạy thử trên spike và trên bản build Next ngày 2026-12-22. BAND-42 đến 45 dùng lại để đo fps.

<details>
<summary>Nội dung file</summary>

```js
// Load before the page. Counts what /alley leaves behind and times the GPU work of each frame.
(() => {
    const listeners = new Map();
    const ids = new WeakMap();
    const contexts = [];
    const audio = [];
    const pending = [];
    let gpu = [];
    let gl, timer, timing;
    let nextId = 0;

    const track = (method, change) => {
        const original = EventTarget.prototype[method];
        EventTarget.prototype[method] = function (type, fn, options) {
            const target = this ?? window;
            if (fn && (target === window || target === document)) {
                if (!ids.has(fn)) ids.set(fn, ++nextId);
                const capture = typeof options === 'object' ? !!options?.capture : !!options;
                const name = `${target === window ? 'window' : 'document'}:${type}`;
                change(`${name}:${ids.get(fn)}:${capture}`, name);
            }
            return original.call(target, type, fn, options);
        };
    };
    track('addEventListener', (key, name) => listeners.set(key, name));
    track('removeEventListener', (key) => listeners.delete(key));

    const NativeAudio = window.AudioContext;
    window.AudioContext = class extends NativeAudio {
        constructor(...args) {
            super(...args);
            audio.push(this);
        }
    };

    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
        const context = getContext.call(this, kind, ...rest);
        if (kind === 'webgl2' && context && this.isConnected && !contexts.includes(context)) {
            contexts.push(context);
            gl = context;
            timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
            pending.length = 0;
        }
        return context;
    };

    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (run) =>
        raf((time) => {
            if (!timer || timing || gl.isContextLost()) return run(time);
            const query = gl.createQuery();
            gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
            timing = true;
            try {
                run(time);
            } finally {
                timing = false;
                gl.endQuery(timer.TIME_ELAPSED_EXT);
                pending.push(query);
            }
            while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
                gpu.push(gl.getQueryParameter(pending[0], gl.QUERY_RESULT) / 1e6);
                gl.deleteQuery(pending.shift());
            }
        });

    window.townProbe = {
        left: () => ({
            path: location.pathname,
            listeners: [...listeners.values()].sort(),
            audio: audio.map((a) => a.state),
            contexts: contexts.map((c) => (c.isContextLost() ? 'lost' : 'live')),
            locked: !!document.pointerLockElement,
        }),
        async frames(ms = 5000) {
            gpu = [];
            let count = 0;
            const start = performance.now();
            await new Promise((done) => {
                const tick = (now) => (count++, now - start < ms ? raf(tick) : done());
                raf(tick);
            });
            // Callbacks that draw nothing time as almost zero.
            const drawn = gpu.filter((t) => t > 0.2).sort((a, b) => a - b);
            const at = (q) => Number(drawn[Math.floor(drawn.length * q)]?.toFixed(2));
            const canvas = document.querySelector('canvas');
            return { fps: Math.round((count * 1000) / (performance.now() - start)), gpuP50: at(0.5), gpuP95: at(0.95), buffer: [canvas?.width, canvas?.height] };
        },
    };
})();
```

</details>
