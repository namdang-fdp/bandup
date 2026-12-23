# BAND-45: Kế hoạch cho hẻm sống

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Gate:** chờ owner duyệt spec (Q1–Q4) và kế hoạch này. Kế hoạch viết theo cột Đề xuất. Q1 đổi thì sửa Task 2, Q2 đổi thì sửa Task 5, Q3 đổi thì sửa Task 3, Q4 đổi thì sửa Task 8. Dừng cho owner đi thử sau Task 5 và trong Task 8.

**Goal:** Owner đi trọn hẻm và quán, gặp Maggie và con mèo, nghe mỗi buổi và mỗi chỗ một khác, và máy yếu tự vẽ nhẹ đi.

**Architecture:** Luật (nhìn theo, vẫy, ngủ, nghe, hạ mức) là hàm thuần trong `engine/`, nhận số và trả số, test không cần trình duyệt. Component chỉ gọi luật mỗi khung và đặt góc xoay. Vị trí mèo, radio, giếng nằm trong bản đồ, đọc qua `place.uses`.

**Tech Stack:** Như BAND-44: Next 16.5.3, React 19.3.1, `three` 0.188.0, `@react-three/fiber` 9.8.2, Web Audio, Vitest. Không thêm thư viện, không thêm file âm thanh.

**Spec:** [2026-12-24-band-45-town-life-design.md](../specs/2026-12-24-band-45-town-life-design.md)

## Global Constraints

- Nhánh `feature/band-45-town-life`, một PR. Commit tiếng Anh, mỗi commit một việc, kèm dòng Co-Authored-By. Chỉ push lên `origin` khi owner bảo. Không merge.
- Không sửa `engine/ink.ts`, `kit/draw.ts`, luật camera, dài rộng của hẻm. Hình người chơi và trang chủ không đổi.
- Hẻm cộng Maggie và mèo dưới 150.000 tam giác. Riêng bản đồ vẫn dưới 145.200. Quán dưới 40.000.
- Mọi thứ phát tiếng, lắng nghe hoặc giữ bộ nhớ GPU thuộc `createTown()`, và `dispose()` phải nhả hết.
- Không có chữ mới trên màn hình. Không hứa "sắp có".
- Trong `kit/` chỉ dùng `world.random`. Âm thanh được dùng `Math.random`.
- Cổng 34500–34508. Mỗi commit qua `lint`, `check-types`, `test`, và `prettier` cho file đã sửa.

`T` là `frontend/src/features/town`, `U` là `frontend/tests/unit/features/town`.

## Review Focus

1. Đang nhìn con mèo mà bấm 1, 2, 3, 4 thật nhanh: mèo không biến mất, và quay đi thì mèo tới chỗ của buổi **cuối cùng** (Task 3).
2. Chạy qua chạy lại ở mép 6 m: Maggie không vẫy liên tục (Task 2).
3. Bấm phím lần đầu khi đã tắt tiếng, buổi tối: tiếng bắt đầu đúng buổi và vẫn im (Task 4).
4. Để tab ẩn mười phút, hoặc máy khựng một khung: không bị hạ độ phân giải (Task 6).
5. Trình duyệt khoá 30 fps để tiết kiệm pin: hình trở lại nét, không mờ mãi (Task 6).

## Cấu trúc file

| File | Việc |
|---|---|
| `T/engine/body.ts` | Thân người theo kiểu: người chơi, Maggie |
| `T/engine/cat.ts` | Mới. Hình con mèo |
| `T/engine/neighbours.ts` | Mới. Luật của Maggie và mèo |
| `T/components/neighbours.tsx`, `disc.tsx` | Mới. Vẽ Maggie và mèo. Miếng bóng tròn dưới chân, tách từ `player.tsx` |
| `T/engine/noises.ts` | Mới. Từng tiếng, chép công thức từ trang nghe thử |
| `T/engine/hearing.ts` | Mới. To nhỏ, trái phải theo chỗ đứng |
| `T/engine/quality.ts` | Mới. Khi nào đổi mức vẽ |
| `T/engine/{sound,town,view,walk}.ts` | Sửa: lịch phát, `calm`, "có đang nhìn thấy không", hai loại `Use` mới |
| `T/kit/{houses,things,cafe,index}.ts`, `T/maps/alley.ts` | Sửa: chỗ đứng của Maggie, món `nap`, nguồn tiếng |
| `T/components/{scene,player,sky}.tsx`, `T/hooks/use-door.ts` | Sửa: nối vào, giảm chuyển động |
| `U/{neighbours,hearing,quality}.test.ts` | Mới |
| `U/{alley,cafe,sound}.test.ts`, `U/scene.test.tsx`, `U/map-checks.ts` | Sửa |
| `frontend/tests/town-probe.js`, `frontend/README.md` | Sửa: giả máy yếu, tài liệu |

