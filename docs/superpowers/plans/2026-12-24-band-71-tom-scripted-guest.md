# BAND-71: Kế hoạch cho Tom, bản thoại sẵn

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Owner đứng sau quầy quán Mây, tiếp Tom trọn một lượt bằng bàn phím: trả lời, nghe Tom chốt món, pha, đưa ly, xem Tom nếm rồi về.

**Architecture:** Ba lớp thuần, không đụng Three.js: cốt truyện (`story.ts`, sự kiện vào, trạng thái ra), lời thoại (`script.ts`, trạng thái ra câu), và một lượt ghé quán (`visit.ts`, đồng hồ, đường đi, pha món). Component chỉ gọi `visit.step()` mỗi khung rồi vẽ. BAND-73 thay `script.ts` bằng AI, không sửa cốt truyện.

**Tech Stack:** Như BAND-45. Không thêm thư viện.

**Spec:** [2026-12-24-band-70-town-talk-design.md](../specs/2026-12-24-band-70-town-talk-design.md), mục 4, 5, 6, 8 và phần liên quan ở 11, 13. Owner đã duyệt, nên task này không có spec riêng.

## Global Constraints

- Nhánh `feature/band-71-tom-scripted-guest`, một PR tiếng Anh, commit tiếng Anh. Không merge.
- Không mic, ô gõ chữ, AI, bảng xin phép, trí nhớ, backend. Màn hình không nhắc tới những thứ đó.
- Lời Tom và ba câu trả lời luôn là tiếng Anh, nằm trong code. Chữ giao diện nằm trong khối `town` của `messages/`, đủ vi và en.
- Tom và ly tối đa 6.000 tam giác, trong quán dưới 40.000. Tom không hiện ngoài hẻm. Người chơi giữ nguyên.
- Màn hình không ghi món Tom chọn. Không điểm, không đếm giờ.
- Hẻm, luật camera, `ink.ts`, `kit/draw.ts` không đổi.

`T` là `frontend/src/features/town`, `U` là `frontend/tests/unit/features/town`.

## Chỗ spec để ngỏ, chốt ở đây

| Chỗ | Chốt |
|---|---|
| Phím chọn câu trả lời | `1`–`3`, như lúc pha. Bấm chuột vào câu cũng được khi con trỏ đang thả |
| Phím `1`–`4` và trời | Tom đang ở trong quán và bạn đứng sau quầy, đang có câu để chọn, hoặc đang pha: phím số không đổi trời. Nút trên màn hình vẫn đổi được |
| "Cộng với một ý Tom vừa đổi" | Đúng một ô khác công thức gốc. Sợ đậm: thêm một nấc sữa. Sợ ngọt: bớt một nấc sữa. Nóng hay lạnh: bỏ đá. Ý đó không áp được, hoặc Tom vừa chuyển sang món khác, thì chọn một ý áp được theo `seed`. Vì vậy trà cũng có thể bỏ đá hoặc thêm sữa |
| Nói chuyện được từ đâu | Trong vòng 3 m quanh Tom |
| Pha được khi nào | Chỉ khi Tom đang chờ món. Đi khỏi máy pha là bỏ ly đang pha dở. Bấm `E` ở máy pha khi đang cầm ly là pha lại từ đầu |
| Ra khỏi quán giữa chừng | Tom vẫn đợi, đồng hồ 3 phút vẫn chạy. Ly đang cầm thì bỏ lại quán |
| Tìm chỗ pha và chỗ đưa | Một dòng nhắc khi Tom chờ món mà bạn chưa tới nơi |
| Giảm chuyển động | Tom không đi: hiện ngay ở chỗ cần đứng. Tư thế đổi ngay |
| Tiếng nền nhỏ lại khi nói | Không làm: bản này chưa có tiếng nói |

## Review Focus

1. Bấm một phím số hai lần thật nhanh, hoặc giữ phím: không trả lời luôn câu kế mà chưa đọc, không đổi trời sau bước pha cuối (Task 3, 5).
2. Đứng chắn đúng chỗ Tom cần đứng, hoặc ngay cửa: Tom dừng, đi tiếp khi bạn tránh, không bao giờ đẩy bạn vào tường (Task 3).
3. Đang pha hoặc đang cầm ly mà Tom bỏ về, hoặc bạn ra khỏi quán: không còn ly lơ lửng hay bảng pha treo lại (Task 3).
4. Để tab ẩn mười phút: Tom không bỏ về (Task 3).
5. Đang ngồi ghế trước quầy: `E` vẫn là đứng dậy, không phải pha hay đưa (Task 3).

