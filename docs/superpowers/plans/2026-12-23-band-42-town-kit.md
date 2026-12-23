# BAND-42 — Kế hoạch dựng bộ lắp ghép và hẻm khối trơn

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Gate:** owner đã duyệt spec (Q1–Q5 theo đề xuất) và kế hoạch này, làm thẳng trong một phiên, review sau task cuối (2026-12-23).

**Goal:** Owner mở `/alley`, đi hết con hẻm khối trơn trong khoảng 30 giây, ngồi thử, và chốt dài rộng.

**Architecture:** Mỗi món trong `kit/` là một hàm trả về hình, khối chắn, nền và chỗ dùng. `maps/alley.ts` là danh sách món. `kit/assemble.ts` biến danh sách thành luật (`Place`, thuần số, có test) và hình gộp theo khu. Engine của BAND-41 giữ nguyên, chỉ sửa luật camera, bóng và trời đi theo người, thêm ngồi và lời nhắc.

**Tech Stack:** Như BAND-41: Next 16.5.3, React 19.3.1, `three` 0.188.0, `@react-three/fiber` 9.8.2, Vitest. Không thêm thư viện.

**Spec:** [2026-12-23-band-42-town-kit-design.md](../specs/2026-12-23-band-42-town-kit-design.md)

## Global Constraints

- Nhánh `feature/band-42-town-kit`, một PR. Commit tiếng Anh, mỗi commit một việc, có dòng Co-Authored-By. Chỉ push lên `origin` khi owner bảo. Không merge.
- `spikes/town` chỉ để đọc. Không import, không sửa.
- Giữ luật của BAND-41: không trạng thái đổi được ở cấp file, không đọc `window` hay `document` lúc nạp module, chỉ `components/scene.tsx` và những gì nó import mới được import `three`, trong `useFrame` lấy `gl` và `camera` từ tham số callback.
- Trong `kit/` chỉ dùng `world.random`, không dùng `Math.random`.
- Số từ spec: đoạn rộng 3.6, 3.4, 3.2, ngách 2. Trệt cao 3, mỗi tầng 1.95. Ban công nhô 0.75. Camera chừa 0.15, `near` 0.1. Khu 12 x 12. Bóng phủ ±26, bước 5. Với tới ghế 1, cửa 0.75.
- Mọi chữ nằm dưới khoá `town` trong `messages/`, hai file cùng khoá. Chữ trên biển nằm trong bản đồ.
- Mỗi commit qua `lint`, `check-types`, `test`. Chạy `prettier` cho file đã sửa.

`T` là `frontend/src/features/town`, `U` là `frontend/tests/unit/features/town`.

## Review Focus

1. Đi sát tường dọc hẻm: camera không giật, nhân vật không biến mất (Task 1 và 2).
2. Chạy hết tốc độ vào góc tường khi máy giật: không xuyên ra ngoài (Task 2).
3. Đứng dậy khỏi ghế đá kê sát nhà: về chỗ cũ, không bị đẩy xuyên tường (Task 4).
4. Giữ phím E: không ngồi rồi đứng liên tục (Task 4).
5. Đi tới sân giếng ban đêm: sao vẫn quanh mình, bóng vẫn có (Task 3).

## Cấu trúc file

| File | Việc |
|---|---|
| `T/kit/index.ts` | Danh mục `kit`, kiểu `Part` và `Placed` |
| `T/kit/houses.ts` | Nhà, kiểu tiệm, ban công |
| `T/kit/street.ts` | Nền, tường, rào thấp, cổng, bậc thang, cột điện, biển tên |
| `T/kit/things.ts` | Bàn, ghế đá, giàn hoa, dây phơi, tấm bạt, xe đạp, giếng, cây |
| `T/kit/assemble.ts` | `toPlace`, `toZones` |
| `T/maps/alley.ts` | Bản đồ. Thay `T/maps/yard.ts` |
| `T/engine/{walk,player,controls,sky,town}.ts` | Sửa: luật camera, chỗ dùng, ngồi, bóng |
| `T/components/{scene,sky,player,hud}.tsx` | Sửa: vẽ theo khu, đi theo người, lời nhắc |
| `U/fixtures.ts` | Mảnh sân cũ, chỉ còn khối chắn, để test luật |

