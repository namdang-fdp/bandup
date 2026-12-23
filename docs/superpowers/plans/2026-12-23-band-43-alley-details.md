# BAND-43: Kế hoạch trang trí con hẻm

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Gate:** owner đã duyệt spec (Q1–Q3 theo đề xuất) và kế hoạch này, làm thẳng trong một phiên, review cả nhánh ở cuối (2026-12-23). Vẫn dừng cho owner đi thử sau Task 5 và sau Task 6.

**Goal:** Owner đi từ đầu hẻm tới sân giếng ở cả bốn buổi, cứ khoảng 5 giây có một thứ đáng dừng lại, vẫn từ 50 fps.

**Architecture:** Bộ vẽ của con dốc trang chủ (`hill/props.ts`) chuyển vào `kit/draw.ts` để hai nơi dùng chung. Món trong `kit/` gọi bộ vẽ đó và khai khối chắn như BAND-42. Bản đồ vẫn là danh sách món. Engine thêm ba thứ nhỏ: lớp vệt sáng, số mặt của khối tròn, chỗ dùng kiểu "ô lò cò".

**Tech Stack:** Như BAND-42: Next 16.5.3, React 19.3.1, `three` 0.188.0, `@react-three/fiber` 9.8.2, Vitest. Không thêm thư viện.

**Spec:** [2026-12-23-band-43-alley-details-design.md](../specs/2026-12-23-band-43-alley-details-design.md)

## Global Constraints

- Nhánh `feature/band-43-alley-details`, một PR. Commit tiếng Anh, mỗi commit một việc, kèm dòng Co-Authored-By. Chỉ push lên `origin` khi owner bảo. Không merge.
- Không sửa `engine/ink.ts`, không đổi hằng số dài rộng trong `maps/alley.ts`.
- Con dốc trang chủ phải trùng từng điểm trước và sau. Không chụp lại ảnh `public/landing/`.
- Không đụng sân quán Mây: bàn, giàn hoa, hàng rào sân, nền sân (BAND-44).
- Luật nhô ra khỏi mặt nhà: dưới 2 m tối đa 0,95; từ 2 tới 3 m tối đa 0,25; trên 3 m tự do. Trệt cao 3.
- Tổng số tam giác của hẻm dưới 150.000.
- Trong `kit/` chỉ dùng `world.random`. Chữ trên biển nằm trong bản đồ hoặc món, chữ giao diện nằm trong `messages/`.
- Món có khối chữ nhật quay theo góc vuông. Món muốn quay lệch chỉ dùng khối tròn.
- `spikes/town` chỉ để đọc. Mỗi commit qua `lint`, `check-types`, `test`, và `prettier` cho file đã sửa.

`T` là `frontend/src/features/town`, `U` là `frontend/tests/unit/features/town`.

## Review Focus

1. Đi dọc hẻm sát tường dưới biển tiệm: camera không xuyên qua món nào (Task 1, test `keeps clear`). Quay ngang hoặc hạ camera cạnh mái sọc: chưa có test nào giữ, vì mái dưới 2 m nằm ngoài luật camera. Thử bằng tay ở Task 5 Step 3.
2. Đi vào giữa hai chậu cây hay giữa xe máy và tường: bị chặn hẳn hoặc đi qua hẳn, không lách qua khe hẹp (Task 1, test `squeeze`).
3. Đứng yên hoặc chạy qua chạy lại trên ô lò cò: mỗi lần vào ô kêu đúng một nốt (Task 4).
4. Nhảy ngang qua ba ô: chỉ ô đáp xuống kêu (Task 4).
5. Đổi từ tối sang trưa: vệt sáng trên đất tắt hẳn, không để lại vòng mờ (Task 3).

## Cấu trúc file

| File | Việc |
|---|---|
| `T/kit/draw.ts` | Bộ vẽ dùng chung, chuyển từ `T/hill/props.ts` (xoá file cũ) |
| `T/kit/houses.ts` | Nhà và tiệm: mặt tiền, khối chắn của quầy hàng |
| `T/kit/decor.ts` | Món mới: chậu cây, xe máy, bảng đứng, ô lò cò, dây điện, dây đèn, đèn đường, chữ sơn, bảng tin, giỏ mèo |
| `T/kit/{street,things,assemble,index}.ts` | Sửa: tường cũ, tấm bạt, cây, cổng, xe đạp; khu riêng cho tấm nền; đăng ký món mới |
| `T/maps/alley.ts` | Thêm món, kiểu mặt tiền từng nhà |
| `T/engine/{batch,world,materials,walk,player,sound}.ts` | Sửa: `facets`, lớp `pools`, chỗ dùng `tile`, nốt nhạc |
| `T/components/{scene,player}.tsx` | Sửa: vẽ vệt sáng, phát nốt |
| `T/hill/shapes.ts` | Sửa: đổi chỗ import |