---

### Task 1: Thân của Maggie

**Files:** Modify `T/engine/body.ts`. Test `U/neighbours.test.ts` (mới).

**Interfaces — Produces:**

```ts
export type Look = {
    top: string; collar: string; legs: string; shoes: string; skin: string; hair: string;
    skirt?: string; bag?: boolean; curls?: boolean; glasses?: boolean; book?: boolean;
    /** Ít mặt hơn ở khối tròn nhỏ. */
    plain?: boolean;
};
export const YOU: Look;
export const MAGGIE: Look;                       // plain: true, số ở phụ lục A
export function buildBody(look?: Look): { torso; head; leg; arm; book?: BufferGeometry }; // mặc định YOU
```

- [ ] **Step 1: Test đỏ.** `size` cộng số tam giác của một hình.

```ts
it('leaves the player as they were', () => {
    const { torso, head, leg, arm } = buildBody();
    expect([torso, head, leg, arm].map(size)).toEqual([152, 4754, 192, 700]);
});
it('builds Maggie from the same joints, much lighter', () => {
    const { torso, head, leg, arm, book } = buildBody(MAGGIE);
    expect(size(torso) + size(head) + 2 * size(leg) + 2 * size(arm) + size(book!)).toBeLessThan(3_800);
});
```

- [ ] **Step 2:** Chạy `bunx vitest run tests/unit/features/town/neighbours.test.ts`. Kỳ vọng: test Maggie đỏ, test người chơi xanh sẵn.
- [ ] **Step 3:** Viết theo phụ lục A. Khối tròn khi `plain`: bán kính trên 0,2 giữ 20 x 14, trên 0,1 là 14 x 10, còn lại 8 x 6.
- [ ] **Step 4:** PASS, và `hill.test.tsx` vẫn xanh. Commit `feat(town): build other people from the player's body (BAND-45)`

### Task 2: Maggie nhìn theo và vẫy tay

**Files:** Create `T/engine/neighbours.ts`, `T/components/{neighbours,disc}.tsx`. Modify `T/kit/houses.ts`, `T/engine/town.ts`, `T/components/{scene,player}.tsx`, `U/map-checks.ts`. Test `U/{neighbours,alley,cafe}.test.ts`, `U/scene.test.tsx`.

**Interfaces:**
- Consumes: `buildBody(MAGGIE)`.
- Produces:

```ts
// engine/town.ts
export function createTown(places: Record<PlaceName, Place>, calm = false); // trả thêm readonly calm: boolean

// engine/neighbours.ts
export type Point = { x: number; z: number };
/** `you` là undefined khi người chơi đang trong nhà. */
export function createMaggie(at: Point & { face: number }, calm?: boolean): {
    /** turn: lệch khỏi `at.face`, radian. wave: số giây từ lúc giơ tay, undefined là tay buông. */
    step(dt: number, you?: Point): { turn: number; wave?: number };
};

// components/neighbours.tsx
export function Maggie({ town }: { town: TownState }): JSX.Element;
```

- [ ] **Step 1: Test luật, đỏ trước.** `at = { x: 0, z: 0, face: 0 }`, mỗi `step` 0,1 giây.

| Test | Khẳng định |
|---|---|
| `waves once when you come near` | Ở 7 m `wave` undefined. Tới 5,9 m thì có. Sau 2 giây hết, dù vẫn đứng đó |
| `does not wave again at the edge` | Đi qua lại giữa 5,9 và 7,9 m mười lần: đúng một lần vẫy |
| `waves again after you were far, or indoors` | Ra 8,1 m rồi vào 5 m: vẫy. `you` undefined rồi hiện ở 5 m: vẫy |
| `turns to you the short way round` | `face` 0,9π, bạn ở hướng -0,9π: sau 2 giây `turn` ≈ +0,2π. Đi xa thì về 0 |
| `stands still with a hand up when motion is reduced` | `calm`: trong 6 m `turn` là 0 và `wave` luôn là 0, ngoài 8 m `wave` undefined |