---

### Task 1: Luật của một món

**Files:** Create `T/kit/{index,houses,street,things,assemble}.ts`. Modify `T/engine/walk.ts`, `T/engine/world.ts`, `T/maps/yard.ts`. Test `U/kit.test.ts`, `U/walk.test.ts`.

**Interfaces — Produces:**

```ts
// engine/walk.ts
/** `bottom` above zero hangs overhead: walkers pass under it, the camera does not pass through. */
export type Box = readonly [x0: number, x1: number, z0: number, z1: number, top: number, bottom?: number];
export type Circle = readonly [x: number, z: number, radius: number];
export type Use = { x: number; z: number; face: number } & (
    | { kind: 'seat'; height: number }
    | { kind: 'door'; to: 'cafe' }
    | { kind: 'stand'; name: 'maggie' | 'coBa' }
);
export type Place = {
    spawn: { x: number; z: number; face: number; yaw: number };
    edge: { x0: number; x1: number; z0: number; z1: number };
    boxes: readonly Box[]; circles: readonly Circle[];
    floors: readonly Box[]; // `top` is the height you stand at
    uses: readonly Use[];
    groundAt(x: number, z: number): number;
};
// engine/world.ts
export type World = ReturnType<typeof createWorld>;
// kit/index.ts
export type Part = { draw(world: World): void; boxes?: Box[]; circles?: Circle[]; floors?: Box[]; uses?: Use[] };
export const kit: { floor; house; wall; low; gate; stairs; pole; board; table; bench; trellis; laundry; tarp; bike; well; tree };
export type Placed = { [K in keyof typeof kit]: { piece: K; at: readonly [x: number, z: number]; turn?: number; seed?: number; options: Parameters<(typeof kit)[K]>[0] } }[keyof typeof kit];
// kit/assemble.ts
export function toPlace(list: readonly Placed[], spawn: Place['spawn']): Place;
export function toZones(list: readonly Placed[], family: string): WorldGeometry[];
```

- [ ] **Step 1:** Gộp `origin/main` (đang hơn 2 commit phát hành), `cd frontend && bun install --frozen-lockfile`. `lint`, `check-types`, `test`: xanh trước khi sửa gì.
- [ ] **Step 2:** Thêm vào `U/walk.test.ts`:

```ts
const balcony: Box = [-2, 2, -1, 0, 3.85, 3];
it('lets walkers under a balcony');                    // collide ở (0, -0.5) trả đúng (0, -0.5)
it('keeps the camera out of a balcony');               // người ở (0, 1.05, -2.5), camera lùi về +z: pitch 1.0 ngắn hơn 3, pitch 0.3 đủ 5.4
it('keeps its distance along a wall you brush past');  // tường x>=1, cao 5; người ở x = 1 - BODY, nhìn dọc z: 5.4
```

- [ ] **Step 3:** Chạy, thấy lỗi. Sửa `walk.ts`: `collide` bỏ qua hộp có `bottom > 0`. `clearDistance` chặn khi `top > 2 && y < top && y > (bottom ?? 0) - 0.15` và x, z nằm trong hộp nới 0.15. Bỏ luật chừa 1 m. `yard.ts` thêm `floors: []`, `uses: []` cho qua kiểu, Task 2 xoá file này. Chạy lại, PASS.
- [ ] **Step 4:** Viết `U/kit.test.ts`. Mock `T/engine/sign` trả về `new Texture()`, vì Node không có canvas:

