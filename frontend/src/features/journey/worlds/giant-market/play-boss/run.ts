/** What happens in the boss. Knows nothing of drawing, sound or React. */
import type { Box } from '@/features/town/engine/walk';
import type { Shot, Sky } from '../../../street/chapter';
import { VIEW } from '../../../street/engine/view';
import { createStore } from '../../../street/logic/save';
import { away, type Spot } from '../../../street/logic/spot';
import {
    createTale,
    extend,
    fresh,
    type Beat,
    type Frame,
    type Offer,
    type Saved,
    type Stage,
    type TaleEvent,
    type TaleRun,
} from '../kit/tale';
import { createCrowd } from '../place/crowd';
import { createGuests } from '../place/guests';
import { DAY } from '../place/hall';
import type { Look } from '../place/page';
import { createAttack } from './attack';
import { createChase, type Chase } from './chase';
import { ARENA, AT, map, PAGE } from './map';
import {
    fits,
    gaps,
    hints,
    letterOf,
    opening,
    practiceOf,
    REQUEST_VI,
    requests,
    said,
    slipReason,
    slots,
    turns,
    wordReason,
    type Gap,
    type Sheet,
    type Turn,
} from './talk';

export { fresh };
export const store = createStore(fresh, 'giant-market/play-boss');
export type Event =
    | TaleEvent
    | { type: 'shake' }
    /** An eraser is gone. */
    | { type: 'hurt' };

const QUEST = {
    en: 'Write to the factory, so they repair the wand',
    vi: 'Viết thư cho xưởng để họ sửa cây đũa',
};
export const ERASERS = 3;
/** Seconds for a word of round 2. The first one is easy. */
const TIME = { first: 40, each: 20 };
/** You have to be over it, and in the air. */
const ON = 1.05;

export type FlyingSheet = Sheet & {
    /** As it is called on the panel and on the sheet. */
    name: 'A' | 'B' | 'C';
    right: boolean;
    at: Spot;
    /** Seconds since you have jumped on it. */
    since?: number;
};
export type Piece = Spot & { word: string; gone?: boolean };
/** What the page is right now. */
export type Shape = 'page' | 'blanket' | 'bird' | 'away';

const SHEETS: readonly Spot[] = [
    { x: 10, z: 24.6 },
    { x: 14.5, z: 26.4 },
    { x: 19, z: 24.6 },
];
const PIECES: readonly Spot[] = [
    { x: 9.4, z: 27.6 },
    { x: 14.5, z: 28.6 },
    { x: 19.6, z: 27.2 },
];
/** In another order each time, but never by chance: a test wants the same. */
const mix = <T>(list: readonly T[], n: number): T[] =>
    list.map((_, i) => list[(i * 2 + n) % list.length]);

const SKY = { mood: { ...DAY } } satisfies Sky;
/** From the south, a little from the side like always. It moves with you. */
const fight = ({ x, z }: Spot): Shot => {
    // The panels lie in the west of the picture.
    const at = {
        x: PAGE.x - 2.7 + (x - PAGE.x) * 0.4,
        y: 1.9,
        z: 21.4 + (z - 24) * 0.3,
    };
    const far = 16.6;
    return {
        still: {
            from: {
                x: at.x + Math.sin(VIEW.yaw) * far,
                y: 11.6,
                z: at.z + Math.cos(VIEW.yaw) * far,
            },
            at,
        },
    };
};
const FACE: Shot = {
    still: {
        from: { x: 16.6, y: 3.4, z: 31.4 },
        at: { x: 14.6, y: 4.3, z: 16.4 },
    },
};
const PARTY: Shot = {
    still: {
        from: { x: 16.8, y: 4.6, z: 33 },
        at: { x: 14.6, y: 1.2, z: 22.6 },
    },
};

