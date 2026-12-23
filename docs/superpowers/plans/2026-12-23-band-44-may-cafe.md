# BAND-44: Kế hoạch dựng quán cà phê Mây

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Gate:** owner đã duyệt spec (Q1–Q2 theo đề xuất) và kế hoạch này, làm thẳng trong một phiên, review cả nhánh ở cuối (2026-12-23). Dừng cho owner đi thử sau Task 3 và sau Task 5.

**Goal:** Owner đi qua cửa vào quán Mây, đứng sau quầy, ngồi nhìn ra con hẻm thật ngoài cửa sổ, không chỗ nào bị tường che.

**Architecture:** Quán là một bản đồ thứ hai, đặt ngay sau mặt tiền quán trong cùng hệ toạ độ với hẻm. Ở trong quán thì giấu phần hẻm phía sau mặt tiền, phần còn lại hiện qua cửa sổ. Camera được lùi ra ngoài phòng 1,5 m, bức tường ở giữa ẩn đi nhưng vẫn đổ bóng.

**Tech Stack:** Như BAND-43: Next 16.5.3, React 19.3.1, `three` 0.188.0, `@react-three/fiber` 9.8.2, Vitest. Không thêm thư viện.

**Spec:** [2026-12-23-band-44-may-cafe-design.md](../specs/2026-12-23-band-44-may-cafe-design.md)

## Global Constraints

- Nhánh `feature/band-44-may-cafe`, một PR. Commit tiếng Anh, mỗi commit một việc, kèm dòng Co-Authored-By. Chỉ push lên `origin` khi owner bảo. Không merge.
- Không sửa `engine/ink.ts`, `kit/draw.ts`, hằng số dài rộng của hẻm, luật camera ngoài hẻm. Trang chủ không đổi.
- Phòng 14 x 10 (owner đổi ở vòng 1, các số 11 x 8 trong Task 2 và phụ lục là của bản nháp), trần 3,3, sàn cao 0,15. Lối sau quầy rộng ít nhất 1. Sân vẫn 9 ghế.
- Món có `side` ở tường trước, trái, phải nhô vào phòng tối đa 0,3. Tường sau tối đa 0,75. Chậu cây và bàn ghế đứng tự do, không có `side`.
- Hẻm dưới 145.200 tam giác sau task này (trần chung 150.000). Trong quán dưới 40.000.
- Trong `kit/` chỉ dùng `world.random`. Chữ trên biển nằm trong món hoặc bản đồ, chữ giao diện nằm trong `messages/` đủ vi và en.
- `spikes/town/src/cafe.js` chỉ để đọc. Mỗi commit qua `lint`, `check-types`, `test`, và `prettier` cho file đã sửa.

`T` là `frontend/src/features/town`, `U` là `frontend/tests/unit/features/town`.

## Review Focus

1. Bấm E liên tục hoặc giữ E lúc màn hình đang tối: chỉ qua cửa một lần (Task 3).
2. Giữ W khi qua cửa: sang bên kia đi tiếp, không lọt vào tường, chuột vẫn khoá (Task 1 và 3).
3. Lăn chuột ra xa hết cỡ rồi mới vào quán: camera vẫn dừng ở vỏ phòng, ra hẻm thì xa lại như cũ (Task 1).
4. Đổi trời khi đang trong quán rồi ra hẻm: hẻm đúng màu trời mới, cửa sổ nhà không sáng đèn ban ngày (Task 3).
5. Bấm "Về trang chủ" lúc màn hình đang tối: không lỗi, không để sót hẹn giờ (Task 3).

## Cấu trúc file

| File | Việc |
|---|---|
| `T/kit/cafe.ts` | Mới. Món trong quán: tường phòng, sàn, trần, quầy, kệ, bàn ghế, chỗ đứng |
| `T/maps/cafe.ts` | Mới. Danh sách món và mặt bằng |
| `T/components/places.tsx` | Mới. Vẽ hẻm và quán, ẩn hiện theo chỗ đứng. Nhận `Zone` từ `scene.tsx` |
| `T/engine/{walk,view,player,town,materials}.ts` | Sửa: phòng, qua cửa, đèn trong nhà, chất liệu chỉ đổ bóng |
| `T/kit/{assemble,index,things,street}.ts` | Sửa: món thuộc tường nào, giàn hoa, hàng rào, bàn ngoài sân |
| `T/maps/alley.ts` | Sửa: chỗ đứng khi ra khỏi quán, phần hẻm thấy từ quán, sân trước |
| `T/components/{scene,player,sky,hud}.tsx`, `messages/{vi,en}.json` | Sửa: chuyển cảnh, ánh sáng, lời nhắc |
| `U/map-checks.ts` | Mới. Các phép kiểm bản đồ tách từ `alley.test.ts` để quán dùng lại |
| `U/cafe.test.ts` | Mới |