```ts
const drawn = (piece: Placed) => /* bounding box x, z của mọi đỉnh inked trong toZones([piece], 'Sign')[0] */;
it.each([0, 1, 2, 3])('puts blockers where the shape is, turned %i times');
// house {w:4,d:2.6,floors:0}, wall {w:5}, low {w:3}, gate {w:2.6}, tarp {}, bench {} tại [7, -9]:
// bốn cạnh của hộp bao các boxes lệch hình vẽ không quá 0.15 (độ cong của warp). Mái khối trơn không đua ra
it('turns a house around the middle of its front');    // house w 4 d 2.6 tại [10, 0] turn 1: box [7.4, 10, -2, 2]
it('turns seats with their table');                    // bench tại [0,0] turn 1: mọi face lệch turn 0 đúng PI/2
it('keeps every other piece the same when one is added');
// a = [house, tree], b = [bike, ...a], cùng một khu: mảng position của b kết thúc bằng đúng mảng của a, so từng số
it('takes the higher floor where two meet');           // floor h 0 và h 0.13 chồng nhau: groundAt = 0.13. Ngoài nền: 0
it('groups pieces by 12 metre squares');               // [0,0], [11,0], [13,0]: 2 khu
```

- [ ] **Step 5:** Chạy, thấy lỗi. Viết `kit/` và `assemble.ts`.
  - Gốc của nhà là giữa mặt tiền, sát đất, mặt quay về +z. Phép quay của `toPlace` phải trùng `makeRotationY` trong `Batch.at`: `x' = x + a·cos + b·sin`, `z' = z − a·sin + b·cos`, góc `turn·π/2`. Sau khi quay, xếp lại min và max.
  - `toZones` gọi `createWorld(seed ?? 1, family)` cho từng món, vẽ trong `inked.at(...)`, rồi `mergeGeometries` theo khu `floor(at / 12)`, theo thứ tự danh sách. Bỏ qua hình rỗng, vì `mergeGeometries` không nhận.
  - `edge` là hộp bao của `floors` nới thêm 2 mỗi phía. Không nới thì chính `edge` giữ người chơi lại, và test tường hở không thấy gì ở rìa bản đồ.
  - Nền ở độ cao 0 dùng chung mã nét 0 (`newId` bắt đầu từ 1), nếu không chỗ hai nền giáp nhau sẽ có một vạch mực ngang đường.

| Món | Tuỳ chọn | Khối chắn và chỗ dùng |
|---|---|---|
| `floor` | `w, d, h = 0, color?` | `floors`. Nhìn thấy đường lớn ngoài dây thừng bằng `walkable: false`: có hình, không có nền |
| `house` | `w, d = 2.6, floors, wall, shop?, balcony = floors > 0` | Hộp cao `3 + floors·1.95 + 0.6`. Ban công: hộp nhô 0.75, đáy 3, đỉnh 3.85, hẹp hơn nhà 0.24. `shop: 'cafe'` thêm cửa ở `[w·0.28, 0.45]`. `'books'` thêm chỗ đứng Maggie ở `[−w·0.27, 0.7]`. `'banhMi'` thêm chỗ đứng cô Ba ở `[−w·0.36, 0.85]`. Có `shop` thì vẽ biển tên ở độ cao 2.3, nhô 0.1 |
| `wall` | `w, h = 2.6, color?` | Hộp dày 0.3 |
| `low` | `w, look: 'rope' \| 'hedge'` | Hộp dày 0.3, cao 0.8 |
| `gate` | `w` | Hộp dày 0.2, cao 2.2, vẽ song thưa để nhìn xuyên |
| `stairs` | `w, steps` | Chỉ có hình, nằm sau cổng |
| `pole`, `tree`, `well` | `r` | Hình tròn |
| `bike` | | Ba hình tròn 0.25 |
| `table` | `seats` | Mặt bàn 0.42, ghế tròn 0.2 cách tâm 0.75, chia đều, mặt quay vào bàn, cao 0.5 |
| `bench` | | Hộp 1.4 x 0.4 cao 0.45, hai ghế ở x ±0.35, cao 0.45 |
| `trellis` | `w, d` | Bốn cột tròn 0.07, mái đáy 3, đỉnh 3.2 |
| `tarp` | | Hộp 2.1 x 1.2 cao 1.8, biển "mai mở nha" |
| `laundry` | `w` | Chỉ có hình, dây ở độ cao 2.2 |
| `board` | `text, w, y, post?` | Biển tên. Có cột thì thêm hình tròn 0.06 |