- [ ] **Step 2:** `createMaggie`: `turn` tiến về góc cần nhìn với hệ số `1 - exp(-6 * dt)`, `dt` tối đa 0,05. Một lần vẫy dài 1,9 giây.
- [ ] **Step 3: Chỗ đứng.** `shops.books`: chỗ `maggie` dời sang `z: 1.45`, thêm `circles: [[-w * 0.27, 1.45, 0.2]]`, và `shops` trả thêm `circles`. Trong `countReached`, chỗ `maggie` được cách 0,6 thay vì 0,3, vì Maggie đang đứng ngay đó. Mọi test của `alley.test.ts` phải xanh, nhất là camera dọc hẻm và khe hẹp.
- [ ] **Step 4: Vẽ.** Lấy vị trí từ `alley.uses`, tỉ lệ 1,13. Thân xoay `turn * 0.55`, đầu xoay thêm `turn * 0.45`. Tay phía +x khi vẫy: `rotation.z = 2.5 + sin(wave * 11) * 0.35`, lúc thường 0,2, chuyển êm giữa hai tư thế. Tay phía -x ôm sách, xoay `[-0.95, 0, 0.12]`. Không đổ bóng, dùng `Disc` như người chơi, vì bóng của hẻm chỉ vẽ lại khi cần.
- [ ] **Step 5: Test ghép.** `scene.test.tsx`, `turns Maggie to you and rests while you are indoors`: đi ngang qua thì nhóm Maggie xoay, vào quán thì về 0. `cafe.test.ts`, `keeps the neighbours out of the dark around the room`: chỗ của Maggie nằm ngoài khung `room` nới thêm `OUT + 0.2`. Đứng trong khung đó thì Maggie sẽ lơ lửng giữa mảng mực khi camera lùi qua tường trước. Task 3 thêm bốn chỗ ngủ vào test này.
- [ ] **Step 6:** PASS. Xem ở `PORT=34505 bun run dev`: đi từ đầu hẻm vào thấy mặt và tay vẫy, từ quán bước ra được vẫy ngay. Commit `feat(town): Maggie looks at you and waves (BAND-45)`

### Task 3: Con mèo

**Files:** Create `T/engine/cat.ts`. Modify `T/engine/{walk,view,neighbours}.ts`, `T/kit/{things,index}.ts`, `T/maps/alley.ts`, `T/components/{neighbours,scene}.tsx`, `U/map-checks.ts`. Test `U/{alley,neighbours}.test.ts`.

**Interfaces — Produces:**

```ts
// engine/walk.ts, thêm vào Use:   | { kind: 'nap'; mood: Mood; height: number }   height tính từ mặt đất 0
// kit: nap({ mood, height }): Part    không vẽ gì, như `post`
export type Nap = Extract<Use, { kind: 'nap' }>;

// engine/view.ts: có thể đang nhìn thấy không. Nghi ngờ thì trả true, vì trả nhầm false là mèo biến mất trước mắt.
export function inSight(camera: Camera, place: Place, at: Vector3): boolean;

// engine/cat.ts
export function buildCat(): Record<'body' | 'head' | 'shut' | 'open' | 'tail', BufferGeometry>; // phụ lục B

// engine/neighbours.ts
export function createCat(naps: readonly Nap[], calm?: boolean): {
    readonly at: Nap;
    /** near: đang được ghé thăm. up: 0 ngủ, 1 ngẩng hẳn. meow: đúng khung cần kêu. */
    step(dt: number, mood: Mood, seen: (nap: Nap) => boolean, you?: Point): { near: boolean; up: number; meow: boolean };
};
```

- [ ] **Step 1: Test bản đồ, đỏ trước.** `countReached` bỏ qua loại `nap`. Trong `alley.test.ts`:

| Test | Khẳng định |
|---|---|
| `gives the cat one nap for each mood, on top of something` | Đủ bốn buổi. Chiếu tia thẳng xuống từ `height + 0.6`: mặt đầu tiên cách `height` dưới 0,08 |
| `lets you walk up to the cat, and leaves the seats free` | Chỗ đứng gần nhất dưới 1 m. Ghế gần nhất trên 0,6 m |
| `sees the cat you walk up to` | Người chơi ở chỗ đứng gần nhất, camera thật (`createView().follow`) quay về mèo: `inSight` với điểm cách `height` 0,2 phía trên là true, ở cả bốn chỗ |
| `sees the tarp from the café window` | Người ở `[-9, -20]`, `yaw` 0,98π, trong quán: `inSight` với chỗ buổi chiều tà là true |
| `sees the cat round a corner` | Người ở `[0.1, 0]`, `yaw` π/6, `pitch` 0,1: thấy chỗ buổi sáng. Luật mượn của camera trả false ở đúng góc này |
| `greets you with the morning cat, and hides the rest` | Camera lúc mở trang: `inSight` true với chỗ buổi sáng, false với ba chỗ kia |