---

### Task 1: Luật của một căn phòng và một cánh cửa

**Files:** Modify `T/engine/{walk,view,player,town}.ts`, `T/components/{player,scene}.tsx`, `frontend/messages/{vi,en}.json`. Test `U/{walk,view,player,hud}.test.ts(x)`.

**Interfaces — Produces:**

```ts
// engine/walk.ts
export type PlaceName = 'alley' | 'cafe';
export type Arrival = { x: number; z: number; face: number; yaw: number };
export type Side = 'front' | 'back' | 'left' | 'right';           // front là +z, right là +x
export type Room = { x0: number; x1: number; z0: number; z1: number; top: number };
// Place: spawn: Arrival; arrive?: Arrival (đứng đâu khi đi qua cửa tới, mặc định spawn); room?: Room
// Use: { kind: 'door'; to: PlaceName }; 'stand' thêm tên 'order' | 'brew' | 'sink' | 'serve'
export function hiddenSides(room: Room, at: { x: number; z: number }): Record<Side, boolean>;
// clearDistance: có `room` thì bỏ qua boxes, chỉ dừng khi ra khỏi phòng quá 1.5 m mỗi phía hoặc tới top - LENS

// engine/player.ts
export type Offer = 'sit' | 'stand' | 'enter' | 'leave';          // bỏ 'closed'
export function arrive(player: PlayerState, place: Place): void;   // đặt x, z, y, face; xoá seat, speed, air, rise, pace, tile
// stepPlayer trả thêm door?: PlaceName, chỉ ở khung hình bấm E cạnh cửa

// engine/town.ts
export function createTown(places: Record<PlaceName, Place>): { /* như cũ */ readonly place: Place; enter(to: PlaceName): void };
// enter: đổi place, gọi arrive, đặt controls.look.yaw. Player đọc town.place thay cho prop place.
```

- [ ] **Step 1:** `cd frontend && bun install --frozen-lockfile`. `lint`, `check-types`, `test` xanh trước khi sửa gì.
- [ ] **Step 2:** Viết test. `room` mẫu là `{ x0: -5, x1: 5, z0: -4, z1: 4, top: 3 }`.

```ts
// walk.test.ts
it('lets the camera step 1.5 m out of a room, whatever stands in it');  // từ [0, 1, 0] nhìn +z, want 20, có box cao 3 giữa đường: 5.5
it('keeps the camera under the ceiling');                               // hướng [0, 1, 0]: 3 - 0.15 - 1
it('hides the wall the camera is behind');
// z 3.7: không gì ẩn; z 3.85: front; z -3.3: back (lùi 0.75 vì đồ sâu); x ±4.85: right / left; góc: hai tường
// view.test.ts
it('jumps to the player in another place');                             // follow ở place A, đổi vị trí và place B, elapsed 1/60: cách mắt đúng clearDistance
it('stays by the room when zoomed far out');                            // zoom 26 trong room: khoảng cách ngang tới tường ≤ 1.5; đổi về nơi trống: 26 sau 9 giây
// player.test.ts, thay test 'closed'
it.each([['cafe', 'enter'], ['alley', 'leave']])('offers the door to %s and goes on E'); // offer đúng; use: door === to; khung sau không use: undefined
it('ignores the door in mid-air');                                      // air 0.3, use: door undefined
it('arrives standing, with nothing left over');                         // đang ngồi, tile 3, speed 3: sau arrive seat, tile undefined; speed 0; y = groundAt
// hud.test.tsx, thay test 'closed'
it('names the key for the café door');                                  // enter: 'E vào quán Mây', leave: 'E ra hẻm', có <b>E</b>
```

