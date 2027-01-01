/** What happens in chapter 4. Knows nothing of drawing, sound or React. */
import type { MoodLight } from '@/features/town/engine/sky';
import type { Box } from '@/features/town/engine/walk';
import type { Line } from '../../../data/types';
import type { Shot, Sky } from '../../../street/chapter';
import { VIEW } from '../../../street/engine/view';
import { createStore } from '../../../street/logic/save';
import { away, type Spot } from '../../../street/logic/spot';
import {
    createTale,
    extend,
    fresh as freshTale,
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
import { AT, DOOR, GATE, map, ROPE, TO_GATE, WINDOW } from './map';
import { hints, notes, said, tasks, type Ware } from './talk';

export type Falling = Saved & {
    /** How high the roof was when this stage began. */
    roof: number;
    /** So many notes have found their thing. */
    notes: number;
};
/** Where the roof begins, where it is too low for your ears, and where it stops for good. */
export const ROOF = { top: 4.5, low: 2, least: 1.3, raised: 1.1 } as const;
export const fresh = (): Falling => ({
    ...freshTale(),
    roof: ROOF.top,
    notes: 0,
});
export const store = createStore(fresh, 'giant-market/play-4');

export type Event = TaleEvent | { type: 'shake' };
export type Half = 'yellow' | 'blue';
/** Which word of which half opens what. */
const HALF: Record<string, Half> = {
    G1: 'blue',
    G2: 'yellow',
    G3: 'blue',
    G4: 'yellow',
    G5: 'blue',
};

const QUEST = {
    en: 'Bring everybody out before the roof is down',
    vi: 'Đưa mọi người ra trước khi mái chạm đất',
};
/** Seconds of walking until the roof is down, from the top. */
const DOWN = 120;
/** While you think it goes on, but slowly. */
const SLOWLY = 0.3;
/** Seconds until the yellow half hears the same sentence again. */
const AGAIN = 60;
/** So long Mrs. Nga's carrot carries the roof. */
const CARROT = 40;
/** A lamp falls: first you see its shadow. */
export const DROP = { warns: 1.15, falls: 0.35, lies: 1.2, every: 4.5 };
const TIRED = 1.3;

const DIM: MoodLight = {
    ...DAY,
    ambient: '#a79ad0',
    ambientPower: 0.62,
    sun: '#e8b98a',
    sunPower: 0.34,
    sky: '#8fc3d4',
};
const DUSK: MoodLight = {
    ...DAY,
    sky: '#c9a7cf',
    ambient: '#b29ad8',
    sunPower: 0.45,
};
/** The same objects all the time, or the lamps would be built anew. */
const SKY = { dim: { mood: DIM }, dusk: { mood: DUSK } } satisfies Record<
    string,
    Sky
>;
const still = (from: [number, number, number], at: [number, number, number]) =>
    ({
        still: {
            from: { x: from[0], y: from[1], z: from[2] },
            at: { x: at[0], y: at[1], z: at[2] },
        },
    }) satisfies Shot;
/** Everybody in the yard, and the hall behind them. */
const YARD_SHOT = still([13.4, 4.4, 30], [13.4, 1.1, 19]);
const PAGE_SHOT = still([13.4, 1.5, 31.5], [13.4, 6, 14]);

const ORDER = [
    'notes',
    'door',
    'roof',
    'light',
    'rope',
    'gate',
    'long',
    'notice',
    'hook',
];

export function createRun(
    saved: Falling,
    emit: (event: Event) => void,
    calm = false,
) {
    const people = createCrowd({ na: AT.na, long: AT.long });
    const { moods } = people;
    const guests = createGuests();

    let high = saved.roof;
    /** It comes down. */
    let falls = false;
    let shakes = 0;
    /** What the wand has made different, and what it is on its way to. */
    const now = { board: 1, lamps: 0.22, rope: 0.35, gate: 0, na: 1 };
    const want = { ...now };
    /** You have said it once: from now on the yellow half knows it. */
    let wait: number | undefined;
    let carrot: (Spot & { left: number }) | undefined;
    let drop: (Spot & { since: number; hit?: boolean }) | undefined;
    let next = DROP.every;
    let tired = 0;
    let glows: { half: Half; since: number } | undefined;
    let wrongs = 9;
    let note: (typeof notes)[number] | undefined;
    let taken: Ware | undefined;
    let paper = false;
    let posted: string | undefined;
    let book = 0;
    let page: number | undefined;
    let puts = 0;
    let magic: { x: number; y: number; z: number; since: number } | undefined;

    const tale: TaleRun<Falling> = createTale<Falling>(stages, {
        map,
        emit,
        saved,
        save: store.save,
        quest: QUEST,
        solids,
        offers,
        tick,
        pace: () => (tired > 0 ? 0.45 : falls && high < ROOF.low ? 0.8 : 1),
    });
    const { tale: t, walk } = tale;
    const { you } = walk;

    function solids(): Box[] {
        const list: Box[] = [];
        const { x0, x1, z, board } = DOOR;
        const wide = board * now.board;
        list.push(
            [x0, x0 + wide, z - 0.08, z + 0.08, 2],
            [x1 - wide, x1, z - 0.08, z + 0.08, 2],
        );
        if (now.gate < 0.9)
            list.push([GATE.x0, GATE.x1, GATE.z - 0.1, GATE.z + 0.1, 2]);
        if (carrot)
            list.push([
                carrot.x - 0.35,
                carrot.x + 0.35,
                carrot.z - 0.35,
                carrot.z + 0.35,
                2,
            ]);
        return [...list, ...people.solids(you)];
    }
    function* offers(): Generator<Offer> {
        if (!note) return;
        for (const [id, at, y] of [
            ['shoes', AT.shoesAt, 1.25],
            ['scarf', AT.scarfAt, 1.5],
            ['button', AT.buttonAt, 1.7],
        ] as const)
            yield {
                kind: 'ware',
                id,
                ...at,
                y,
                over: 0.35,
                word: { en: 'This one', vi: 'Là món này' },
                tells: true,
                act: () => {
                    taken = id;
                },
            };
    }
    const spell = (at: Spot & { y: number }, half?: Half) => {
        magic = { ...at, since: 0 };
        if (half) glows = { half, since: 0 };
        t.effect('sparkle', at);
    };
    const raise = (by: number) => {
        high = Math.min(ROOF.top, high + by);
        t.effect('creak');
        shakes = 0.5;
    };

    function tick({ dt }: Frame) {
        people.step(you, dt);
        guests.step(dt, you);
        for (const key of Object.keys(now) as (keyof typeof now)[])
            now[key] = calm
                ? want[key]
                : now[key] + (want[key] - now[key]) * Math.min(1, dt * 3.2);
        if (magic) magic.since += dt;
        if (glows && (glows.since += dt) > 3.5) glows = undefined;
        wrongs += dt;
        shakes = Math.max(0, shakes - dt);
        tired = Math.max(0, tired - dt);
        if (wait !== undefined && wait > 0) {
            const before = Math.ceil(wait);
            wait = Math.max(0, wait - dt);
            if (Math.ceil(wait) !== before) t.turn();
        }
        if (page !== undefined) page += dt;
        if (falls) sinks(dt);
        lamps(dt);
    }
    function sinks(dt: number) {
        if (carrot) {
            // She holds it up, and then it goes up a step.
            if ((carrot.left -= dt) <= 0) {
                carrot = undefined;
                raise(ROOF.raised);
                t.turn();
            }
            return;
        }
        if (!t.timed) return;
        const before = high;
        high -=
            (((ROOF.top - ROOF.least) * dt) / DOWN) *
            (t.task ? SLOWLY : t.still ? 0 : 1);
        if (Math.floor(before * 5) !== Math.floor(high * 5)) t.turn();
        if (before >= ROOF.low && high < ROOF.low) {
            t.effect('creak');
            shakes = 0.5;
        }
        if (high > ROOF.least) return;
        high = ROOF.least;
        carrot = { x: you.x + 1, z: you.z - 0.5, left: CARROT };
        t.effect('thump');
        emit({ type: 'shake' });
        shakes = 0.7;
        t.call([said.carrots]);
        t.turn();
    }
    /** One after the other they come off the roof, where you are going. */
    function lamps(dt: number) {
        if (drop) {
            const before = drop.since;
            drop.since += dt;
            const down = DROP.warns + DROP.falls;
            if (before < down && drop.since >= down) {
                t.effect('smash', drop);
                if (!t.still && away(drop, you) < 0.75) {
                    drop.hit = true;
                    tired = TIRED;
                    emit({ type: 'shake' });
                    t.call([said.bump]);
                }
            }
            if (drop.since > down + DROP.lies) drop = undefined;
            return;
        }
        if (!falls || t.still || t.task || carrot || !t.timed) return;
        if ((next -= dt) > 0) return;
        next = DROP.every;
        const ahead = you.speed * (DROP.warns + DROP.falls) * 0.85;
        drop = {
            x: you.x + Math.sin(you.face) * ahead,
            z: you.z + Math.cos(you.face) * ahead,
            since: 0,
        };
    }

    /* Who is where */

    /** Where each of them waits at the gate. */
    const waits = (id: number): Spot => ({
        x: 11.3 + ((id * 7) % 5) * 1.1 + (id % 2) * 0.3,
        z: 10.4 + ((id * 3) % 4) * 0.55,
    });
    const GROUPS = {
        door: [0, 1],
        roof: [2, 3],
        light: [4, 5, 6],
        rope: [7, 8, 9],
    } as const;
    const runToGate = (from: 'door' | 'roof' | 'light') =>
        GROUPS[from].forEach((id, i) =>
            guests.send(
                id,
                [
                    ...TO_GATE[from].map(({ x, z }) => ({
                        x: x + (i % 2) * 0.5,
                        z: z + i * 0.35,
                    })),
                    waits(id),
                ],
                'waits',
                3.3 + i * 0.25,
            ),
        );
    /** As it is when this stage begins. */
    function set(at: string) {
        const n = at === 'done' ? ORDER.length : ORDER.indexOf(at);
        const passed = (id: string) => n > ORDER.indexOf(id);
        moods.na = 'panic';
        moods.long = 'wary';
        moods.phuc = 'panic';
        moods.nga = 'surprised';
        if (n >= ORDER.indexOf('long')) return yard();
        if (passed('notes')) falls = true;
        if (!passed('door')) {
            // He comes when the roof does.
            if (passed('notes'))
                people.put('phuc', { ...AT.phuc, face: Math.PI });
            guests.put(0, { x: 48.9, z: -11.4 }, 'ducks');
            guests.put(1, { x: 42.9, z: -7.9 }, 'ducks', 1);
        } else {
            want.board = now.board = DOOR.open;
            people.put('phuc', { x: 10.4, z: 11.6, face: 0.6 });
            people.put('na', { ...AT.roof, x: 40.9 });
            people.put('long', { x: 15.4, z: 11.2, face: 0 });
            for (const id of GROUPS.door) guests.put(id, waits(id), 'waits');
        }
        people.put('nga', AT.nga);
        if (!passed('roof')) {
            guests.put(2, { x: 40.3, z: -0.6 }, 'ducks', 0.8);
            guests.put(3, { x: 41, z: 0.6 }, 'ducks', 2);
        } else {
            wait ??= 0;
            people.put('nga', { x: 16, z: 12.3 });
            people.put('na', AT.naLight);
            for (const id of GROUPS.roof) guests.put(id, waits(id), 'waits');
        }
        if (!passed('light')) {
            guests.put(4, { x: 30.9, z: 2.9 }, 'seeks');
            guests.put(5, { x: 31.9, z: 4.9 }, 'seeks', 2);
            guests.put(6, { x: 30.3, z: 4.6 }, 'seeks', 4);
        } else {
            want.lamps = now.lamps = 1;
            people.put('na', AT.naRope);
            for (const id of GROUPS.light) guests.put(id, waits(id), 'waits');
        }
        if (!passed('rope')) {
            guests.put(7, { x: 18.7, z: -11.6 }, 'waits', 0.8);
            guests.put(8, { x: 18.2, z: -10.5 }, 'waits', 0.8);
            guests.put(9, { x: 22.7, z: -12.1 }, 'waits', -1);
        } else {
            want.rope = now.rope = 1;
            people.put('na', AT.naGate);
        }
        if (passed('notes') && !passed('light')) t.sky = SKY.dim;
    }
    function yard() {
        falls = false;
        carrot = drop = undefined;
        high = 0.95;
        want.board = now.board = DOOR.open;
        want.lamps = now.lamps = 1;
        want.gate = now.gate = 1;
        want.na = now.na = 1;
        people.put('na', AT.yardNa);
        people.put('long', AT.yardLong);
        people.put('nga', AT.yardNga);
        people.put('phuc', AT.yardPhuc);
        moods.na = 'smirk';
        moods.long = 'shy';
        moods.phuc = 'happy';
        moods.nga = 'busy';
        for (let id = 0; id < 7; id++)
            guests.put(
                id,
                { x: 8.2 + id * 1.75, z: 18.2 - (id % 2) * 0.8 },
                'waits',
            );
        t.sky = undefined;
    }

    /* The tale */

    const way = (n: number, vi: string, en: string) => ({
        vi: `${vi} · ${n}/5`,
        en: `${en} · ${n}/5`,
    });
    const notesGoal = () => ({
        vi: `Ghép mẩu giấy với món khách trả lại · ${t.game.notes}/3`,
        en: `Which note belongs to which thing? · ${t.game.notes}/3`,
    });
    /** Asks for one of the five, with what every wrong one does. */
    function* open(id: keyof typeof tasks, then: () => void): Beat<number> {
        return yield* t.ask(tasks[id], {
            after: ({ right, shows }) => {
                if (right) {
                    glows = { half: HALF[id], since: 0 };
                    then();
                    return;
                }
                wrongs = 0;
                t.effect(shows === 'creaks' ? 'whine' : 'hiccup');
                if (shows === 'lower') {
                    high = Math.max(ROOF.least + 0.1, high - 0.3);
                    shakes = 0.7;
                    t.effect('thump');
                    emit({ type: 'shake' });
                }
                if (shows === 'flickers') flicker = 1.4;
            },
        });
    }
    let flicker = 0;
    const keepRoof = () => t.change({ roof: high });

    function stages(): readonly Stage[] {
        return [
            {
                id: 'notes',
                goal: notesGoal,
                from: AT.start,
                *play() {
                    moods.long = 'calm';
                    moods.na = 'smirk';
                    yield* t.wait(0.6);
                    if (!t.game.notes) {
                        yield* t.say([said.halves]);
                        yield* t.say([said.hear]);
                        yield* t.say([said.counter]);
                    }
                    t.hint = hints.note;
                    while (t.game.notes < notes.length) {
                        const mine = notes[t.game.notes];
                        note = mine;
                        taken = undefined;
                        t.turn();
                        let misses = 0;
                        // The first one shows where to look.
                        if (!t.game.notes) t.mark = { ...AT.scarfAt, y: 1.9 };
                        for (;;) {
                            yield* t.frames(() => !!taken);
                            const item = taken!;
                            taken = undefined;
                            const right = item === mine.item;
                            t.judge({
                                task: mine.id,
                                right,
                                said: mine.text.en,
                                meaning: right ? mine.text.vi : undefined,
                                reason: right ? mine.reason : mine.wrong[item]!,
                            });
                            if (right) break;
                            if (++misses > 1)
                                t.mark = {
                                    ...AT[`${mine.item}At`],
                                    y: 1.9,
                                };
                        }
                        note = undefined;
                        t.mark = undefined;
                        spell({ ...AT[mine.item], y: 1.4 });
                        t.change({ notes: t.game.notes + 1 });
                        t.goal = notesGoal();
                        yield* t.wait(1.3);
                    }
                    yield* t.say([said.everybody]);
                },
            },
            {
                id: 'door',
                goal: way(0, 'Mở lối ra cho mọi người', 'Open the ways out'),
                from: AT.door,
                *play() {
                    set('door');
                    falls = true;
                    t.sky = SKY.dim;
                    t.effect('rumble');
                    emit({ type: 'shake' });
                    shakes = 1.4;
                    yield* t.wait(0.7);
                    yield* t.say([said.roof], {
                        from: { ...AT.nga, y: 1.8 },
                    });
                    yield* t.say([said.stuck], { free: true });
                    yield* t.reach({
                        kind: 'phuc',
                        ...AT.door,
                        y: 1.9,
                        over: 0.5,
                        word: { en: 'Help him', vi: 'Giúp bác Phúc' },
                        tells: true,
                    });
                    // From inside, so you see his face
                    t.shot = still([46.5, 2.9, -10.6], [45, 0.75, -5]);
                    yield* open('G1', () => {
                        want.board = DOOR.open;
                        spell({ ...AT.phuc, y: 1.5 }, 'blue');
                    });
                    moods.phuc = 'happy';
                    yield* t.say([said.cake]);
                    t.shot = undefined;
                    people.put('phuc', { ...AT.phuc, z: -4.6, face: 0 });
                    people.send('phuc', { x: 40.6, z: 1.9 }, 2.6);
                    runToGate('door');
                    people.send('long', { x: 44.9, z: -3.4 }, 3);
                    people.send('na', { x: 44.4, z: -3.2 }, 3.4);
                    yield* t.wait(0.5);
                },
            },
            {
                id: 'roof',
                goal: way(
                    1,
                    'Mái thấp lắm rồi: nâng mái lên',
                    'Get the roof up',
                ),
                from: { x: 44.9, z: -4 },
                *play() {
                    people.send('na', { x: 40.9, z: -1.1 }, 3.4);
                    keepRoof();
                    high = Math.min(high, 2.5);
                    yield* t.say([said.low], { free: true });
                    yield* t.reach({
                        kind: 'nga',
                        ...AT.nga,
                        y: 1.9,
                        over: 0.5,
                        word: { en: 'Help Mrs. Nga', vi: 'Giúp cô Nga' },
                        tells: true,
                    });
                    yield* open('G2', () => {
                        raise(1.5);
                        wait = AGAIN;
                        spell({ ...AT.roof, y: 2 }, 'yellow');
                    });
                    moods.nga = 'laugh';
                    runToGate('roof');
                    people.send('nga', { x: 27.6, z: 3.2 }, 3);
                    people.send('na', AT.naLight, 3.6);
                    people.leave('long');
                    yield* t.wait(0.4);
                },
            },
            {
                id: 'light',
                goal: way(2, 'Thắp sáng cho người bị lạc', 'Give them light'),
                from: AT.roof,
                *play() {
                    keepRoof();
                    yield* t.say([said.dark], { free: true });
                    yield* t.reach({
                        kind: 'light',
                        ...AT.light,
                        y: 1.6,
                        over: 0.4,
                        word: { en: 'Help them', vi: 'Giúp họ' },
                        tells: true,
                    });
                    yield* open('G3', () => {
                        want.lamps = 1;
                        t.sky = undefined;
                        spell({ ...AT.light, y: 2 }, 'blue');
                    });
                    yield* t.say([said.see]);
                    runToGate('light');
                    people.send('na', AT.naRope, 5);
                    people.leave('phuc');
                    yield* t.wait(0.3);
                },
            },
            {
                id: 'rope',
                goal: way(
                    3,
                    'Giúp họ leo ra cửa sổ',
                    'Help them out of the window',
                ),
                from: AT.light,
                *play() {
                    keepRoof();
                    people.put('na', AT.naRope);
                    yield* t.say([said.window], { free: true });
                    yield* t.reach({
                        kind: 'rope',
                        ...AT.rope,
                        y: 1.5,
                        over: 0.4,
                        word: { en: 'Look at the rope', vi: 'Xem sợi dây' },
                        tells: true,
                    });
                    t.shot = still(
                        [ROPE.x + 0.6, 2.5, -6.4],
                        [ROPE.x, 1.05, -13],
                    );
                    yield* open('G4', () => {
                        want.rope = 1;
                        spell({ x: ROPE.x, y: 1.5, z: ROPE.z + 0.2 }, 'yellow');
                    });
                    GROUPS.rope.forEach((id, i) =>
                        guests.send(
                            id,
                            [
                                { x: ROPE.x - 0.5 - i * 0.2, z: -11.9 },
                                { x: ROPE.x, z: -12.5 },
                                { x: ROPE.x, z: -12.5, y: 1.35 },
                                { x: WINDOW.x, z: -13.9, y: 1.35 },
                            ],
                            'cheers',
                            2.3 - i * 0.45,
                        ),
                    );
                    t.lock(true);
                    yield* t.wait(2.6);
                    t.lock(false);
                    t.shot = undefined;
                    people.send('na', AT.naGate, 6);
                },
            },
            {
                id: 'gate',
                goal: way(4, 'Mở cổng cho mọi người', 'Open the gate'),
                from: AT.rope,
                *play() {
                    keepRoof();
                    people.put('na', { ...AT.naGate, face: 0 });
                    people.put('phuc', { x: 10.4, z: 11.6, face: 0.6 });
                    people.put('nga', { x: 16, z: 12.3 });
                    people.put('long', { x: 15.4, z: 11.2, face: 0 });
                    yield* t.say([said.gate], { free: true });
                    yield* t.reach({
                        kind: 'gate',
                        ...AT.gate,
                        y: 1.9,
                        over: 0.4,
                        word: { en: 'Help Na', vi: 'Giúp Na' },
                        tells: true,
                    });
                    yield* open('G5', () => {
                        want.na = 1.75;
                        spell({ ...AT.naGate, y: 1.6 }, 'blue');
                    });
                    yield* t.wait(0.9);
                    want.gate = 1;
                    t.effect('unlock');
                    yield* t.wait(0.4);
                    moods.na = 'proud';
                    for (const { id } of guests.all)
                        guests.send(
                            id,
                            [
                                { x: 12.2 + (id % 3) * 1.1, z: 13.2 },
                                { x: 12.2 + (id % 3) * 1.1, z: 15.5 },
                                { x: 8 + id * 1.6, z: 19 },
                            ],
                            'cheers',
                            4,
                        );
                    yield* t.say([said.open]);
                    people.send('phuc', { x: 12.6, z: 16 }, 3);
                    people.send('nga', { x: 14.6, z: 16 }, 3);
                    yield* t.wait(1.2);
                },
            },
            {
                id: 'long',
                goal: {
                    vi: 'Ra hết rồi. Nghe chú Long nói',
                    en: 'Everybody is out. Listen to Mr. Long',
                },
                from: AT.yard,
                *play() {
                    falls = false;
                    yield* t.cut(() => {
                        yard();
                        high = 3;
                        walk.put(AT.yard, 0.4);
                        t.shot = YARD_SHOT;
                    });
                    t.lock(true);
                    // And then it lies on the ground, with nobody under it.
                    t.effect('rumble');
                    for (let time = 0; time < 1;) {
                        time += (yield).dt;
                        high = 3 - Math.min(1, time) ** 2 * 2.05;
                        shakes = 1;
                    }
                    t.effect('thump');
                    emit({ type: 'shake' });
                    yield* t.wait(0.9);
                    yield* t.say([said.me]);
                    yield* t.say([said.apples]);
                    yield* t.say([said.ashamed]);
                    moods.nga = 'laugh';
                    yield* t.say([said.good]);
                    moods.long = 'calm';
                    yield* t.say([said.box]);
                    paper = true;
                    t.turn();
                    yield* t.frames(() => !paper);
                    t.turn();
                    t.lock(false);
                },
            },
            {
                id: 'notice',
                goal: {
                    vi: 'Dán một lời nhắn lên cổng chợ',
                    en: 'Put a note on the gate',
                },
                from: AT.yard,
                *play() {
                    want.gate = 0;
                    moods.nga = 'busy';
                    yield* t.say([said.customers], { free: true });
                    yield* t.reach({
                        kind: 'notice',
                        ...AT.notice,
                        y: 1.5,
                        over: 0.4,
                        word: { en: 'Write the note', vi: 'Làm tờ giấy' },
                        tells: true,
                    });
                    puts = 1;
                    yield* t.ask(tasks.notice, {
                        after: ({ right, said: words }) => {
                            if (right) posted = words;
                            else t.effect('hiccup');
                        },
                    });
                    t.effect('stick');
                    yield* t.wait(1.6);
                    puts = 2;
                    t.turn();
                },
            },
            {
                id: 'hook',
                goal: {
                    vi: 'Tìm giấy để viết cho xưởng',
                    en: 'Find paper to write to the factory',
                },
                from: AT.notice,
                *play() {
                    puts = 2;
                    want.gate = now.gate = 0;
                    t.shot = YARD_SHOT;
                    yield* t.say([said.write]);
                    yield* t.say([said.book]);
                    t.shot = undefined;
                    yield* t.reach({
                        kind: 'book',
                        ...AT.bookAt,
                        y: 1.3,
                        over: 0.4,
                        word: { en: 'Open the book', vi: 'Mở cuốn sổ' },
                        tells: true,
                    });
                    t.lock(true);
                    book = 1;
                    t.effect('pages');
                    yield* t.wait(0.7);
                    people.put('nga', { ...AT.yardNga, face: 3 });
                    moods.nga = 'surprised';
                    moods.na = 'panic';
                    moods.long = 'wary';
                    moods.phuc = 'panic';
                    t.shot = PAGE_SHOT;
                    t.sky = SKY.dusk;
                    page = 0;
                    t.effect('whoosh');
                    yield* t.wait(3.2);
                    yield* t.say([said.nobody]);
                    t.lock(false);
                },
            },
        ];
    }

    /* From a reload on: what earlier stages have left behind */
    set(saved.at === '' ? 'notes' : saved.at);
    if (saved.at !== '' && saved.at !== 'notes') falls = true;
    if (['long', 'notice', 'hook', 'done'].includes(saved.at)) falls = false;
    t.begin();
    if (t.game.at === 'done') {
        page = 9;
        book = 1;
        puts = 2;
        want.gate = now.gate = 0;
        moods.nga = 'surprised';
        moods.na = 'panic';
        walk.put(AT.bookAt, 0);
        t.shot = PAGE_SHOT;
        t.sky = SKY.dusk;
    }

    return extend(tale, {
        people,
        guests,
        get high() {
            return high;
        },
        /** Nothing while it cannot fall on you. */
        get roof() {
            return t.is('notes') ? undefined : high;
        },
        get falls() {
            return falls;
        },
        get shakes() {
            return shakes;
        },
        get now() {
            return now;
        },
        get lamps() {
            return flicker > 0 ? 0.1 + Math.random() * 0.9 : now.lamps;
        },
        step(keys: Parameters<typeof tale.step>[0], dt: number) {
            flicker = Math.max(0, flicker - dt);
            tale.step(keys, dt);
        },
        /** Seconds until you may say it again. Nothing: you have not said it yet. */
        get again() {
            return falls ? wait : undefined;
        },
        /** The sentence of the roof once more, without putting it together. */
        raise() {
            if (!falls || wait !== 0 || t.task || t.still || carrot) return;
            wait = AGAIN;
            raise(ROOF.raised);
            spell({ x: you.x, y: you.y + 1.4, z: you.z }, 'yellow');
            t.call([
                { who: 'bu', en: 'The roof is too low.', vi: tasks.G2.meaning },
            ]);
            t.turn();
        },
        get carrot() {
            return carrot;
        },
        get drop() {
            return drop;
        },
        get glows() {
            return glows;
        },
        get wrongs() {
            return wrongs;
        },
        get magic() {
            return magic;
        },
        get note() {
            return note;
        },
        get paper() {
            return paper;
        },
        close() {
            paper = false;
        },
        get posted() {
            return posted;
        },
        /** 1: you hold the note. 2: it is on the gate. */
        get puts() {
            return puts;
        },
        get book() {
            return book;
        },
        /** Seconds since the page came out of the book. */
        get page() {
            return page;
        },
        get pose() {
            return glows
                ? {
                      shows: {
                          x: you.x + Math.sin(VIEW.yaw) * 2,
                          z: you.z + Math.cos(VIEW.yaw) * 2,
                      },
                  }
                : undefined;
        },
        /** To understand the note is the puzzle. */
        hidesMeaning: (line: Line) => !!note && line.en === note.text.en,
        probe: () => ({
            ...tale.probe(),
            high,
            note: note && { item: note.item, at: AT[`${note.item}At`] },
            paper,
            carrot: !!carrot,
            drop,
            again: wait,
            solid: solids(),
        }),
    });
}
export type FallingRun = ReturnType<typeof createRun>;