---

### Task 1: Cốt truyện

**Files:** Create `T/engine/random.ts`, `T/engine/story.ts`. Modify `T/engine/batch.ts` (chuyển `createRandom` sang `random.ts` rồi re-export). Test `U/story.test.ts`.

**Interfaces — Produces:**

```ts
export type DrinkName = 'iced' | 'bacXiu' | 'tea';
export type Drink = { base: 'coffee' | 'tea'; milk: 'none' | 'little' | 'lots'; ice: boolean };
export const RECIPES: Record<DrinkName, Drink>;
export const PARTS: { base: Drink['base'][]; milk: Drink['milk'][]; ice: boolean[] };
export type Doubt = 'strong' | 'cold' | 'sweet' | 'other';
export type Step = 'arrive' | 'ask' | 'waver' | 'order' | 'wait' | 'taste' | 'leave' | 'gone';
export type Topic = 'order' | 'soon' | 'chat' | 'thanks' | 'sorry' | 'another';
export type StoryEvent =
    | { type: 'arrived' | 'spoken' | 'silence' | 'away' | 'out' }
    | { type: 'said'; answered: boolean; suggested?: DrinkName; topic?: Topic }
    | { type: 'served'; glass: Drink };
export function newStory(seed: number): Story;             // step 'arrive'
export function tell(story: Story, event: StoryEvent): Story; // cùng object nếu sự kiện không có nghĩa lúc này
export function differences(order: Drink, glass: Drink): (keyof Drink)[];
```

- [ ] Test đỏ: 1.000 seed với câu trả lời ngẫu nhiên đều tới `gone`; không câu nào `answered` thì mỗi bước qua sau đúng hai câu; ly chốt khác `RECIPES[lean]` đúng một ô và nằm trong `PARTS`; món gợi ý cuối là món được chốt; có cả lượt một và hai lần phân vân, đủ bốn lý do; đổi ly thì về `wait` với đúng món cũ; sự kiện sai lúc trả lại đúng object cũ.
- [ ] Viết, test xanh, commit `feat(town): the story of a guest who cannot decide (BAND-71)`

### Task 2: Lời thoại

**Files:** Create `T/engine/script.ts`. Test `U/script.test.ts`.

**Interfaces — Produces:**

```ts
export type Reply = { text: string } & Omit<Extract<StoryEvent, { type: 'said' }>, 'type'>;
export function tomSays(story: Story): string | undefined;
export function repliesTo(story: Story): Reply[]; // ba câu, hoặc không có câu nào
```

Chọn câu bằng `(seed + said) % số câu`, nên hai lượt liền nhau luôn khác. Câu chốt và câu nhắc ghép từ mẫu với đủ ba ý. Câu nếm ghép từ: mở đầu, từng chỗ khác, kết.

- [ ] Test đỏ: bước nào cũng có ít nhất ba câu, hai seed liền nhau không trùng; ba câu trả lời khác nhau, ở Hỏi và Phân vân thì gợi ý đủ ba món; câu chốt và câu nhắc luôn đủ món, sữa, đá; câu nếm nhắc đúng những ô khác; không câu nào ngoài hai loại đó để lộ món đã chốt; mọi câu dưới 200 ký tự.
- [ ] Viết, test xanh, commit `feat(town): what Tom says, and what you can answer (BAND-71)`

### Task 3: Một lượt ghé quán

**Files:** Create `T/engine/visit.ts`. Modify `T/maps/cafe.ts`, `T/engine/{walk,town,player}.ts`. Test `U/visit.test.ts`, `U/cafe.test.ts`.

**Interfaces — Produces:**