- [ ] **Step 6:** Chạy `lint`, `check-types`, `test`. PASS. Commit `feat(town): describe pieces by shape, blockers and uses (BAND-42)`

### Task 2: Con hẻm

**Files:** Create `T/maps/alley.ts`, `U/fixtures.ts`. Delete `T/maps/yard.ts`. Modify `T/components/scene.tsx`, `U/walk.test.ts`, `U/player.test.ts`, `U/view.test.ts`. Test `U/alley.test.ts`.

**Interfaces — Consumes:** `Placed`, `toPlace`, `toZones`. **Produces:** `alleyMap: readonly Placed[]`, `alley: Place`.

- [ ] **Step 1:** Chuyển phần số của `yardPlace` sang `U/fixtures.ts`, ba file test cũ đổi import. `test` vẫn xanh.
- [ ] **Step 2:** Viết `U/alley.test.ts`. Loang trên lưới 0.18, là bước dài nhất có thể (chạy 3.6 trong khung hình 0.05 giây). Một ô được tính khi `collide` trả lại đúng điểm đó.

```ts
it('starts clear of everything');
it('has no way out');                              // hơn 8.000 ô (bản nháp: 10.732), ô nào cũng có một floor dưới chân
it('would notice a missing wall');                 // gỡ lần lượt từng house, wall, gate và rope: lần nào cũng thấy ô không có nền
it('reaches every seat, door and standing spot');  // 13 seat (≤ 0.6), 1 door (≤ 0.3), 2 stand (≤ 0.3) tính từ ô gần nhất
it('takes about 30 seconds to walk to the well');  // stepPlayer qua (0,-26.1), (-12,-26.1), (-12,-46.5): 28 đến 33 giây
it('keeps the camera back all along the lane');    // xem dưới
it('shows the café from the start and hides the well from it');
// đường thẳng qua các box cao hơn 2: (0,5.2) thấy ít nhất 2 m mặt tiền quán; (-5,-16) không thấy giếng; (-12,-47) thấy cổng
it('turns rectangular pieces by quarters only');
it('has no two walls inside each other');          // chồng nhau dưới 0.4 m²
```

  Test camera: `clearDistance` với pitch 0.3, tầm 5.4, mắt ở 1.05 và 1.25 (đang nhảy), nhìn dọc đoạn theo cả hai hướng, mọi vị trí ngang cách nhau 0.2 tới sát tường, cách tường chắn phía sau camera ít nhất 5.5. Kỳ vọng 5.4 ở mọi điểm.
- [ ] **Step 3:** Chạy, thấy lỗi. Viết `alley.ts` theo toạ độ ở phụ lục. Bề rộng đoạn là hằng số ở đầu file. Hàm `row(x, from, turn, houses)` xếp nhà nối nhau theo bề ngang. Chạy lại, PASS.
- [ ] **Step 4:** `scene.tsx`: vẽ mỗi khu như `Yard` hiện nay, `createTown(alley)`, camera `near: 0.1`. Mở `PORT=34205 bun run dev`, vào `/alley`. Kỳ vọng: chữ biển đủ dấu, không có mặt phẳng nhấp nháy, không có vạch mực ở chỗ hai đoạn đường giáp nhau, console không lỗi, đi hết được hẻm.
- [ ] **Step 5:** Commit `feat(town): lay out the alley in plain blocks (BAND-42)`

### Task 3: Trời và bóng đi theo người

**Files:** Modify `T/engine/sky.ts`, `T/engine/town.ts`, `T/components/{sky,player}.tsx`. Test `U/sky.test.tsx`.

**Interfaces — Produces:** `shadowCentre(x: number, z: number): [x: number, z: number]` trong `engine/sky.ts`. `createTown(place)` giữ thêm `player: PlayerState`, `Player` dùng `town.player` thay cho state riêng.