- [ ] **Step 3:** Chạy `bunx vitest run tests/unit/features/town/{walk,view,player}.test.ts` và `hud.test.tsx`. Kỳ vọng: các test mới hỏng.
- [ ] **Step 4:** Viết code. `offers`: vi `"<k>E</k> vào quán Mây"`, `"<k>E</k> ra hẻm"`; en `"<k>E</k> enter Mây café"`, `"<k>E</k> back to the alley"`. Ngưỡng ẩn tường: trước, trái, phải 0,2 phía trong mặt tường, sau 0,75. `createView.follow` thấy `place` khác lần trước thì đặt thẳng `at` và `distance`, không trượt dần.
- [ ] **Step 5:** `scene.tsx` tạm truyền `createTown({ alley, cafe: alley })`. Toàn bộ `U/` xanh. Commit `feat(town): let the camera step out of a room and doors lead somewhere (BAND-44)`

### Task 2: Phòng khối trơn

**Files:** Create `T/kit/cafe.ts`, `T/maps/cafe.ts`, `U/map-checks.ts`, `U/cafe.test.ts`. Modify `T/kit/{assemble,index}.ts`, `T/maps/alley.ts`, `U/alley.test.ts`.

**Interfaces — Consumes:** `Room`, `Side`, `Arrival`, `hiddenSides`. **Produces:**

```ts
// kit/index.ts: Placed thêm side?: Side. Món có side ẩn cùng bức tường đó.
// kit/assemble.ts: toZones trả (WorldGeometry & { side?: Side })[]; mỗi side là một khu riêng
// kit/cafe.ts, mỗi hàm trả Part, mặt trước nhìn +z
side({ w, h, holes?: { x: number; w: number; y: number; h: number; kind: 'window' | 'door' }[] }); // mặt trong ở z = 0, dày 0.16 về phía -z; lỗ cửa vẫn chặn người; kind 'door' sinh use { to: 'alley', z: 0.4 }
tiles({ w, d }); ceiling({ w, d, h }); pendant({ h });
counter({ w }); backbar({ w, brew, sink }); fridge();   // brew, sink: x của máy pha và bồn, tính từ giữa món bookcase({ w });
cafeTable({ seats, r = 0.45 }); barStool(); post({ name, face });
// maps/alley.ts
export const CAFE;                                        // đang có, nay export
export const seenFromCafe: (placed: Placed) => boolean;   // at[1] > CAFE.front, hoặc nền cảnh xa (walkable: false)
export const alley: Place;                                // thêm arrive: { x: -3.56, z: -17.6, face: π/2, yaw: -π/2 }
// maps/cafe.ts
export const cafeMap: readonly Placed[]; export const cafe: Place;   // có room, spawn: { x: -3.56, z: -20.7, face: π, yaw: 0.35 }
// U/map-checks.ts: explore, squeezes, solidsOf, outside, trianglesOf(list) — chuyển nguyên từ alley.test.ts, nhận `place`
```

- [ ] **Step 1:** Tách `U/map-checks.ts`. `alley.test.ts` vẫn xanh, không đổi kỳ vọng nào. Commit `test(town): share the map checks (BAND-44)`
- [ ] **Step 2:** Viết `cafe.test.ts`, chạy, thấy lỗi:

```ts
it('has no way out');                          // explore(cafe).escape undefined, spots > 5_000
it('reaches every seat, door and post');       // count { seat: 9, door: 1, stand: 4 }; ghế < 0.6, còn lại < 0.3
it('lets nobody squeeze through a gap narrower than they are');
it('leaves a metre to walk behind the counter');   // ở z của mỗi post: khoảng cách giữa hai box chắn trước và sau ≥ 1
it('keeps the camera away from every seat and post');
// 13 chỗ x 72 hướng x pitch [-0.2, 0.1, 0.3, 0.6, 1], zoom 5.4: follow() ≥ 1.2
it('never lets a wall hide your head');
// Cùng các góc, pitch ≥ 0.1: tia từ camera tới đầu (y + 0.95, dừng trước 0.25) không trúng món có side đang hiện
it('would notice a wall that stays');          // không ẩn gì: có góc bị che
it('hangs only flat things on three walls');   // hình của món side front/left/right không vào phòng quá 0.3, side back không quá 0.75
it('has nothing of the alley inside');         // đỉnh inked của món seenFromCafe không nằm trong room, 0.2 < y < top
it.each(['alley', 'cafe'])('arrives well in %s'); // collide không đẩy, nearby undefined, camera ≥ 2
it('faces the window from a seat');            // có ghế face 0 (hướng +z) cách cửa sổ dưới 3, và x nằm trong bề ngang cửa sổ
it('stays light enough to draw');              // trianglesOf(cafeMap) < 40_000
// kit.test.ts
it('puts what hangs on a wall in the zone of that wall');
```