```ts
// walk.ts
export type Bar = { door: Spot; entry: Spot; till: Spot; aisle: Spot; pickup: Spot; brew: Spot; serve: Spot; menu: Spot;
    behind: { x0: number; x1: number; z0: number; z1: number } };
// Place thêm `bar?: Bar`, chỉ quán có
// visit.ts
export type Talk = { line?: string; yours?: string; replies?: string[]; brewing?: keyof Drink;
    offer?: 'brew' | 'serve' | 'toBrew' | 'toServe'; busy: boolean };
export function createVisit(bar: Bar, seed: number, calm?: boolean): {
    step(dt: number, you: { x: number; z: number; seated: boolean } | undefined, use: boolean): void;
    choose(index: number): void;   // có tác dụng ở khung kế tiếp
    readonly talk: Talk;           // object mới mỗi khi có gì đổi
    readonly tom?: Guest;          // chỗ đứng, hướng, bước chân, cử chỉ, ly
    readonly carried?: Drink;
};
```

Số đo: tới sau 10 giây, đi 1,5 m/s, dừng khi bạn cách dưới 0,7 m phía trước, về sau 3 phút vắng, im 20 giây thì về. `dt` tối đa 0,1. Đường đi (mét, theo phòng): cửa `[-3.56, z1 + 0.35]` → `[-3.56, z1 - 0.9]` → nhận món `[-3.8, z0 + 2.8]` → `[-9.4, z0 + 4.05]` → đưa món `[-9.8, z0 + 2.8]` → thẳng ra cửa. Tom đứng lệch chỗ của bạn 0,4 m, nếu không thì đầu bạn che mất Tom.

- [ ] Test đỏ trên bản đồ thật: 60 seed đi trọn lượt; mọi khung sau cửa, `collide` không đẩy Tom; chắn ở từng điểm trên đường thì dừng rồi đi tiếp; 3 phút vắng thì về, quay lại sớm thì còn; đứng trước quầy thì Tom không tới; và năm dòng Review Focus.
- [ ] Viết, test xanh, commit `feat(town): Tom walks in, waits for his drink and leaves (BAND-71)`

### Task 4: Thân Tom và ly

**Files:** Create `T/engine/glass.ts`, `T/components/tom.tsx`. Modify `T/engine/body.ts`, `T/components/{player,scene}.tsx`. Test `U/neighbours.test.ts`, `U/scene.test.tsx`.

**Interfaces — Produces:** `TOM: Look` (`plain`, `bag`, thêm `short`, `camera`); `buildGlass(drink: Drink): BufferGeometry`; `<Tom town onTalk>`.

- [ ] Test đỏ: Tom cộng hai ly dưới 6.000 tam giác, cộng quán dưới 40.000; người chơi vẫn `[152, 4754, 192, 700]`; ngoài hẻm Tom không vẽ; Tom giơ tay khi vẫy, ly gần miệng khi uống; giảm chuyển động thì không gì nhúc nhích.
- [ ] Viết, xem bằng mắt, commit `feat(town): draw Tom and what he drinks (BAND-71)`

### Task 5: Màn hình

**Files:** Create `T/components/talk.tsx`. Modify `T/components/{hud,scene}.tsx`, `frontend/messages/{vi,en}.json`. Test `U/hud.test.tsx`.

- [ ] Test đỏ: phím số trả lời hoặc pha, không đổi trời khi `busy`; giữ phím không lặp; không `busy` thì đổi trời như cũ; bấm chuột vào câu cũng được; phụ đề có `lang="en"` và nằm trong vùng trình đọc màn hình nghe; đủ vi và en.
- [ ] Viết, test xanh, commit `feat(town): subtitles, answers and the steps of a drink (BAND-71)`

### Task 6: Nghiệm thu

- [ ] Bản build, Chrome thật, cửa sổ 1918x1012: tự chơi trọn lượt pha đúng (vi) và pha nhầm rồi đổi ly (en). Chụp ảnh cho PR.
- [ ] Đo `townProbe.frames()` sau quầy khi có Tom, xen kẽ với bản build của `origin/main`. Từ 50 fps.
- [ ] `lint`, `check-types`, `test`, `build`, `test:smoke`. Cập nhật mục The alley trong `frontend/README.md`.
- [ ] Đọc lại cả nhánh, sửa, push, PR, Kaneo sang In Review. Dọn server, trình duyệt, bản build.