- [ ] **Step 1:** Thêm test, chạy, thấy lỗi:

```ts
it('moves the shadows in steps of five metres');  // (1,1) và (2.4,-2.4) -> [0,0]; (2.6,0) -> [5,0]; (-12,-46) -> [-10,-45]
```

- [ ] **Step 2:** Viết code. Đèn đặt ở tâm bóng cộng hướng nắng dài 30, `far` 70, phủ ±26 (bản đầu ±20, xem spec). `target` không nằm trong cảnh nên phải tự gọi `updateMatrixWorld()`. Đặt `shadowMap.needsUpdate` khi tâm đổi hoặc trời đang chuyển. Đổi buổi vẫn chuyển mượt 3 giây như cũ.
- [ ] **Step 3:** Sao và mây nằm trong một nhóm bám theo x, z của người chơi. Mây (x, y, z, cỡ): `[-16,15,-32,2.4]`, `[15,18,-34,2.8]`, `[-34,14,8,2.2]`, `[24,17,26,2.4]`.
- [ ] **Step 4:** Xem bốn buổi ở đầu hẻm, ngã ba, sân giếng. Nhìn dọc đoạn 1 và đoạn 3 lúc trưa và chiều tà, vừa đi vừa nhìn chỗ bóng hiện ra. Thấy chướng thì thử ±26 và ghi số đo cả hai vào spec. Ghi lại nét bóng so với BAND-41, vì độ mịn giảm từ 6 xuống 10 mm mỗi điểm.
- [ ] **Step 5:** Commit `feat(town): keep sky and shadows around the player (BAND-42)`

### Task 4: Ngồi và lời nhắc

**Files:** Modify `T/engine/{walk,player,controls}.ts`, `T/components/{player,scene,hud}.tsx`, `frontend/messages/{vi,en}.json`. Create `U/hud.test.tsx`. Test `U/{walk,player,controls}.test.ts`.

**Interfaces — Produces:**
- `nearby(place: Place, x: number, z: number): Use | undefined`: cửa trong 0.75 trước, rồi ghế gần nhất trong 1. Không trả `stand`.
- `Input` thêm `use: boolean`. `PlayerState` thêm `seat?: { x: number; z: number }` là chỗ quay về khi đứng dậy.
- `type Offer = 'sit' | 'stand' | 'closed'`. `stepPlayer` trả `{ stepped, landed, offer?: Offer }`.
- `<Player onOffer />` chỉ gọi khi lời nhắc đổi. `<Hud offer />`.

- [ ] **Step 1:** Viết test, chạy, thấy lỗi:

```ts
// walk: ghế ở 0.9 thấy, 1.1 không; hai ghế thì lấy ghế gần hơn; cửa thắng ghế; stand không bao giờ hiện
// player
it('sits facing the way the seat does');           // E gần ghế: x, z, face bằng ghế, offer 'stand'
it('gets up where it was before');                 // ghế đá sát tường: E, rồi E: về đúng x, z cũ. Lặp lại với phím đi thay cho E lần hai
it('does not jump from a seat');
it('does not sit in mid-air');
it('says the café is closed and does nothing on E');
// controls
it('reports E once however long it is held');      // keydown, keydown repeat: read().use true rồi false
it('forgets E when the window loses focus');
// hud: 'sit' có <b>E</b> và chữ; 'closed' không có E; không có offer thì <output> rỗng
```

- [ ] **Step 2:** Viết code. Ngồi: `y` tới `groundAt + height − HIP + 0.05`, chân xoay −1.35, tay −0.75, ẩn bóng tròn dưới chân, như spike. Lời nhắc là `<output>` để trình đọc màn hình đọc được, đặt ở giữa phía dưới, trên nút "Bấm để đi lượn".
- [ ] **Step 3:** Thêm chữ:

| Khoá `town.` | vi | en |
|---|---|---|
| `offers.sit` | `<k>E</k> ngồi xuống` | `<k>E</k> sit down` |
| `offers.stand` | `<k>E</k> đứng dậy` | `<k>E</k> stand up` |
| `offers.closed` | Quán Mây chưa mở cửa | Mây café is not open yet |
| `keys` | thêm `<k>E</k> ngồi` sau `Space` | thêm `<k>E</k> sit` sau `Space` |

- [ ] **Step 4:** Chạy test, PASS. Thử trên trình duyệt: ngồi từng loại ghế, camera xoay được quanh người ngồi. Commit `feat(town): sit down and read prompts from the map (BAND-42)`

> **Vòng cho owner:** đi từ đầu hẻm tới giếng, vào ngách, ngồi ở sân quán. Nói chỗ nào hẹp, rộng, dài, trống. Tôi sửa số trong `alley.ts`, test tự kiểm lại, owner đi lại tới khi chốt. Chỉ làm Task 5 sau khi chốt.

### Task 5: Đo, tài liệu, PR

**Files:** Modify `frontend/tests/town-probe.js`, `frontend/README.md`, spec này (mục "Kết quả" và bản đồ), `docs/superpowers/specs/2026-12-22-band-40-town-stage-1-design.md`.

- [ ] **Step 1:** Probe thêm `go(seconds, ...codes)` (giữ phím, mặc định `KeyW`) và `turn(degrees)` (bắn `mousemove` có `buttons: 1` lên canvas, mỗi lần tối đa 120, độ nhạy 0.0024). Nhờ đó đo được giữa hẻm trên bản build mà không thêm cửa sau vào sản phẩm. BAND-43 tới 45 dùng lại.
- [ ] **Step 2:** Bản build chạy bằng server standalone (chép `.next/static` vào như BAND-41). Đo `frames()` ở đầu hẻm `[0, 0]`, ngã ba `[0, -16]`, sân giếng `[-12, -46]`, nhìn theo hướng đi tới, buổi trưa và chiều tà, ba lần mỗi điểm. Đo thêm lúc đang đi dọc đoạn 1, xem `gpuP95` khi bóng vẽ lại. Kỳ vọng: từ 50 fps.
- [ ] **Step 3:** Ra vào 18 lần như BAND-41 Task 6. Kỳ vọng: `listeners` như đầu, `audio` đều `closed`, `contexts` đều `lost`.
- [ ] **Step 4:** Ghi kết quả và ảnh ba điểm vào spec. Owner có đổi kích thước thì sửa bản đồ và bảng trong spec cho khớp `alley.ts`. Thiết kế chặng 1 mục 4: thêm link tới bản đồ đã chốt. README: thêm dòng `kit/`, cách thêm một món và một dòng trong bản đồ.
- [ ] **Step 5:** `lint`, `check-types`, `test`, `build`, `test:smoke`, `docker build frontend`. Commit `test(town): let the probe walk` và `docs(town): record the alley and its measurements`.
- [ ] **Step 6:** Khi owner bảo: push, mở PR tiếng Anh kèm số đo, ảnh, giới hạn. Chuyển Kaneo sang In Review và viết tóm tắt. Dọn image Docker, server và trình duyệt thử.

---

## Phụ lục: toạ độ

Đã chạy qua luật va chạm thật. `x` sang phải, `z` âm là đi vào sâu. Nhân vật bắt đầu ở `[0, 0]`, nhìn về −z.

| Nền | Tâm | w x d |
|---|---|---|
| Đoạn 1 | `[0, -12.7]` | 3.6 x 30.2 |
| Hiên hiệu sách, cao 0.13 | `[2.3, -16.2]` | 1 x 4 |
| Góc phủ bạt | `[-4.15, -8.8]` | 4.7 x 8.4 |
| Sân quán, cao 0.13 | `[-5.8, -16]` | 8 x 6 |
| Đoạn 2 | `[-7.7, -26.1]` | 11.8 x 3.4 |
| Đoạn 3 | `[-12, -34.9]` | 3.2 x 14.2 |
| Sân giếng | `[-12, -47]` | 10 x 10 |
| Ngách, cuối ngách | `[-3, -48.2]`, `[2.5, -48.2]` | 8 x 2, 3 x 3.8 |