- [ ] **Step 2:** Bốn món trong `maps/alley.ts`. Số đã đo trên bản nháp:

| Buổi | `at` | `turn` | `height` | Nằm trên |
|---|---|---|---|---|
| morning | `[1.42, -1.44]` | 0 | 0.99 | Yên xe máy |
| noon | `[1.95, -16.12]` | 0 | 0.55 | Thùng sách |
| dusk | `[-4.75, -9]` | 1 | 1.12 | Tấm bạt |
| night | `[3.6, -46.95]` | -0.53 | 0.2 | Giỏ mèo |

- [ ] **Step 3:** `inSight`: gọi `camera.updateMatrixWorld()` trước, vì camera vừa dời trong chính khung này. Khung hình phải chạm quả cầu bán kính 0,5 quanh điểm đó (`Frustum.intersectsSphere`). Xa quá 15 m là false. Trong quán chỉ xét tới đó, vì nhìn qua cửa sổ thấy được tấm bạt. Ngoài hẻm xét thêm tường, theo luật đã so với hình vẽ thật:
  - Chỉ tính khối đứng từ mặt đất, bỏ khối có `bottom`: nhìn được dưới mái hiên và ban công.
  - Thu mỗi khối vào `LENS` ở bốn phía (export từ `walk.ts`), để bù phần `clearDistance` nới ra.
  - Thử ba điểm: giữa mèo, và lệch 0,5 m sang hai bên. Một điểm có `clearDistance` thiếu không quá 0,5 m là đang thấy.
- [ ] **Step 4: Test luật, đỏ trước.**

| Test | Khẳng định |
|---|---|
| `starts where the mood says` | Khung đầu tiên: `at.mood` đúng buổi, dù `seen` là true |
| `never leaves or arrives before your eyes` | `seen` true với chỗ cũ, hoặc với chỗ mới: `at` không đổi |
| `ends where the last mood says` | noon, dusk, night liên tiếp khi `seen` true, rồi `seen` false: tới thẳng night |
| `wakes up for you, and meows at most every eight seconds` | Vào 1,7 m: `near`, `up` lên gần 1, một `meow`. Ra vào trong 8 giây: không kêu thêm |
| `sleeps on when motion is reduced` | `calm`: `near` và `meow` như cũ, `up` luôn là 0 |

- [ ] **Step 5:** Vẽ. Mèo dựng quay về +x nên nhóm xoay `face - π/2`. Thở: `scale.y = 1 + sin(t * 1.6) * 0.025`, tắt khi `calm`. Đầu nhô thêm `up * 0.13`, quay về phía bạn tối đa 1,1 radian. Mắt mở khi `up > 0.5`. `up` tiến về 0 hoặc 1 với hệ số `1 - exp(-5 * dt)`.
- [ ] **Step 6: Trần tam giác.** Test `stays light enough with everyone in it`: `trianglesOf(alleyMap)` cộng Maggie cộng mèo dưới 150.000. Bản nháp là 149.750. Test 145.200 của riêng bản đồ giữ nguyên.
- [ ] **Step 7:** PASS. Vào quán ở cả bốn buổi, nhìn ra cửa sổ rồi kéo camera lùi qua tường trước: không có ai lơ lửng. Xem mèo thật gần: bản nháp có sọc lưng trông lạ, sửa tới khi ra sọc mèo, không quá 1.100 tam giác. Commit `feat(town): a cat that sleeps somewhere else each time of day (BAND-45)`

### Task 4: Tiếng của mỗi buổi

**Files:** Create `T/engine/noises.ts`. Modify `T/engine/sound.ts`, `T/components/scene.tsx`. Test `U/sound.test.ts`.

**Interfaces — Produces:**

```ts
// engine/noises.ts: công thức chép từ docs/superpowers/specs/2026-12-24-band-45-nghe-thu.html, `to` là nơi phát
export function createNoises(context: AudioContext, noise: AudioBuffer): {
    tone(...): void;                                                   // dời từ sound.ts, thêm `to`
    bird(to: AudioNode): void; cricket; rooster; bell; gecko;          // cùng kiểu
    breeze(to: AudioNode): void; cicada(to: AudioNode): void;          // chạy mãi tới khi context đóng
};
// engine/sound.ts: bỏ setNight
setMood(mood: Mood): void;
```

- [ ] **Step 1: Test đỏ.** Node giả nhớ thêm nó nối tới đâu, và `level(node)` nhân `gain` trên đường ra loa. `Param` giả thêm `setTargetAtTime` (đặt `value`), `cancelScheduledValues`.