---

### Task 1: Test bảo vệ và việc BAND-42 để lại

**Files:** Modify `T/kit/assemble.ts`, `T/kit/things.ts`, `T/maps/alley.ts`. Test `U/alley.test.ts`, `U/kit.test.ts`.

**Interfaces — Produces:** ba test dưới đây chạy trên `alleyMap`, mọi task sau phải giữ xanh.

- [ ] **Step 1:** `cd frontend && bun install --frozen-lockfile`. `lint`, `check-types`, `test` xanh trước khi sửa gì.
- [ ] **Step 2:** Viết test. `alley.test.ts` cần mock `engine/sign` như `kit.test.ts`, vì test mới có dựng hình.

```ts
it('lets nobody squeeze through a gap narrower than they are');
// Cặp khối chắn (box không có bottom, circle) cách nhau 0.25 tới dưới 0.4. Với mỗi cặp: từ mọi ô
// trong `all.rim` cách khe dưới 1 m, đẩy collide 12 bước 0.06 theo 8 hướng.
// Chỗ dừng phải cách một ô trong `all.cells` không quá 2 ô lưới. Kỳ vọng: [].
it('would notice such a gap');
// Thêm wall [-1.1, -23] w 1.4 và wall [1.11, -23] w 2.3 (khe 0.36): danh sách không rỗng.
it('keeps clear of walkers and the camera');
// Mọi đỉnh `inked` của từng món, chỉ xét đỉnh cách một ô đi được dưới 1 m:
//   0.3 < y < 1.4  : cách khối chắn gần nhất (box không bottom, circle) không quá 0.25
//   2.05 < y < 2.95: cách box có top > 2 gần nhất không quá 0.25, chỉ tính box phủ độ cao đó
//                    (bottom - 0.15 < y < top + 0.15). Ban công ở 3 m không che cho mái ở 2,15.
// Kỳ vọng [] dạng `${piece}@${at}: ${khoảng cách}`.
it('would notice a canopy under a balcony');         // hộp 0.6 x 0.05 ở y 2.15 trước nhà có ban công: bị báo
it('stays light enough to draw');   // tổng inked + glow + ticks của toZones(alleyMap) < 150_000 tam giác
it('sounds like stone in the well yard');            // alley.groundAt(-12, -47) > 0
// kit.test.ts
it('gives scenery a zone of its own');  // slab walkable:false và tree cùng một ô 12 m: 2 khu
```

- [ ] **Step 3:** Chạy `bunx vitest run tests/unit/features/town/{alley,kit}.test.ts`. Kỳ vọng hỏng: `sounds like stone`, `zone of its own`, và `keeps clear` ở ba `laundry` (0,97) và `tree` (2,86). Đã chạy thử trên hẻm hiện tại, chỉ có đúng bốn món này.
- [ ] **Step 4:** Sửa.
  - `toZones`: `floor` có `walkable: false` vào khu `far`.
  - Nền sân giếng `h: 0.01`.
  - `laundry`: dây ở 1,95, áo dài 0,45, để đáy áo cao hơn đầu người.
  - `tree`: thân cao 3,4, mọi khối lá nằm trên 3 m. Khối chắn giữ nguyên.
- [ ] **Step 5:** Chạy lại, PASS. Lọc theo cặp trước rồi mới đẩy: 0,07 giây. Đẩy từ mọi ô mất 5 giây, chạm giới hạn của Vitest.
- [ ] **Step 6:** Commit `test(town): guard gaps, clearance and weight (BAND-43)` và `fix(town): give the slab its own zone and the well yard stone steps (BAND-43)`

### Task 2: Bộ vẽ dùng chung

**Files:** Create `T/kit/draw.ts` (bằng `git mv` từ `T/hill/props.ts`). Modify `T/engine/batch.ts`, `T/hill/shapes.ts`. Test `U/kit.test.ts`.

**Interfaces — Produces:**