export function createRun(
    saved: Saved,
    emit: (event: Event) => void,
    calm = false,
) {
    const people = createCrowd({
        na: AT.na,
        nga: AT.nga,
        long: AT.long,
        phuc: AT.phuc,
    });
    const { moods } = people;
    const guests = createGuests();

    let shape: Shape = 'page';
    /** Seconds since it has had this shape. */
    let since = 9;
    let look: Look = 'sad';
    let erasers = ERASERS;
    /** The camera shows the yard and the page together. */
    let fights = false;
    /** Sentences that stand on the page. */
    let lines: readonly string[] = [];
    let turn: Turn | undefined;
    let sheets: FlyingSheet[] = [];
    let gap: Gap | undefined;
    let pieces: Piece[] = [];
    let carried: Piece | undefined;
    let thrown: { word: string; from: Spot; since: number } | undefined;
    let left: { total: number; left: number } | undefined;
    let late = false;
    let chase: Chase | undefined;
    /** The letter lies over the picture. */
    let letter = false;
    /** What came back: on its way, on the ground, read, and empty. */
    let post: 'none' | 'falls' | 'lies' | 'read' | 'ticket' = 'none';
    let fell = 0;
    let tied = false;
    let apple = 1;
    let grown = 1;
    let roof: number | undefined = 0.95;
    let magic: { x: number; y: number; z: number; since: number } | undefined;
    let clock = 0;

    const attack = createAttack(ARENA, {
        hit() {
            lose();
            t.effect('paper');
        },
        splash: (at) => t.effect('splat', at),
    });

    const tale: TaleRun<Saved> = createTale<Saved>(stages, {
        map,
        emit,
        saved,
        save: store.save,
        quest: QUEST,
        solids,
        offers,
        tick,
        pace: () => (attack.wet ? 0.5 : 1),
    });
    const { tale: t, walk } = tale;
    const { you } = walk;

    const near = (mine: number, middle: number) =>
        Math.min(middle + 0.7, Math.max(middle - 0.7, mine));
    function solids(): Box[] {
        return [
            ...people.solids(you),
            ...(apple > 0.5
                ? ([
                      [
                          AT.apple.x - 0.9,
                          AT.apple.x + 0.9,
                          AT.apple.z - 0.9,
                          AT.apple.z + 0.9,
                          2,
                      ],
                  ] as const)
                : []),
        ];
    }

    function lose() {
        erasers = Math.max(0, erasers - 1);
        emit({ type: 'hurt' });
        emit({ type: 'shake' });
        t.turn();
    }
    const shapeTo = (to: Shape) => {
        shape = to;
        since = 0;
        t.effect(to === 'bird' ? 'fold' : 'rustle', PAGE);
    };
    const shine = (at: Spot, y = 1) => {
        magic = { ...at, y, since: 0 };
        t.effect('sparkle', at);
    };
    /** One more sentence stands on the page, and that part of it is quiet. */
    const print = (line: string) => {
        lines = [...lines, line];
        attack.prints();
        shine({ x: PAGE.x, z: PAGE.z + 0.4 }, 3.4);
        t.effect('print', PAGE);
    };
    const speaks = (y = 4.4) => ({ from: { x: PAGE.x + 1.6, y, z: PAGE.z } });

    function* offers(): Generator<Offer> {
        if (!gap || thrown) return;
        for (const piece of pieces) {
            const { word, x, z, gone } = piece;
            if (gone || piece === carried) continue;
            yield {
                kind: 'piece',
                id: word,
                x,
                z,
                y: 0.5,
                over: 0.5,
                word: { en: `Take “${word}”`, vi: `Nhặt “${word}”` },
                tells: true,
                act() {
                    carried = piece;
                    t.effect('pick');
                    t.turn();
                },
            };
        }
        if (carried)
            yield {
                kind: 'throw',
                ...AT.page,
                y: 1,
                over: 0.9,
                word: { en: 'Throw it on', vi: 'Ném lên trang giấy' },
                tells: true,
                act() {
                    if (!carried) return;
                    thrown = {
                        word: carried.word,
                        from: { x: you.x, z: you.z },
                        since: 0,
                    };
                    t.effect('throw');
                    t.turn();
                },
            };
    }

    function tick({ dt }: Frame) {
        clock += dt;
        since += dt;
        people.step(you, dt);
        guests.step(dt, you);
        if (magic) magic.since += dt;
        if (thrown) thrown.since += dt;
        if (post === 'falls' && (fell += dt) > 1.6) post = 'lies';
        grown += (apple - grown) * (calm ? 1 : Math.min(1, dt * 3));
        for (const [i, sheet] of sheets.entries()) {
            if (sheet.since !== undefined) {
                sheet.since += dt;
                continue;
            }
            if (calm) continue;
            const base = SHEETS[i];
            const time = clock * 0.55 + i * 2.1;
            sheet.at = {
                x: base.x + Math.sin(time) * 1.05,
                z: base.z + Math.cos(time * 0.8) * 1.05,
            };
        }
        attack.step(dt, you, t.still || !t.timed || erasers === 0);
        if (left && t.timed && !t.still && !thrown) {
            const before = Math.ceil(left.left);
            left = { ...left, left: left.left - dt };
            if (left.left <= 0) {
                left = undefined;
                late = true;
            }
            if (!left || Math.ceil(left.left) !== before) t.turn();
        }
        if (chase && !t.still) chase.step(dt, you);
    }

    /* A round, until it is won */

    function* round(
        n: 1 | 2,
        play: () => Beat<boolean>,
        again: () => void,
    ): Beat {
        for (;;) {
            erasers = ERASERS;
            t.turn();
            if (yield* play()) {
                attack.stop();
                return;
            }
            attack.stop();
            sheets = [];
            gap = turn = carried = thrown = left = undefined;
            pieces = [];
            // It lies down on you like a blanket.
            t.lock(true);
            shapeTo('blanket');
            t.turn();
            yield* t.wait(1.3);
            yield* t.say([said.empty], {
                from: { x: you.x, y: 2.2, z: you.z },
            });
            fights = false;
            yield* t.cut(() => {
                shape = 'page';
                since = 9;
                walk.put(AT.bench, 0);
                people.put('na', { ...AT.na, x: AT.bench.x - 1.3 });
            });
            t.lock(false);
            yield* t.say([said.practise], { to: people.at('na') });
            for (const task of practiceOf(n, t.game.missed))
                yield* t.ask(task, { to: people.at('na') });
            yield* t.say([said.again]);
            people.put('na', AT.na);
            again();
            fights = true;
        }
    }

    function* sheetsRound(): Beat<boolean> {
        attack.start('planes', turns.length, 9);
        for (const [n, now] of turns.entries()) {
            turn = now;
            const cards = mix(
                [
                    { ...now.right, right: true },
                    ...now.wrong.map((each) => ({ ...each, right: false })),
                ],
                n + 1,
            );
            sheets = cards.map((card, i) => ({
                ...card,
                name: (['A', 'B', 'C'] as const)[i],
                at: SHEETS[i],
            }));
            t.turn();
            for (;;) {
                let on: FlyingSheet | undefined;
                yield* t.frames(() => {
                    if (you.air > 0.16)
                        on = sheets.find(
                            ({ at, since: gone }) =>
                                gone === undefined && away(at, you) < ON,
                        );
                    return !!on || erasers === 0;
                });
                if (!on) return false;
                on.since = 0;
                t.judge({
                    task: now.id,
                    right: on.right,
                    said: on.text,
                    meaning: on.right ? now.right.vi : undefined,
                    reason: on.reason,
                    lines: on.lines,
                });
                if (on.right) {
                    print(on.text);
                    turn = undefined;
                    t.turn();
                    if (!n) t.call([said.covers]);
                    yield* t.wait(3.4);
                    break;
                }
                attack.safe = true;
                lose();
                if (!erasers) {
                    yield* t.wait(2.4);
                    return false;
                }
            }
        }
        sheets = [];
        return true;
    }

    function* gapsRound(): Beat<boolean> {
        attack.start('ink', gaps.length, 6);
        for (const [n, now] of gaps.entries()) {
            gap = now;
            carried = thrown = undefined;
            late = false;
            const total = n ? TIME.each : TIME.first;
            const clockAnew = () => {
                left = t.timed ? { total, left: total } : undefined;
            };
            pieces = mix(
                [now.right, ...now.wrong.map(([word]) => word)],
                n + 1,
            ).map((word, i) => ({ word, ...PIECES[i] }));
            clockAnew();
            t.turn();
            for (;;) {
                yield* t.frames(() => late || !!(thrown && thrown.since > 0.6));
                if (late) {
                    late = false;
                    lose();
                    t.call([said.late], speaks().from);
                    clockAnew();
                    if (!erasers) {
                        yield* t.wait(1.6);
                        return false;
                    }
                    continue;
                }
                const { word } = thrown!;
                thrown = undefined;
                const right = word === now.right;
                t.judge({
                    task: now.id,
                    right,
                    said: now.text.replace('___', word),
                    meaning: right ? now.vi : undefined,
                    reason: right
                        ? now.reason
                        : now.wrong.find(([each]) => each === word)![1],
                });
                if (right) {
                    print(now.text.replace('___', word));
                    gap = left = carried = undefined;
                    pieces = [];
                    t.turn();
                    yield* t.wait(3.2);
                    break;
                }
                carried!.gone = true;
                carried = undefined;
                lose();
                clockAnew();
                t.turn();
                if (!erasers) {
                    yield* t.wait(2.4);
                    return false;
                }
            }
        }
        return true;
    }

    const FIRST = opening.map(({ en }) => en);

    function stages(): readonly Stage[] {
        return [
            {
                id: 'first',
                goal: {
                    vi: 'Hiệp 1/4 · Nhảy lên tờ giấy có câu đúng',
                    en: 'Round 1 of 4 · Jump onto the right sheet',
                },
                from: AT.start,
                *play() {
                    t.tune = 'hurry';
                    yield* t.wait(0.5);
                    t.shot = FACE;
                    yield* t.say([said.erasers]);
                    t.shot = undefined;
                    t.hint = hints.sheets;
                    fights = true;
                    yield* round(1, sheetsRound, () => {
                        lines = [];
                    });
                },
            },
            {
                id: 'gaps',
                goal: {
                    vi: 'Hiệp 2/4 · Nhặt chữ còn thiếu, ném lên trang giấy',
                    en: 'Round 2 of 4 · Throw the missing word onto the page',
                },
                from: AT.start,
                *play() {
                    t.tune = 'hurry';
                    lines = FIRST;
                    t.shot = FACE;
                    yield* t.say([said.wrong], speaks());
                    t.shot = undefined;
                    t.hint = hints.gaps;
                    fights = true;
                    yield* round(2, gapsRound, () => {
                        lines = FIRST;
                    });
                },
            },
            {
                id: 'chase',
                goal: {
                    vi: 'Hiệp 3/4 · Nhặt chữ theo đúng thứ tự thành câu nhờ',
                    en: 'Round 3 of 4 · Pick up the words in the right order',
                },
                from: AT.start,
                *play() {
                    t.tune = 'hurry';
                    lines = FIRST;
                    t.shot = FACE;
                    yield* t.say([said.ask], speaks());
                    fights = false;
                    shapeTo('bird');
                    yield* t.wait(1.2);
                    // Wide enough to see the next words
                    t.shot = { zoom: 1.35 };
                    t.hint = hints.chase;
                    const now = createChase({
                        tried(word, right, before) {
                            const so = [...before, word].join(' ');
                            t.judge({
                                task: 'B8',
                                right,
                                said: right ? `${so} …` : word,
                                reason: right
                                    ? wordReason[word]
                                    : slipReason(before, word),
                            });
                            if (right) shine(you, 1.2);
                        },
                    });
                    chase = now;
                    t.turn();
                    yield* t.frames(() => !!now.asked);
                    const asked = now.asked!;
                    chase = undefined;
                    t.change({
                        said: { ...t.game.said, B8: asked },
                    });
                    t.judge({
                        task: 'B8',
                        right: true,
                        said: asked,
                        meaning: REQUEST_VI,
                        reason: {
                            vi: 'Could you please + động từ là cách nhờ lịch sự.',
                            en: 'Could you please + verb is a polite question.',
                        },
                    });
                    yield* t.say([{ who: 'bu', en: asked, vi: REQUEST_VI }]);
                },
            },
            {
                id: 'letter',
                goal: {
                    vi: 'Hiệp 4/4 · Dựng lá thư của Bu',
                    en: "Round 4 of 4 · Build Bu's own letter",
                },
                from: AT.start,
                *play() {
                    t.tune = 'market';
                    yield* t.cut(() => {
                        shape = 'page';
                        since = 9;
                        lines = FIRST;
                        walk.put({ x: 13.6, z: 22.4 }, Math.PI);
                        t.shot = FACE;
                    });
                    t.lock(true);
                    yield* t.say([said.whole]);
                    letter = true;
                    for (const slot of slots) {
                        if (!t.game.said[slot.id])
                            yield* t.ask(slot, {
                                after: ({ right }) =>
                                    void (right
                                        ? shine(PAGE, 3.6)
                                        : t.effect('slips')),
                            });
                        lines = letterOf(t.game.said).map(({ en }) => en);
                        t.turn();
                        yield* t.wait(calm ? 0.3 : 1.1);
                    }
                    look = 'glad';
                    t.forget();
                    // Bu reads it aloud, as you have built it.
                    yield* t.say(
                        letterOf(t.game.said).map((each, i, { length }) =>
                            i === length - 1
                                ? {
                                      ...each,
                                      en: `${each.en} Bu`,
                                      vi: `${each.vi} Bu`,
                                  }
                                : each,
                        ),
                    );
                    letter = false;
                    yield* t.say([said.tickle], speaks());
                    yield* t.say([said.takes], speaks());
                    shapeTo('away');
                    yield* t.wait(2);
                    t.lock(false);
                },
            },
            {
                id: 'answer',
                goal: {
                    vi: 'Mở lá thư xưởng gửi về',
                    en: 'Open the letter from the factory',
                },
                from: { x: 14.5, z: 25 },
                *play() {
                    gone();
                    yield* t.cut(() => {
                        walk.put({ x: 14.5, z: 25 }, Math.PI);
                        gone();
                    });
                    post = 'falls';
                    fell = 0;
                    yield* t.say([said.back], { free: true });
                    yield* t.reach({
                        kind: 'letter',
                        ...AT.envelope,
                        y: 0.6,
                        over: 0.5,
                        word: { en: 'Read it', vi: 'Đọc thư' },
                        tells: true,
                    });
                    post = 'read';
                    t.effect('rustle');
                    t.turn();
                    yield* t.say([said.answer]);
                    yield* t.say([said.tie]);
                    tied = true;
                    shine(you, 1.2);
                    post = 'lies';
                    t.turn();
                },
            },
            {
                id: 'apple',
                goal: {
                    vi: 'Thử cây đũa: trả quả táo về đúng cỡ',
                    en: 'Try the wand: give the apple its right size',
                },
                from: { x: 14.5, z: 23.4 },
                *play() {
                    gone();
                    tied = true;
                    post = 'lies';
                    yield* t.say([said.apple], { free: true });
                    yield* t.reach(
                        {
                            kind: 'apple',
                            // From every side, at the skin that is nearest to you
                            get x() {
                                return near(you.x, AT.apple.x);
                            },
                            get z() {
                                return near(you.z, AT.apple.z);
                            },
                            y: 1,
                            over: 0.7,
                            word: { en: 'Use the wand', vi: 'Vẫy đũa' },
                            tells: true,
                        },
                        { ...AT.apple, y: 2.4 },
                    );
                    t.lock(true);
                    shine(AT.apple, 1);
                    apple = 1.45;
                    yield* t.wait(0.8);
                    shine(AT.apple, 1);
                    apple = 0.16;
                    yield* t.wait(1.1);
                    t.lock(false);
                },
            },
            {
                id: 'market',
                goal: {
                    vi: 'Chợ mở cửa lại',
                    en: 'The market opens again',
                },
                from: { x: 14.4, z: 25.4 },
                *play() {
                    gone();
                    tied = true;
                    post = 'lies';
                    t.lock(true);
                    yield* t.cut(opened);
                    t.effect('cheer');
                    yield* t.say([said.perfect]);
                    yield* t.say([said.friends]);
                    post = 'ticket';
                    t.turn();
                    yield* t.say([said.ticket]);
                    yield* t.say([said.behind]);
                    t.effect('speaker');
                    yield* t.say([said.rule], {
                        from: { x: 14.6, y: 3.2, z: 24.5 },
                    });
                    yield* t.say([said.who]);
                    post = 'none';
                    t.lock(false);
                },
            },
        ];
    }
    /** The page is on its way to the factory. */
    function gone() {
        shape = 'away';
        since = 9;
        fights = false;
        t.tune = 'market';
        moods.na = 'proud';
        moods.nga = 'laugh';
        moods.phuc = 'happy';
        people.put('na', AT.openNa);
        people.put('nga', AT.openNga);
        people.put('long', AT.openLong);
        people.put('phuc', AT.openPhuc);
    }
    /** Everything has its right size, and the customers are back. */
    function opened() {
        gone();
        t.sky = SKY;
        tied = true;
        apple = grown = 0.16;
        roof = undefined;
        moods.long = 'calm';
        walk.put({ x: 14.4, z: 25.4 }, 0);
        t.shot = PARTY;
        for (let id = 0; id < 9; id++)
            guests.put(
                id,
                { x: 8.3 + id * 1.55, z: 20.2 + (id % 3) * 0.8 },
                'cheers',
            );
    }

    if (t.game.at === 'done') opened();
    t.begin();
    if (t.game.at === 'done') walk.put({ x: 14.4, z: 25.4 }, 0);

    return extend(tale, {
        people,
        guests,
        attack,
        get shape() {
            return shape;
        },
        get since() {
            return since;
        },
        get look() {
            return look;
        },
        /** One fold of its face goes for each part of the letter. */
        get folds() {
            return 4 - slots.filter(({ id }) => t.game.said[id]).length;
        },
        get lines() {
            return lines;
        },
        get erasers() {
            return erasers;
        },
        /** The round has a shield. */
        get shield() {
            return !!attack.kind;
        },
        get turn() {
            return turn;
        },
        get sheets(): readonly FlyingSheet[] {
            return sheets;
        },
        get gap() {
            return gap;
        },
        get pieces(): readonly Piece[] {
            return pieces;
        },
        get carried() {
            return carried;
        },
        get thrown() {
            return thrown;
        },
        get left() {
            return left;
        },
        get chase() {
            return chase;
        },
        get letter() {
            return letter;
        },
        get post() {
            return post;
        },
        get fell() {
            return fell;
        },
        get tied() {
            return tied;
        },
        get apple() {
            return grown;
        },
        get roof() {
            return roof;
        },
        get magic() {
            return magic;
        },
        get shot() {
            return tale.shot ?? (fights ? fight(you) : undefined);
        },
        get mark() {
            // With a word in your paws, the way is clear.
            if (carried && !thrown && !tale.busy) return { ...AT.page, y: 1.9 };
            // The first word is shown, and from there you read for yourself.
            const first =
                chase && !chase.taken.length
                    ? chase.words.find(
                          ({ word, slips }) =>
                              slips === undefined && fits([], word),
                      )
                    : undefined;
            return first ? { x: first.x, z: first.z, y: 1.1 } : tale.mark;
        },
        get pose() {
            return post === 'ticket' || t.is('apple') || (magic?.since ?? 9) < 1
                ? {
                      shows: {
                          x: you.x + Math.sin(VIEW.yaw) * 2,
                          z: you.z + Math.cos(VIEW.yaw) * 2,
                      },
                  }
                : undefined;
        },
        probe: () => ({
            ...tale.probe(),
            solid: solids(),
            erasers,
            sheets: sheets.map(({ at, right, since: on, text }) => ({
                at,
                right,
                on,
                text,
            })),
            gap: gap && { right: gap.right, wrong: gap.wrong.map(([w]) => w) },
            pieces,
            carried: carried?.word,
            thrown: !!thrown,
            words: chase?.words,
            taken: chase?.taken,
            bird: chase?.bird,
            requests: requests[0][0],
            planes: attack.planes,
            blots: attack.blots,
            quiet: attack.quiet,
            shape,
            post,
        }),
    });
}
export type BossRun = ReturnType<typeof createRun>;