| Test | Khẳng định |
|---|---|
| `has a rare sound for each mood, and only there` | Chạy 60 giây: morning có nốt 480 Hz (gà), dusk có 2100 (chuông), night có 950 (tắc kè), và không lẫn sang buổi khác |
| `has cicadas at noon only` | `level` của bộ lọc 5200 Hz lớn hơn 0 chỉ khi noon |
| `starts with the mood and the mute set before the first gesture` | `setMood('night')`, `toggleMute()`, rồi `start()`: có dế, đầu ra vẫn 0 |
| `plays one layer after leaving and coming back` (sửa) | Số vòng lặp và số hẹn giờ lần hai **bằng lần đầu**, thay cho hai số 1. Sau `stop()` còn 0 hẹn giờ |

- [ ] **Step 2:** Lịch phát là một bảng. Mỗi dòng một hẹn giờ riêng, chạy suốt, đến giờ mà sai buổi hoặc context đang ngủ thì bỏ qua.

| Tiếng | Buổi | Cách nhau, giây |
|---|---|---|
| `bird` | morning / noon / dusk | 1,2–3,5 / 6–12 / 4–9 |
| `cricket` | night | 0,9–1,8 |
| `rooster` | morning | 25–45 |
| `bell` | dusk | 25–45 |
| `gecko` | night | 30–60 |

- [ ] **Step 3:** Tiếng ngoài trời đi qua một nhánh chung `outdoors`: bộ lọc thấp rồi `GainNode`, rồi ra `out`. Bước chân và lò cò vẫn đi thẳng ra `out`.
- [ ] **Step 4:** PASS. Commit `feat(town): every time of day has its own sounds (BAND-45)`

### Task 5: Tiếng của mỗi chỗ

**Files:** Create `T/engine/hearing.ts`. Modify `T/engine/{walk,noises,sound}.ts`, `T/kit/{houses,things,cafe}.ts`, `T/components/{player,neighbours}.tsx`, `U/map-checks.ts`. Test `U/{hearing,sound,alley,cafe}.test.ts`, `U/scene.test.tsx`.

**Interfaces:**
- Consumes: `createCat().step`, `createNoises`.
- Produces:

```ts
// engine/walk.ts, thêm vào Use:   | { kind: 'sound'; name: 'radio' | 'well' }

// engine/hearing.ts
export type Source = 'radio' | 'well' | 'cat';
export type Heard = { volume: number; pan: number };
export const SILENT: Heard;
export const REACH: Record<Source, number>;           // radio 12, well 8, cat 4 (mét)
export function hear(at: Point, reach: number, you: Point, yaw: number): Heard;

// engine/noises.ts thêm: drop, clink, steam, meow, purr (to), fridge(to) chạy mãi,
//   radio(to): () => number     đánh một nốt, trả số giây tới nốt sau
// engine/sound.ts thêm:
hear(source: Source, heard: Heard): void;             // gọi mỗi khung, chỉ ghi khi lệch hơn 0.005
setIndoors(value: boolean): void;
meow(): void;
```

- [ ] **Step 1: Test `hear`, đỏ trước.** `volume = max(0, 1 - d / reach)²`. `pan = (dx·cos yaw − dz·sin yaw) / max(d, 1.5) · 0.8`.

| Test | Khẳng định |
|---|---|
| `fades to nothing at its reach` | Ở ngay chỗ: 1. Nửa đường: 0,25. Từ `reach` trở đi: 0 |
| `is on the side you would turn to` | `yaw` 0, nguồn ở +x 5 m: pan 0,8. Quay `π`: -0,8. Trước mặt: 0 |
| `does not jump sides as you walk through it` | Cách 0,1 m: `abs(pan)` dưới 0,1 |

- [ ] **Step 2: Nguồn tiếng do món tự khai.** Cửa sổ `radio` của nhà (`x: w * 0.18 - 0.08, z: 0.12`), `well` (`0, 0`), `bookcase` (`x: -w / 4, z: 0.18`, tên `radio`). `countReached` bỏ qua loại `sound`. Test `hears the radio from the bend, and not from the well`: ở `[-12, -26.1]` lớn hơn 0,1, ở `[-12, -46]` bằng 0.
- [ ] **Step 3: Test `createSound`, đỏ trước.**

| Test | Khẳng định |
|---|---|
| `muffles the alley indoors, and leaves the café inside` | `setIndoors(true)`: bộ lọc `outdoors` về 500 Hz, mức 0,6, có tiếng ly và tủ lạnh. `false`: 20000 Hz, mức 1, `level` của tủ lạnh là 0 |
| `plays the radio only while somebody hears it` | `SILENT` 30 giây: không nốt nào. `volume` 0,5: có nốt |
| `purrs only beside the cat, and meows from its side` | `hear('cat', { volume: 0.5, pan: -0.8 })` rồi `meow()`: tiếng đi qua `StereoPannerNode` lệch -0,8 |
| `does no work while you stand still` | 600 lần `hear` cùng một số: không tạo node, không ghi `gain` |