```ts
// engine/batch.ts: blob(..., shape: Shape & { facets?: number }) — mặc định giữ nguyên: r > 0.5 ? 6 : 3
// kit/draw.ts
export const C;                      // bảng màu mở rộng, nguyên giá trị cũ
export type Look = {
    ground: number;                  // cao tầng trệt: dốc 2.35, hẻm 3
    boards: 'balcony' | 'wall';      // dốc treo trước ban công, hẻm áp tường: hộp z 0.06, chữ z 0.125
    fewFacets?: boolean;             // lá và hoa: hẻm true (r > 0.5 ? 3 : 1, như ảnh nháp), dốc bỏ trống
};
export function createDraw(world: World, look: Look): {
    strokes; plant; stool; table; tree; awning; windowAt; balcony; house; shops; scooter; cat; bulbs; pole;
};
// House thêm `sides?: readonly (-1 | 1)[]`, mặc định [-1, 1] như dốc hiện nay
```

- [ ] **Step 1:** Ghi dấu vân tay của con dốc **trước khi sửa**. Test tạm (không commit): mock `engine/sign`, chạy hết `buildHill('S', true)`, SHA-256 nối `position`, `normal`, `color`, `partId` của `inked`, `glow`, `ticks`, rồi `position` và `partId` của từng biển. Chép kết quả ra.
- [ ] **Step 2:** `git mv`, đổi `createProps(seed, family)` thành `createDraw(world, look)`. `hill/shapes.ts` gọi `createWorld(46, family)` rồi `createDraw(world, { ground: 2.35, boards: 'balcony' })`. Không đổi thứ tự gọi `random` và `newId`.
- [ ] **Step 3:** Chạy test tạm. Kỳ vọng: trùng tuyệt đối. Xoá test tạm.
- [ ] **Step 4:** Thêm test cho `facets`, viết code, PASS:

```ts
it('draws leaves with fewer facets when told to');  // blob 0.2 facets 1: 80 tam giác; không truyền: 320
```

- [ ] **Step 5:** `lint`, `check-types`, `test`, `build`, `test:smoke`. Commit `refactor(town): share the hill's shapes with the alley (BAND-43)`

### Task 3: Nhà, tiệm và vệt sáng

**Files:** Modify `T/kit/houses.ts`, `T/engine/{world,materials}.ts`, `T/kit/assemble.ts`, `T/components/scene.tsx`, `T/maps/alley.ts`. Test `U/kit.test.ts`, `U/alley.test.ts`.

**Interfaces — Consumes:** `createDraw`, `C`. **Produces:**

```ts
type Front = 'shutter' | 'doors' | 'window' | 'grille' | 'radio';
type HouseOptions = { w; d?; floors; wall?; shop?; balcony?; front?: Front /* mặc định 'doors' */; sides?: readonly (-1 | 1)[] /* mặc định [] */ };
// engine/world.ts: World.pools: Batch, WorldGeometry.pools: BufferGeometry
// engine/materials.ts: materials.pool, độ đục = lamp * 0.3, `visible` tắt khi dưới 0.01
// maps/alley.ts: row(x, z0, z1, turn, seed, houses) — nhà thứ i nhận seed + i
```

- [ ] **Step 1:** Viết test, chạy, thấy lỗi:

```ts
it('has no invisible walls around a house');
// Thay phần 'house' của 'blocks $piece where it is drawn': hình phải phủ kín khối chắn, lệch vào trong không quá 0.15.
// Chiều ngược lại (nhô ra) do 'keeps clear' ở Task 1 giữ.
it.each(['banhMi', 'books', 'florist'])('makes the goods of %s solid');  // đứng giữa quầy: collide đẩy ra
it('dresses neighbours differently');   // hai house cùng options, seed 1 và 2: mảng color khác nhau
it('puts light on the ground in front of a shop');  // pools của house shop 'books' không rỗng, y của mọi đỉnh > 0
it('puts the light out by day');        // follow(MOODS.noon, 1): pool.visible false; follow(MOODS.night, 1): true
```