- [ ] **Step 3:** Viết món và bản đồ theo phụ lục. Hình chỉ là khối một màu, nhưng cửa sổ là lỗ thật và khối chắn là số cuối cùng. Khung cửa sổ, bậu và cửa vẽ luôn vì chúng quyết định cảm giác phòng.
- [ ] **Step 4:** PASS. Commit `feat(town): lay out the inside of the café (BAND-44)`

### Task 3: Đi qua cửa

**Files:** Create `T/components/places.tsx`. Modify `T/components/{scene,sky}.tsx`, `T/engine/{materials,sky}.ts`. Test `U/sky.test.tsx`, `U/materials.test.ts` và `U/scene.test.tsx` (hai file sau là mới).

**Interfaces — Consumes:** `town.enter`, `town.place`, `hiddenSides`, `seenFromCafe`, `toZones`. **Produces:**

```ts
// engine/materials.ts: thêm
//   lamp: như glow nhưng emissiveIntensity cố định 0.85 — đèn trong quán
//   ghost: MeshBasicMaterial({ colorWrite: false, depthWrite: false }) — không thấy, vẫn đổ bóng
// engine/sky.ts: export const INDOORS = { shade: '#ffe9c4', mix: 0.6, power: 0.82 }  // màu và độ sáng của bóng râm trong nhà
// components/places.tsx
export function Alley({ materials, inside }); // hai nhóm: seenFromCafe luôn hiện, phần còn lại visible={!inside}
export function Cafe({ materials, room });    // chỉ hiện khi inside
// components/sky.tsx: Sky nhận thêm inside: boolean
// components/scene.tsx: hook useDoor(town) → { where: PlaceName, leaving: boolean, go(to: PlaceName): void }
```

- [ ] **Step 1:** Viết test, chạy, thấy lỗi:

```ts
// scene.test.tsx kiểm useDoor với đồng hồ giả và town giả
it('goes through a door once, however often you press');   // go 3 lần trong 100 ms: enter gọi 1 lần, sau 250 ms
it('forgets the door when the page closes');               // unmount giữa chừng: enter không gọi, không cảnh báo
it('changes at once with reduced motion');                 // matchMedia trả true: enter gọi ngay
// sky.test.tsx
it('changes light at once indoors, and back');             // đổi inside: ambient tới đích ngay khung đầu, không chờ 3 giây
it('keeps shadows still while you walk indoors');           // inside: target của mặt trời ở giữa phòng dù player đi 6 m
// materials.test.ts
it('leaves the windows of the alley dark at noon while the café is lit'); // follow(MOODS.noon, 1): glow 0, lamp 0.85
```

- [ ] **Step 2:** `useDoor`: 250 ms tối dần, gọi `town.enter(to)`, đổi `where`, sáng lại. Lớp phủ là một `div` màu `C.ink` với `transition-opacity duration-250 motion-reduce:duration-0`, không nhận chuột. Đang chuyển thì ẩn lời nhắc.
- [ ] **Step 3:** `places.tsx`: dựng cả hai bản đồ lúc mở trang (quán mất khoảng 20 ms, hẻm khoảng 210). Mỗi khung hình trong quán gọi `hiddenSides` với vị trí camera. Phải chạy **sau** khi `Player` đặt camera, nên trong `<Canvas>` đặt `Alley` và `Cafe` sau `Player`, trước `Ink`:
  - Khu có `side` đang ẩn: mesh `inked` đổi sang chất liệu `ghost` và lớp 1 (ra khỏi bước vẽ nét), các mesh khác `visible = false`.
  - `front` ẩn thì phần hẻm phía trước cũng ẩn cùng cách đó, vì tường sân và cột giàn hoa đứng giữa camera và phòng.
  - Khu của quán dùng `materials.lamp` thay cho `glow`.
- [ ] **Step 4:** `createTown({ alley, cafe })`. Canvas không được gắn lại khi đổi chỗ, nếu không chuột bị thả.
- [ ] **Step 5:** PASS. Xem trên trình duyệt (`PORT=34405 bun run dev`): giữ W qua cửa hai chiều, chuột khoá thật, đổi bốn buổi trong quán rồi ra. Nắng chiều phải có hình cửa sổ trên sàn, không đổi khi xoay camera. Xoay thật nhanh qua góc phòng: không có khung hình nào bị tường chắn. Commit `feat(town): walk in and out of the café (BAND-44)`