- [ ] **Step 4:** Mỗi nguồn một nhánh `GainNode` rồi `StereoPannerNode` rồi `out`. Mức gốc: radio 0,55, giếng 1, mèo 1. Radio qua bộ lọc 420–2600 Hz như trang nghe thử, chỉ chép kiểu owner chọn ở Q2. Thêm vào lịch phát: `drop` 1,5–4 giây khi nghe thấy giếng, `clink` 2,5–7 và `steam` 14–22 khi trong quán, `purr` mỗi 4,6 giây khi nghe thấy mèo. Radio tự hẹn theo số giây mà nốt vừa đánh trả về, không ai nghe thì hỏi lại sau 1 giây.
- [ ] **Step 5: Nối vào.** `Player`, sau khi dời người: `setIndoors(!!place.room)`, và với `radio`, `well` thì tìm trong `place.uses`, không có thì `SILENT`. `Cat`: `near` thì gửi `hear` thật, không thì `SILENT`. Test trong `scene.test.tsx`, `changes what you hear with the place`: qua cửa thì radio chuyển sang chiếc trên kệ sách, ra lại thì về như cũ.
- [ ] **Step 6:** PASS. Commit `feat(town): hear the radio, the well, the cat and the café (BAND-45)`

> **Vòng 1 cho owner:** đi một vòng, nghe ở cả bốn buổi và trong quán. Từng tiếng: giữ, sửa hay bỏ. Maggie và mèo nhìn có thích không. Dừng ở đây tới khi owner trả lời. Áp góp ý trước khi sang Task 6.

### Task 6: Máy yếu tự vẽ nhẹ đi

**Files:** Create `T/engine/quality.ts`. Modify `T/engine/town.ts`, `T/components/scene.tsx`, `frontend/tests/town-probe.js`. Test `U/quality.test.ts` (mới), `U/scene.test.tsx`.

**Interfaces — Produces:**

```ts
export const SHARES = [1, 0.8, 0.6] as const;
export function createQuality(): { /** Gọi mỗi khung, trả phần độ phân giải nên dùng. */ next(dt: number): number };
// createTown trả thêm quality
```

- [ ] **Step 1: Test đỏ.** `run(dt)` giả một máy: `dt` là hàm của mức đang vẽ.

| Test | Máy giả | Khẳng định |
|---|---|---|
| `leaves a smooth computer alone` | 1/60, rồi 1/144, 60 giây | Luôn là 1 |
| `steps down until it is smooth` | trên 0,7 là 1/40, dưới là 1/60 | Sau 8 giây là 0,6 |
| `tries again, and waits twice as long after each failure` | mức 1 là 1/40, dưới là 1/60 | Lên lại 1 ở khoảng giây 25, 68, 150 |
| `comes back to full once the load is gone` | 1/40 trong 10 giây đầu, rồi 1/60 | Giây 50 là 1 |
| `gives up when fewer pixels do not help` | luôn 1/30 | Giây 10 đến 70 là 1 |
| `ignores a hitch, the opening and a hidden tab` | khung 0,8 giây; 1/20 trong 2,9 giây đầu; một khung 600 giây rồi 1/30 trong 2,9 giây | Luôn là 1 |

- [ ] **Step 2:** Luật, đã chạy qua đúng các máy giả trên:

```ts
// Hằng số: WINDOW 2 s, SLOW 1/50, SMOOTH 1/55, SETTLE 3 s. Đầu: patience 20 s, rest 60 s, skip SETTLE.
// next(dt):
//   dt > 1                → vừa quay lại tab: skip = SETTLE, xoá cửa sổ, giữ mức
//   skip > 0              → skip -= dt, giữ mức
//   cộng min(dt, 0.1); chưa đủ WINDOW thì giữ mức; đủ thì mean = tổng / số khung
//   mean > SLOW, chưa ở mức cuối → xuống một mức; nếu trước đó vừa thử lên thì patience *= 2
//   mean > SLOW, ở mức cuối, và mean > 0.9 * mean đo lúc còn vẽ đủ → về mức đầu, skip = rest, rest *= 2
//   mean < SMOOTH, chưa ở mức đầu → cộng dồn WINDOW; đủ patience thì lên một mức
//   còn lại               → xoá phần cộng dồn
```