| Dãy nhà | Mặt tiền | turn | Từ z | Bề ngang (số tầng trên trệt) |
|---|---|---|---|---|
| Đoạn 1, trái | x −1.8 | 1 | 2.6 | 3.8 bánh mì (1), 3.4 (2) |
| Đoạn 1, phải | x 1.8 | 3 | 2.6 | 4.2 (2), 3.4 (1), 3.2 (3), 3.4 số 24 (2), 2.6 (1), 4 hiệu sách lùi vào x 2.8 (1), 3.2 (2), 3.4 (3), 3 (1) |
| Đoạn 3, phải | x −10.4 | 3 | −27.8 | 3.6 (2), 3.5 (1), 3.5 (2), 3.6 (1) |
| Sân giếng, trái | x −17 | 1 | −42 | 5 (1), 5 (2) |
| Sân giếng, phải | x −7 | 3 | −42 | 5.2 (2) |

| Món lẻ | Vị trí |
|---|---|
| Quán Mây 8 x 5.4 (1) | `[-5.8, -19]` turn 0 |
| Tiệm hoa 4.4 (2), nhà 2.8 (1), nhà 2.8 (2) | `[0, -27.8]`, `[-3.6, -27.8]`, `[-6.4, -27.8]` turn 0 |
| Nhà sau quán 4.2 (1), không ban công | `[-11.9, -24.4]` turn 2 |
| Nhà hai bên cổng 3.8 (2) và (1) | `[-15.2, -52]`, `[-8.8, -52]` turn 0 |
| Nhà cạnh ngách 2.8 (1), nhà cuối ngách 4.2 (1) | `[-7, -50.6]`, `[4, -48.2]` turn 3 |
| Tường góc phủ bạt | `[-5.35, -4.6]` w 2.3. `[-6.5, -8.8]` turn 1 w 8.4. `[-8.15, -13]` w 3.3 |
| Tường sân quán, tường rêu | `[-9.8, -16]` turn 1 w 6.2. `[-13.75, -33.2]` turn 1 w 17.6 |
| Tường sân giếng | `[-15.3, -42]` w 3.4. `[-7.4, -42]` w 0.8 |
| Tường ngách, cao 2.8 | `[-1.7, -47.05]`, `[-1.7, -49.35]` w 5.6 |
| Tường cuối ngách | `[1, -46.65]`, `[1, -49.75]` turn 1 w 0.9. `[2.5, -46.2]`, `[2.5, -50.2]` w 3.3 |
| Dây thừng, hàng rào sân quán | `[0, 2.4]` w 3.6. `[-5, -13]` w 3 |
| Cổng, bậc thang | `[-12, -52.1]` w 2.6. Bậc bắt đầu ở z −52.5 |
| Bàn 4, 3 và 2 ghế | `[-7.4, -16.9]` turn 0.3. `[-7.2, -14.4]` turn 0.8. `[-3.6, -15]` turn 0.1 |
| Giàn hoa 3.4 x 2.6, tấm bạt | `[-7.4, -16.9]`, `[-4.6, -9]` |
| Cột điện 0.15, xe đạp | `[-1.5, -24]`, `[-6.2, -24.8]` |
| Giếng 0.75, cây 0.3 | `[-14.3, -46.2]`, `[-9, -50]` |
| Ghế đá | `[-9, -51.1]`. `[3.4, -48.2]` turn 3 |
| Biển "Ngõ Bậc Thang" (w 1.3), số "24" (w 0.4), gắn tường | `[1.78, -2]`, `[1.78, -9.9]` turn 3, y 2.2 |
| Ba dây phơi, w 2 | `[-5, -48.2]`, `[-3.6, -48.2]`, `[-2.2, -48.2]` turn 1 |
| Đường lớn, chỉ có hình | `[-0.5, 4]` 17 x 3.2 |