> **Vòng 1 cho owner:** vào quán khối trơn, đứng sau quầy, ngồi bàn cửa sổ. Phòng rộng hay hẹp, camera có dễ chịu không. Dừng ở đây tới khi owner trả lời.

### Task 4: Trang trí trong quán

**Files:** Modify `T/kit/cafe.ts`, `T/maps/cafe.ts`. Test `U/cafe.test.ts`.

- [ ] **Step 1:** Áp góp ý vòng 1.
- [ ] **Step 2:** Vẽ món theo mẫu `spikes/town/src/cafe.js`, dùng `createDraw(world, LOOK)` cho chậu cây:

| Món | Hình |
|---|---|
| `side` | Tường `butter`, nửa dưới `teal` cao 0,95, nẹp `cream`. Vết xước ở tường sau và hai bên |
| `tiles` | Ô 0,44 xen `cream` và `pave`, hình thoi nhỏ `sage`. Vẽ bằng `inked`, cả sàn chung một mã nét, để nắng rọi lên được và không có viền giữa các ô |
| `counter` | Máy tính tiền trước chỗ "nhận món", tủ bánh cao không quá 0,28 (bản nháp cao 0,42, chiếm 15 trên 22 góc bị quầy che), dãy phin, khay và chuông trước chỗ "đưa món" |
| `backbar` | Máy pha trước chỗ "pha", bồn và vòi trước chỗ "bồn", hai kệ ly, bảng bốn dòng: cà phê sữa đá 25k, bạc xỉu 28k, trà đá 5k, small talk 0đ |
| `fridge`, `bookcase` | Kính sáng có chai. Bốn hàng sách, radio cũ, chậu cây trên nóc |
| `cafeTable`, `barStool`, `pendant` | Ghế gỗ có lưng, hai phin và lọ hoa trên bàn. Đèn thả đáy từ 2,5 trở lên |

- [ ] **Step 3:** Thêm món mới `picture({ w, h })` cho tường trái và phải, và chậu cây ở góc phải bằng món `pots` có sẵn.
- [ ] **Step 4:** Toàn bộ `cafe.test.ts` xanh. Thêm một dòng vào `never lets a wall hide your head`: ở pitch 0.3, quầy và đèn thả che không quá 34 trên 936 góc (mức của bản nháp).
- [ ] **Step 5:** Commit `feat(town): furnish the café (BAND-44)`

### Task 5: Sân trước

**Files:** Modify `T/kit/{things,street}.ts`, `T/maps/alley.ts`. Test `U/alley.test.ts`, `U/kit.test.ts`.

- [ ] **Step 1:** Hạ trần trong `stays light enough to draw` của hẻm xuống `145_200`. Hẻm đang 136.184 nên vẫn xanh.
- [ ] **Step 2:** Vẽ và đặt món. Mọi test của hẻm xanh sau mỗi món.

| Món | Việc |
|---|---|
| `trellis` | Bỏ tấm phẳng, thay bằng thanh gỗ và chùm hoa `pink`, `rose` lẫn lá. Không gì thấp hơn 2,95. Mỗi màu một mã nét. `facets: 0` cho chùm từ 0,25 trở xuống. Khoảng 2.300 tam giác. Khối chắn giữ nguyên |
| Hai tường sân | `look: 'old'`. Tường sau quay mặt vào sân (`turn: 2`) |
| `low` hedge | Thêm lá và vài bông hoa trên mép, nhô không quá 0,1 |
| `pots` | Một dãy 3 chậu sát tường sau. Bản nháp đặt 5 chậu cạnh bàn thì tạo khe hẹp, test `squeeze` báo |
| `table` | Hai ly trên bàn |
| `lights` | Một dây dưới giàn, `pool: true`. Vượt trần thì bỏ món này trước, rồi tới ly trên bàn |

- [ ] **Step 3:** Ngồi từng ghế ngoài sân, xoay một vòng: giàn hoa không che nhân vật. Nhìn từ ghế cửa sổ trong quán ở bốn buổi: không còn mảng tường trống.
- [ ] **Step 4:** Commit `feat(town): grow bougainvillea over the café yard (BAND-44)`