- [ ] **Step 3:** `Scene` giữ `share` trong state. Vẽ đủ thì `dpr={[1.25, 1.5]}` như cũ. Hạ mức thì `dpr` là `clamp(devicePixelRatio, 1.25, 1.5) * share`. Không nhân cả khoảng: màn hình 125%, loại hay gặp ở laptop rẻ, sẽ đi từ 1,25 xuống 1,2, gần như không giảm. `Ink` gọi `town.quality.next(dt)` mỗi khung và chỉ báo khi số đổi. **Không** gọi `setDpr` của thư viện: Canvas đặt lại theo prop mỗi khi trang vẽ lại, tức là mỗi lần lời nhắc E hiện. Test `scene.test.tsx`, `draws fewer pixels on a slow computer, and keeps it when a prompt appears`: khung 1/40 trong 6 giây thì `Canvas` nhận 1 (jsdom có `devicePixelRatio` 1), đi tới ghế vẫn là 1.
- [ ] **Step 4:** `townProbe.slow(n)`: gọi lại mỗi lệnh vẽ `n` lần trên context WebGL, để giả card yếu mà không đụng code sản phẩm. `slow(1)` là tắt.
- [ ] **Step 5:** PASS. Trên trình duyệt, bản build: `slow(3)` ở ngã ba thì canvas nhỏ dần rồi tới 60 fps, `slow(1)` thì nét lại. Commit `feat(town): draw fewer pixels on slow computers (BAND-45)`

### Task 7: Giảm chuyển động

**Files:** Modify `T/components/{scene,sky,player}.tsx`, `T/hooks/use-door.ts`. Test `U/scene.test.tsx`.

**Interfaces — Consumes:** `town.calm`. Từ đây nó là chỗ duy nhất biết máy có đặt giảm chuyển động không.

- [ ] **Step 1: Test đỏ** trong `scene.test.tsx`: `holds everything still when motion is reduced`. Dựng `Player`, `Maggie`, `Cat`, `Sky` với `calm`, người chơi đứng yên cạnh Maggie. Cho chạy 1 giây, ghi `matrixWorld` của mọi vật, chạy thêm 1 giây: giống hệt. Cùng cảnh đó không `calm` thì phải khác, để biết test có tác dụng.
- [ ] **Step 2: Test đỏ:** `changes the sky at once when motion is reduced`: đổi buổi, sau **một** khung màu trời và hướng nắng đã là của buổi mới.
- [ ] **Step 3:** `Scene` đọc `matchMedia('(prefers-reduced-motion: reduce)')` một lần khi tạo `town`. Bỏ chỗ đọc riêng trong `sky.tsx` và `use-door.ts`. Tắt khi `calm`: mây, nhịp thở và lắc đầu của người chơi, 3 giây chuyển trời. Bước chân, camera, âm thanh giữ nguyên.
- [ ] **Step 4:** PASS. Commit `feat(town): keep still when the system asks for less motion (BAND-45)`

### Task 8: Đo, vòng 2, tài liệu, PR

**Files:** Modify `frontend/README.md`, spec (thêm mục "Kết quả").

- [ ] **Step 1: Đo fps.** Bản build chạy bằng server standalone, kèm `tests/town-probe.js`, cửa sổ 1918x1012, trưa và chiều tà, ba lượt, xen kẽ với bản build của `origin/main`. Bốn điểm: đầu hẻm, ngã ba, sân giếng, trong quán. Từ 50 fps trở lên. Không đo khi agent khác đang build.
- [ ] **Step 2: Giả máy yếu.** `slow(3)` ở bốn điểm, và CPU chậm 6 lần bằng DevTools. Ghi mức vẽ và fps. CPU chậm thì hình phải trở lại nét.
- [ ] **Step 3: Rò rỉ.** Ra vào trang 18 lần, và qua cửa 10 lần rồi rời trang: `listeners` như đầu, `audio` đều `closed`, `contexts` đều `lost`.
- [ ] **Step 4: Firefox.** Tải bản chạy tạm vào scratchpad: mở trang, đi, nghe có lỗi không, đổi buổi, qua cửa. Xoá sau khi thử. Safari không có máy, ghi rõ.

> **Vòng 2 cho owner,** trên bản build:
>
> - [ ] Đi trọn một vòng: đầu hẻm, ngã ba, sân giếng, vào quán, đeo tai nghe
> - [ ] Nhảy đủ sáu ô lò cò: nốt có hay không
> - [ ] Khoá chuột, qua cửa hai chiều, Esc, khoá lại
> - [ ] Chuyển tab một phút rồi quay lại: tiếng dừng rồi tiếp, không chồng
> - [ ] Rời trang rồi vào lại
> - [ ] Mở trên máy yếu nếu có (Q4): có tự mượt lên không, hình có chấp nhận được không
>
> Sửa tới khi owner chốt.