- [ ] **Step 2:** Viết `house()` gọi `createDraw(world, { ground: 3, boards: 'wall', fewFacets: true })`.
  - Màu phụ, hoa, kiểu mái, cánh cửa sổ chọn bằng `world.random`.
  - Khối chắn quầy, theo bề ngang `w`: bánh mì `[-0.23w, 0.43w]` sâu 0,91 cao 0,9; sách `[0.02w − 0.39, 0.33w + 0.39]` sâu 1,1 cao 0,6; hoa `[−0.4w, 0.4w]` sâu 0,95 cao 0,9; quán Mây có bệ cửa sổ `[−0.43w, 0.13w]` sâu 0,29 cao 0,6.
  - Mặt tiền nhà thường không nhô quá 0,25 dưới 1,4 m (cánh cửa sổ, bệ, bậc thềm). Muốn có chậu cây trước cửa thì đặt `pots` trong bản đồ. Bản nháp vẽ chậu ngay trong nhà nên người đi xuyên qua.
  - Mặt tiền nhà thường cao tới 2,1, đèn cửa ở 1,9. Mái che nằm trọn dưới 2 m, nhô tối đa 0,6.
  - `radio`: cửa sổ sáng đèn, rèm, bệ gỗ, radio hồng có ô số sáng, ăng-ten, một chậu nhỏ.
- [ ] **Step 3:** Vệt sáng là hình ê-líp phẳng cao 0,02 trên đường, 0,15 trên hiên. Vẽ ở lớp 1 như `ticks`, để không có viền mực.
- [ ] **Step 4:** Ghi `front` cho từng nhà trong bản đồ theo bảng ở phụ lục. Nhà có mặt bên lộ ra (bánh mì, quán Mây, nhà hai bên góc phủ bạt, nhà quanh sân giếng) khai `sides`.
- [ ] **Step 5:** PASS. Xem trên trình duyệt (`PORT=34305 bun run dev`): chữ có dấu, không có mặt nhấp nháy, đêm có vệt sáng. Commit `feat(town): dress the houses and light the street (BAND-43)`

### Task 4: Đồ trong hẻm và ô lò cò

**Files:** Create `T/kit/decor.ts`. Modify `T/kit/{street,things,index}.ts`, `T/engine/{walk,player,sound}.ts`, `T/components/player.tsx`. Test `U/{kit,player,sound,alley}.test.ts`.

**Interfaces — Produces:**

```ts
// kit/decor.ts, mỗi hàm trả Part
pots({ n }); scooter(); menu({ text }); hopscotch(); lamp(); basket();
wires({ to, h = 6.6, n = 4 }); lights({ to, h }); // `to` là [dx, dz] tính từ chỗ đặt
stencil({ text, w }); notices({ w });
// kit/street.ts: wall thêm look?: 'plain' | 'old'. Mặt có rêu và dây leo là mặt +z
// engine/walk.ts: Use thêm { kind: 'tile'; note: number }; tileAt(place, x, z): number | undefined, bán kính 0.31
// engine/player.ts: stepPlayer trả thêm tile?: number, chỉ có ở khung hình vừa bước hoặc đáp vào ô khác
// engine/sound.ts: note(index: number)
```

- [ ] **Step 1:** Viết test, chạy, thấy lỗi:

```ts
// player.test.ts, 3 ô cách nhau 0.62
it('plays each tile once as you walk over them');   // 0, 1, 2 — đứng yên thêm 1 giây: không thêm
it('plays only the tile you land on');              // nhảy qua ô 1: 0, 2
it('plays a tile again after leaving it');          // 0, 1, 0
// kit.test.ts
it('numbers the hopscotch in walking order');       // 6 use 'tile', note 0..5, z giảm dần khi turn 0
// sound.test.ts
it('stays silent before the first gesture');        // note(0) khi chưa start(): không ném lỗi
// alley.test.ts: count thành { seat: 13, door: 1, stand: 2, tile: 6 }; tile cũng phải tới được, `nearby` bỏ qua tile
```

- [ ] **Step 2:** Viết code. Nốt: 523.25, 587.33, 659.25, 783.99, 880, 1046.5 Hz, mỗi nốt là `tone(f, f, 0, 0.7, 0.13)` và `tone(2f, 2f, 0, 0.35, 0.03)`.
- [ ] **Step 3:** Vẽ món theo mẫu trong `spikes/town/src/{town,site}.js`:

| Món | Khối chắn | Ghi chú |
|---|---|---|
| `pots` | Tròn 0,2 mỗi chậu, cách nhau 0,42, cỡ chậu tới 1,5 | Xen kẽ có hoa và không hoa |
| `scooter` | Bốn tròn 0,24 dọc thân | |
| `menu` | Tròn 0,3 | Bảng chữ A, một dòng chữ |
| `lamp`, `wires`, `lights` | Không | Trên 3 m |
| `stencil`, `notices` | Không | Áp tường. `notices`: khung gỗ, mái nhỏ, 5–6 tờ giấy, dòng "tổ dân phố" |
| `basket` | Tròn 0,3 | Giỏ mây lót đệm, để trống |
| `tarp` | Hộp 2,1 x 1,2 như cũ, đỉnh 1,3 | Bạt trùm có dây buộc theo mẫu `buildTarp`, nhưng thu hẹp còn 1,6 để cọc giao thông và biển "mai mở nha" nằm gọn trong hộp |
| `tree` | Tròn `r` | Hình đã sửa ở Task 1. Vẽ thêm bồn gốc cây |
| `wall` cũ | Như cũ | Tường màu vữa, rêu ở chân, dây leo rủ từ mép trên, nhô không quá 0,25. Dây leo là chùm lá nhỏ lệch nhau, không phải chuỗi khối tròn xếp thẳng |

- [ ] **Step 4:** PASS. Commit `feat(town): add street furniture and vines (BAND-43)` và `feat(town): play a note on each hopscotch square (BAND-43)`

### Task 5: Trang trí đoạn 1

**Files:** Modify `T/maps/alley.ts`.

- [ ] **Step 1:** Đặt món của đoạn 1 theo phụ lục. Toàn bộ `U/` xanh.
- [ ] **Step 2:** Bản build chạy bằng server standalone, mở kèm `tests/town-probe.js`. Đo `frames()` ở `[0, 0]` và `[0.3, -17]`, trưa và chiều tà, ba lượt, xen kẽ với bản build của `origin/main`, cửa sổ 1918x1012. Kỳ vọng: từ 50 fps. Trung vị GPU quá 8 ms lúc máy rảnh thì tìm phần nặng trước khi làm tiếp.
  Đo thêm một lượt giấu hết biển chữ và một lượt giấu hết lá, xen kẽ với bản đủ, để biết phần nào nặng. Trần tam giác không thấy được số lần vẽ của biển chữ. Biển nặng thì gộp chữ vào một ảnh chung.
- [ ] **Step 3:** Chụp bốn buổi ở đầu hẻm và ngã ba, tự soi: món lơ lửng, hình xuyên nhau, chữ bị che, chỗ rối mắt. Ở trước bánh mì, hiệu sách và tiệm hoa: quay camera 90 độ sang hai bên, rồi hạ thấp nhất. Camera chui vào mái hoặc mái che quá nửa khung hình thì dừng lại hỏi owner: cách sửa là cho `clearDistance` tính cả mái dưới 2 m, tức là đổi luật camera owner đã duyệt.
- [ ] **Step 4:** Commit `feat(town): decorate the first stretch (BAND-43)`

> **Vòng 1 cho owner:** đi đoạn 1 ở bốn buổi. Nói chỗ nào thưa, rối, hay lệch chất hình. Dừng ở đây tới khi owner trả lời.

### Task 6: Phần còn lại

**Files:** Modify `T/maps/alley.ts`, và món nào owner góp ý.

- [ ] **Step 1:** Áp góp ý vòng 1.
- [ ] **Step 2:** Trang trí sau lưng quán, đoạn 3, sân giếng, ngách theo phụ lục. Toàn bộ `U/` xanh, tổng tam giác dưới 150.000.
- [ ] **Step 3:** Ngồi thử ghế dưới tán cây và ghế cuối ngách: camera xoay được, không chui vào lá. Đi vào góc phủ bạt: vẫn thấy nhân vật.
- [ ] **Step 4:** Commit `feat(town): decorate the bend, the well yard and the nook (BAND-43)`

> **Vòng 2 cho owner:** đi trọn hẻm ở bốn buổi. Sửa tới khi owner chốt, rồi mới làm Task 7.

### Task 7: Đo, tài liệu, PR

**Files:** Modify `frontend/README.md`, spec này (thêm mục "Kết quả"), `docs/superpowers/specs/2026-12-23-band-42-town-kit-design.md` (link sang luật nhô ra).