> **Vòng 2 cho owner:** sân và trong quán ở bốn buổi. Sửa tới khi owner chốt, rồi mới làm Task 6.

### Task 6: Đo, tài liệu, PR

**Files:** Modify `frontend/README.md`, spec này (thêm mục "Kết quả").

- [ ] **Step 1:** Bản build chạy bằng server standalone, mở kèm `tests/town-probe.js`, cửa sổ 1918x1012, trưa và chiều tà, ba lượt. Đo `frames()` ở: sau quầy nhìn ra, ghế cửa sổ, sân trước (`[-3.6, -13.4]`), ngã ba. Hai chỗ ngoài hẻm đo xen kẽ với bản build của `origin/main`. Kỳ vọng từ 50 fps. Không đo khi agent khác đang build.
- [ ] **Step 2:** Đo khung hình chậm nhất trong lần vào quán đầu tiên. Quá 250 ms thì người chơi thấy khựng sau khi màn hình sáng lại: gọi `gl.compile` cho chất liệu của quán lúc mở trang.
- [ ] **Step 3:** Ra vào trang 18 lần, và qua cửa 10 lần rồi rời trang: `listeners` như đầu, `audio` đều `closed`, `contexts` đều `lost`.
- [ ] **Step 4:** README: thêm `maps/cafe.ts`, luật "đồ sâu chỉ ở tường sau", `side`, hai trần tam giác, và nhắc rằng sửa hẻm phía trước quán là đổi cảnh ngoài cửa sổ. Spec: số đo, ảnh, giới hạn.
- [ ] **Step 5:** `lint`, `check-types`, `test`, `build`, `test:smoke`, `docker build frontend`. Commit `docs(town): record the café (BAND-44)`
- [ ] **Step 6:** Khi owner bảo: push, mở PR tiếng Anh kèm số đo, ảnh, giới hạn. Chuyển Kaneo sang In Review và viết tóm tắt. Dọn image Docker, server và trình duyệt thử.

---

## Phụ lục: mặt bằng của bản nháp 11 x 8

Vòng 1 đổi sang 14 x 10. Số đang dùng nằm trong `T/maps/cafe.ts`.

Lấy từ bản nháp đã qua phép đo camera, phép kiểm lọt ra ngoài, khe hẹp, và đi tới mọi ghế, chỗ đứng. `room.top` là 3,1 vì xà trần dày 0,2. `x0 = -12.8`, `x1 = -1.8`, `z0 = -27.25`, `z1 = -19.25`: mặt trong lùi 0,25 sau `CAFE.front`, nếu không tường sân chọc vào phòng.

| Món | `at` | `turn` | Tuỳ chọn, khối chắn |
|---|---|---|---|
| `side` front | `[-7.3, z1]` | 2 | Cửa sổ tâm x -6.8, rộng 4,8, từ 0,8 cao 1,6. Cửa tâm x -3.56, rộng 1,05, cao 2,2. `turn: 2` nên `holes.x` đổi dấu |
| `side` back, left, right | giữa mỗi tường | 0, 1, 3 | |
| `backbar`, side back | `[-6.6, z0]` | 0 | w 6,6, brew -0,9, sink 1,2. Sâu 0,6 |
| `fridge`, side back | `[-2.7, z0]` | 0 | 0,8 x 0,72 |
| `bookcase`, side back | `[x0 + 1.35, z0]` | 0 | w 2,2. Sâu 0,46 |
| `counter` | `[-6.9, z0 + 2.05]` | 0 | w 7,2. Sâu 0,72, cao 1,1 |
| `post` | `z0 + 1.14`; x: đưa món -9,4, pha -7,5, bồn -5,4, nhận món -4,2 | | Đưa món và nhận món `face: 0`, hai chỗ kia `π` |
| `barStool` x3 | x -8,6 / -7,6 / -6,6, `z0 + 2.8` | 0 | Tròn 0,2, ghế cao 0,68 |
| `cafeTable` 2 | `[-7, z1 - 1.5]` | 0 | Ghế cao 0,48, cách tâm `r + 0.32` |
| `cafeTable` 4 | `[-10.3, z1 - 2.3]` | 0.5 | r 0,55 |
| `pendant` x5 | trên quầy x -9,4 / -7,2 / -5, và trên hai bàn | | |