- [ ] **Step 5:** README: `nap` và `sound` trong bản đồ, trần tam giác gồm cả người và mèo, `town.calm`, cách hạ mức vẽ, `townProbe.slow`. Spec: số đo, đã thử trên máy và trình duyệt nào, giới hạn.
- [ ] **Step 6:** `lint`, `check-types`, `test`, `build`, `test:smoke`, `docker build frontend`. Commit `docs(town): record the lane's life (BAND-45)`
- [ ] **Step 7:** Khi owner bảo: push, mở PR tiếng Anh kèm số đo, ảnh, giới hạn. Chuyển Kaneo sang In Review và viết tóm tắt. Dọn image Docker, server và trình duyệt thử.

---

## Phụ lục A: hình của Maggie trong bản nháp

Đơn vị mét, gốc ở khớp như `buildBody`. `YOU` lấy đúng các màu đang dùng, `bag: true`.

```ts
MAGGIE = { top: C.leafDark, collar: C.cream, legs: C.ink, shoes: C.wood, skin: '#f7d3bb', hair: '#e9e2ee',
           skirt: C.sun, curls: true, glasses: true, book: true, plain: true };
// thân:  skirt → b.cyl(0.21, 0.31, 0.34, look.skirt, 0, 0.14, 0)
// đầu:   glasses → mỗi bên TorusGeometry(0.068, 0.009, 4, 14) C.pink, pos [side * 0.09, 0.19, 0.25], rot [0, side * 0.3, 0]
//                  và cầu kính b.box(0.05, 0.014, 0.014, C.pink, 0, 0.19, 0.262)
//        curls (thay búi tóc) → b.blob(r, look.hair, x, y, z, { facets: 1 }) với [x, y, z, r]:
//          [±0.24, 0.27, 0.02, 0.12] [±0.16, 0.43, 0.06, 0.13] [0, 0.48, 0.04, 0.14]
//          [±0.2, 0.14, -0.14, 0.13] [0, 0.12, -0.2, 0.14] [0, 0.36, -0.2, 0.16]
//          bút cài tóc b.cyl(0.012, 0.012, 0.3, C.pink, 0.2, 0.42, -0.06, { rot: [0, 0, -0.9], sides: 6 })
// sách:  b.box(0.2, 0.05, 0.26, '#d6455d', 0, -0.34, 0.08); b.box(0.18, 0.03, 0.24, C.paper, 0.01, -0.325, 0.085)
```

## Phụ lục B: hình con mèo trong bản nháp

Quay về +x, nằm trên mặt y = 0. Tổng 1.008 tam giác. Đầu gắn ở `[0.3, 0.2, 0.05]`.

```ts
// body: blob(0.24, C.clay, 0, 0.17, 0, { scale: [1.35, 0.8, 0.95], facets: 2 })
//       blob(0.1, C.cream, 0.2, 0.09, 0.12, { scale: [1.5, 0.6, 0.8], facets: 1 })
//       sọc (cần vẽ lại): x = -0.17, -0.06, 0.05 → box(0.04, 0.05, 0.22, C.wood, x, 0.325 - x * x * 1.6, 0)
// head: blob(0.165, C.clay, 0, 0, 0, { scale: [0.95, 0.9, 1.05], facets: 2 })
//       tai: ConeGeometry(0.06, 0.13, 4) C.clay, pos [0.01, 0.155, z * 0.095], rot [z * 0.2, 0, 0], z = ±1
//       mõm: blob(0.055, C.cream, 0.13, -0.045, 0, { scale: [0.8, 0.7, 1.3], facets: 1 }), mũi box(0.02, 0.022, 0.03, C.pink, 0.175, -0.03, 0)
// open: SphereGeometry(0.024, 8, 6) C.ink, pos [0.155, 0.02, z * 0.065], scale [0.5, 1.3, 1]
// shut: box(0.012, 0.014, 0.06, C.ink, 0.163, 0.005, z * 0.065, { rot: [z * 0.25, 0, 0] })
// tail: tube([[-0.28, 0.08, 0], [-0.32, 0.07, 0.2], [-0.1, 0.06, 0.29], [0.1, 0.06, 0.27]], 0.045, C.clay)
// Ngủ: đầu nghiêng 0.35 quanh trục x, thẳng dần theo `up`.
```