- [ ] **Step 1:** Đo như Task 5 ở bốn điểm: thêm `[-12, -32]` và `[-11.5, -45]`. Đo thêm `gpuP95` khi đang đi dọc đoạn 1. Không đo khi agent khác đang build.
- [ ] **Step 2:** Ra vào 18 lần: `listeners` như đầu, `audio` đều `closed`, `contexts` đều `lost`.
- [ ] **Step 3:** Mở trang chủ ở bản build, so bằng mắt với bản trước ở bốn chặng. Chạy lại phép so dấu vân tay của Task 2.
- [ ] **Step 4:** README: thêm `kit/draw.ts`, luật nhô ra ba khoảng độ cao, trần 150.000 tam giác, và nhắc rằng sửa `draw.ts` là sửa cả trang chủ. Spec: số đo, ảnh, giới hạn.
- [ ] **Step 5:** `lint`, `check-types`, `test`, `build`, `test:smoke`, `docker build frontend`. Commit `docs(town): record the decorated alley (BAND-43)`
- [ ] **Step 6:** Khi owner bảo: push, mở PR tiếng Anh kèm số đo, ảnh, giới hạn. Chuyển Kaneo sang In Review và viết tóm tắt. Dọn image Docker, server và trình duyệt thử.

---

## Phụ lục: vị trí

Đây là vị trí dự kiến lúc lập kế hoạch. Vị trí thật nằm trong `maps/alley.ts`: vài món đã dời vì chắn cửa, bị quầy che hoặc treo vào khoảng không.

Tên hằng số lấy từ `maps/alley.ts`. Dòng có dấu ✓ đã chạy qua test bản đồ của BAND-42 trong bản nháp. Dòng khác là vị trí dự kiến, chỉnh theo mắt và theo test.

**Kiểu mặt tiền**, theo thứ tự nhà trong từng dãy:

| Dãy | `front` |
|---|---|
| Đoạn 1, trái | (bánh mì), shutter |
| Đoạn 1, phải, trước hiệu sách | window, doors, grille, shutter (số 24), window |
| Đoạn 1, phải, sau hiệu sách | doors, grille, window |
| Cạnh tiệm hoa | grille, window |
| Đoạn 3, phải | doors, **radio**, grille, doors |
| Sân giếng, trái / hai bên cổng | window, doors / window, shutter |
| Sân giếng, phải / cạnh ngách / cuối ngách | doors / shutter / window |
| Nhà sau quán | shutter |

**Đoạn 1**

| Món | `at` | `turn` | |
|---|---|---|---|
| `menu` "bánh mì 20k" | `[left + 0.35, -1.7]` | 0.25 | ✓ |
| `scooter` | `[right - 0.38, -3.6]` | 1 | ✓ |
| `pots` 3 | `[left + 0.25, -3.7]` | 1 | ✓ |
| `pots` 4 | `[right - 0.25, -7.2]` | 1 | ✓ |
| `pots` 2 | `[right - 0.25, -13.4]` | 1 | ✓ |
| `menu` "small talk" | `[right - 0.1, -17.8]` | 0.2 | ✓ |
| `hopscotch`, ô 1 ở gần đầu hẻm | `[0, -19.4]` | 0 | ✓ hình, chưa có khối `tile` |
| `lamp` | `[left, -20.5]` | 1 | ✓ |
| `pots` 3 | `[right - 0.25, -23.6]` | 1 | ✓ |
| `wires` từ cột điện | `[-1.5, -24]` tới `[2.2, 26.4]` | 0 | ✓ |
| `lights` hai dây, h 3.9 | `[left + 0.1, -13.2]` tới `[3.4, 3.4]` và `[3.4, -5.4]` | 0 | ✓ |

**Phần còn lại**

| Món | `at` | `turn` | |
|---|---|---|---|
| `wires` từ cột điện | `[-1.5, -24]` tới `[-10.4, -2.4]` | 0 | ✓ |
| `stencil` "khoan cắt bê tông" | `[-3.4, bendSouth]` | 2 | ✓ |
| `lamp`, `pots` 4 | `[-9, bendNorth]`, `[-9.6, bendNorth + 0.25]` | 0 | ✓ |
| `notices` | `[lastWest + 0.05, -26.1]` | 1 | |
| Tường rêu, hai tường ngách: `look: 'old'` | như cũ, tường nam của ngách `turn: 2` | | |
| `lamp` | `[lastEast, -33.4]` | 3 | ✓ |
| `pots` 4 | `[lastEast - 0.25, -39.5]` | 1 | ✓ |
| `pots` 5 | `[YARD.x0 + 0.4, -44.5]` | 1 | ✓ |
| `lights`, h 4.2 | `[YARD.x0 + 0.8, -43]` tới `[8.6, -7]` | 0 | ✓ |
| `basket` | `[3.6, NOOK - 1.4]` | 0 | |
| `pots` 1 | `[3.7, NOOK + 1.6]` | 0 | ✓ |
