/** What happens in chapter 3. Knows nothing of drawing, sound or React. */
import type { Box } from '@/features/town/engine/walk';
import type { Line, Text } from '../../../data/types';
import type { Shot } from '../../../street/chapter';
import { VIEW } from '../../../street/engine/view';
import { createStore } from '../../../street/logic/save';
import { angle, away, within, type Spot } from '../../../street/logic/spot';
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
import {
    AT,
    GAP,
    heightAt,
    map,
    MUSHROOM,
    POTS,
    SPOON,
    STAIRS,
    TABLE,
    WAYS,
    type Pot,
} from './map';
import {
    CARDS,
    hints,
    said,
    tasks,
    turnings,
    type Turning,
    type TurningId,
} from './talk';

export type Tiny = Saved & {
    /** Which of the three postcards. */
    card?: number;
};
export const fresh = (): Tiny => freshTale();
export const store = createStore(fresh, 'giant-market/play-3');

export type Event = TaleEvent | { type: 'shake' };

/** As big as the hen is for somebody this small, in metres. */
export const HEN = 4.8;
/** How fast she is. Bu runs at 4.9. */
const FAST = 5.3;
const QUEST = {
    en: 'Get back to your own size',
    vi: 'Tìm tiệm may để lớn trở lại',
};
/** Seconds you may think at a turning before she comes nearer. */
const PATIENCE = 14;
type Hen = Spot & {
    face: number;
    stride?: number;
    pecks: number;
    size: number;
};
/** Where somebody calls from who is as big as a hill. */
const above = ({ x, z }: Spot) => ({ x: x - 2.5, z: z - 2, y: 4.5 });
const still = (from: [number, number, number], at: [number, number, number]) =>
    ({
        still: {
            from: { x: from[0], y: from[1], z: from[2] },
            at: { x: at[0], y: at[1], z: at[2] },
        },
    }) satisfies Shot;

export function createRun(
    saved: Tiny,
    emit: (event: Event) => void,
    calm = false,
) {
    /* What the wand has changed */
    const high = {
        table: TABLE.high as number,
        mushroom: MUSHROOM.low as number,
    };
    const want = { ...high };
    let spoon: number = SPOON.short;
    let spoonWant: number = SPOON.short;
    /** How much of the near tile has broken off, from 0 to 1. */
    let wider = 0;

    const people = createCrowd({
        na: { x: AT.start.x + 1, z: AT.start.z - 0.5, face: 0.4 },
    });
    const { moods } = people;
    moods.na = 'proud';
    /** Where Bu has been: Na runs there too. */
    let trail: (Spot & { y: number; air: number })[] = [];
    let follows = true;
    /** Both on top of the mushroom. */
    let perched = false;

    let hen: Hen | undefined = {
        ...AT.hen,
        face: 0.9,
        pecks: 1,
        size: HEN,
    };
    let henWant = HEN;
    /** She sits on both of you. */
    let sits = false;
    let turning: Turning | undefined;
    let picked: string | undefined;
    let hidden = false;
    /** Seconds the last wrong word still bubbles, and the magic still glitters. */
    let bubbles = 9;
    let magic: { x: number; y: number; z: number; since: number } | undefined;
    /** Seconds you still stand under the low roof. */
    let attic = 0;
    let cards = false;
    let posted: string | undefined;
    let broken = false;
    let roof: number | undefined;
    let shakes = 0;

    const ground = heightAt(() => high);
    const tale: TaleRun<Tiny> = createTale<Tiny>(stages, {
        map: { ...map, place: { ...map.place, groundAt: ground } },
        emit,
        saved,
        save: store.save,
        quest: QUEST,
        solids,
        offers,
        tick,
    });
    const { tale: t, walk } = tale;
    const { you } = walk;

    function solids(): Box[] {
        const list: Box[] = [];
        const { z, wide } = SPOON;
        const bridge = spoonWant === SPOON.long;
        const [near, far] = [GAP.x0 - 0.05, GAP.x1 + 0.05];
        if (bridge)
            // Only over the spoon
            list.push(
                [near, far, -7, z - wide / 2, 1],
                [near, far, z + wide / 2, 7, 1],
            );
        else list.push([near, far, -7, 7, 1]);
        if (you.y < 0.6) {
            const { x, z: mz, r } = MUSHROOM;
            list.push([
                x - r * 0.8,
                x + r * 0.8,
                mz - r * 0.8,
                mz + r * 0.8,
                2,
            ]);
        }
        return [...list, ...people.solids(you)];
    }
    function* offers(): Generator<Offer> {
        if (turning !== turnings.teapot) return;
        for (const [id, { x, z }] of Object.entries(POTS))
            yield {
                kind: 'pot',
                id,
                x: x - 1.9,
                z,
                y: 1.5,
                over: 0.5,
                word: { en: 'Hide in here', vi: 'Trốn vào đây' },
                tells: true,
                act: () => {
                    picked = id;
                },
            };
    }

    const nearer = (from: number, to: number, dt: number, speed: number) =>
        calm || Math.abs(to - from) < 0.01
            ? to
            : from + (to - from) * Math.min(1, dt * speed);
    function tick({ dt }: Frame) {
        people.step(you, dt);
        for (const key of ['table', 'mushroom'] as const)
            high[key] = nearer(high[key], want[key], dt, 3);
        spoon = nearer(spoon, spoonWant, dt, 4);
        if (wider > 0) wider = Math.min(1, wider + dt * 2);
        if (hen) hen.size = nearer(hen.size, henWant, dt, 3);
        if (magic) magic.since += dt;
        bubbles += dt;
        shakes = Math.max(0, shakes - dt);
        if (attic > 0 && (attic -= dt) <= 0) {
            emit({ type: 'cut' });
            atDesk();
        }
        follow();
    }
    /** Na runs where Bu has run, a step behind. */
    function follow() {
        const na = people.at('na');
        if (!follows || !na) return;
        if (perched) {
            // Close together: there is little room on a mushroom.
            Object.assign(na, {
                x: you.x - 0.62,
                z: you.z - 0.2,
                y: you.y,
                air: 0,
                pace: 0,
                run: false,
                face: 1.2,
            });
            people.keep('na');
            trail = [];
            return;
        }
        const last = trail.at(-1);
        if (
            !last ||
            Math.hypot(last.x - you.x, last.z - you.z) > 0.06 ||
            Math.abs(last.y - you.y) > 0.05
        )
            trail.push({ x: you.x, z: you.z, y: you.y, air: you.air });
        const from = { x: na.x, z: na.z };
        while (trail.length > 1 && away(trail[0], you) > 0.95)
            Object.assign(na, trail.shift());
        if (trail.length > 300) trail = trail.slice(-60);
        const moved = away(na, from);
        if (moved > 0.001) na.face = angle(from, na);
        else if (away(na, you) > 0.2) na.face = angle(na, you);
        na.stride += moved * 3.4;
        na.pace = Math.min(1, na.pace * 0.8 + moved * 6);
        na.run = moved > 0.06;
        people.keep('na');
    }
    /** Both of you stand there at once. */
    function put(to: Spot, face = you.face, na?: Spot) {
        walk.put(to, face);
        const beside = na ?? { x: to.x - 0.85, z: to.z - 0.35 };
        people.put('na', {
            ...beside,
            y: ground(beside.x, beside.z),
            face: na ? 0.2 : face,
        });
        trail = [];
    }
    const spell = (at: Spot & { y: number }) => {
        magic = { ...at, since: 0 };
        t.effect('sparkle', at);
    };
    const puzzled = (shows?: string) => {
        if (shows !== 'bubbles') return;
        bubbles = 0;
        t.effect('hiccup');
    };

    /* The hen */

    /** One step of hers. True when her beak is there. */
    function runs(to: Spot, speed: number, dt: number, near = 0.1): boolean {
        if (!hen) return true;
        const far = away(hen, to);
        if (far <= near) {
            hen.stride = undefined;
            return true;
        }
        const reach = Math.min(far - near, speed * dt);
        hen.face = angle(hen, to);
        hen.x += Math.sin(hen.face) * reach;
        hen.z += Math.cos(hen.face) * reach;
        hen.stride = speed > 0.1 ? (hen.stride ?? 0) + reach * 1.6 : undefined;
        return false;
    }
    /** She has got you: a soft peck, and into the nest. It does not hurt. */
    function* caught(nest: Spot): Beat {
        t.lock(true);
        const before = turning;
        turning = undefined;
        t.mark = undefined;
        t.turn();
        for (let left = 2.5; left > 0;) {
            const { dt } = yield;
            left -= dt;
            if (runs(you, 9, dt, 1.9)) break;
        }
        if (hen) {
            hen.face = angle(hen, you);
            hen.stride = undefined;
            for (let time = 0; time < 0.55;) {
                time += (yield).dt;
                hen.pecks = Math.sin(Math.min(1, time / 0.55) * Math.PI);
            }
            hen.pecks = 0;
        }
        t.effect('cluck');
        moods.na = 'panic';
        yield* t.fly([{ x: you.x, z: you.z, y: you.y + 2.3 }], {
            seconds: 0.45,
        });
        yield* t.cut(() => {
            put(nest, 1.2);
            if (hen)
                Object.assign(hen, {
                    x: nest.x - 2.3,
                    z: nest.z - 1.1,
                    face: 1.1,
                    pecks: 0.5,
                    stride: undefined,
                });
        });
        t.effect('cluck');
        yield* t.say([said.nest]);
        for (let left = 1; left > 0;) {
            const { dt } = yield;
            left -= dt;
            runs({ x: nest.x - 7, z: nest.z - 1 }, 6, dt);
        }
        if (hen) hen.pecks = 0;
        t.lock(false);
        turning = before;
        picked = undefined;
        t.turn();
    }
    /** One turning: Na calls, the hen comes, you choose. Ends when you are through. */
    function* chased(
        id: TurningId,
        {
            nest,
            stop,
            mark,
        }: {
            nest: Spot;
            /** She waits there while you choose, so you have time to read. */
            stop: number;
            /** Where the right way begins. */
            mark: Spot & { y: number };
        },
    ): Beat {
        const now: Turning = turnings[id];
        let misses = 0;
        let waits = 0;
        let calls = 0;
        picked = undefined;
        turning = now;
        // Far enough away to see all the ways
        t.shot = { zoom: id === 'path' ? 1.35 : 1.6 };
        moods.na = 'panic';
        t.hint = hints.run;
        // The first one shows where to go.
        if (id === 'path') t.mark = mark;
        t.turn();
        for (;;) {
            const { dt } = yield;
            calls -= dt;
            if (calls <= 0 && !t.talking) {
                t.call([now.call]);
                calls = 8;
            }
            const way =
                picked ??
                (id === 'teapot'
                    ? undefined
                    : Object.keys(now.wrong)
                          .concat(now.right)
                          .find((name) => within(WAYS[name], you)));
            if (way === now.right) break;
            let got = false;
            if (!way && hen) {
                const far = away(hen, you);
                waits += dt;
                const limit = Math.min(stop, you.x - 1);
                const patient = !t.timed || waits < PATIENCE;
                const speed =
                    hen.x >= limit
                        ? 0
                        : far > 6.5
                          ? FAST
                          : patient
                            ? far > 4.6
                                ? 2.6
                                : 0
                            : 2;
                runs({ x: Math.min(you.x, limit), z: you.z }, speed, dt, 0.3);
                hen.face = angle(hen, you);
                got = far < 1.9 && t.timed;
            }
            if (!way && !got) continue;
            if (way) {
                misses++;
                const { said: name, reason } = now.wrong[way];
                t.judge({ task: id, right: false, said: name, reason });
            }
            yield* caught(nest);
            waits = 0;
            calls = 0;
            if (misses > 1 || id === 'path') t.mark = mark;
        }
        turning = undefined;
        t.shot = undefined;
        t.mark = undefined;
        t.judge({ task: id, right: true, said: now.took, reason: now.reason });
        t.turn();
    }
    /** She is behind you, this far. */
    const behind = (spot: Spot, far = 6) => {
        henWant = HEN;
        hen = {
            x: spot.x - far,
            z: spot.z - 1,
            face: 1.5,
            pecks: 0,
            size: HEN,
        };
    };

    /* The places that are only for looking */

    function atDesk() {
        hen = undefined;
        follows = false;
        attic = 0;
        put(AT.desk, 0.3, AT.deskNa);
        moods.na = 'proud';
        moods.long = 'shy';
        people.put('long', { ...AT.deskLong, face: 0 });
        t.shot = still([AT.desk.x + 2.6, 2.7, 12.4], [AT.desk.x + 0.6, 1.5, 0]);
    }
    function atAttic() {
        attic = 4.5;
        emit({ type: 'cut' });
        put(AT.attic, 0.2, AT.atticNa);
        people.leave('long');
        moods.na = 'panic';
        shakes = 0.6;
        t.effect('bump');
        t.shot = still(
            [AT.attic.x + 1.6, 1.5, 6.6],
            [AT.attic.x + 0.6, 0.35, 0],
        );
    }
    const CLOSE: Shot = { zoom: 0.62 };
    /** Inside the shop and low, so that you see the roof come. */
    const HOOK = still([45.9, 0.9, -3.9], [46.2, 1.9, -9]);
    function atShop() {
        follows = false;
        attic = 0;
        put(AT.shop, 0.6, AT.shopNa);
        moods.na = 'proud';
        moods.long = 'shy';
        people.put('long', { ...AT.shopLong, face: 0 });
        henWant = 0.85;
        hen = { ...AT.shopHen, face: -0.9, pecks: 0, size: 0.85 };
        t.shot = CLOSE;
    }

    /* The tale */

    const step = (n: number, vi: string, en: string): Text => ({
        vi: `${vi} · ${n}/3`,
        en: `${en} · ${n}/3`,
    });
    function stages(): readonly Stage[] {
        return [
            {
                id: 'cross',
                goal: {
                    en: 'Cross the floor of the market: get over the gap',
                    vi: 'Băng qua sàn chợ: vượt qua khe gạch',
                },
                from: AT.start,
                *play() {
                    put(AT.start, 0.9);
                    t.shot = still(
                        [AT.start.x - 2.6, 1.3, AT.start.z + 4.6],
                        [AT.start.x + 2.2, 1.7, AT.start.z - 3],
                    );
                    moods.na = 'panic';
                    yield* t.wait(0.8);
                    t.effect('cluck');
                    yield* t.say([said.hen]);
                    // She has not seen you yet.
                    for (let left = 2; left > 0;) {
                        const { dt } = yield;
                        left -= dt;
                        runs({ x: AT.hen.x + 3, z: -24 }, 7, dt);
                    }
                    hen = undefined;
                    t.shot = undefined;
                    moods.na = 'proud';
                    yield* t.say([said.plan, said.weaker]);
                    t.hint = hints.spoon;
                    yield* t.reach(
                        {
                            kind: 'spoon',
                            ...AT.spoon,
                            y: 0.7,
                            over: 0.4,
                            word: {
                                en: 'Look at the spoon',
                                vi: 'Xem cái thìa',
                            },
                            tells: true,
                        },
                        { x: SPOON.x + 1.4, z: SPOON.z, y: 0.7 },
                    );
                    you.face = 1.5;
                    t.shot = still(
                        [GAP.x0 + 1.9, 4.6, SPOON.z + 7],
                        [GAP.x0 + 0.6, 0.2, SPOON.z],
                    );
                    yield* t.say([said.gap]);
                    yield* t.ask(tasks.G1, {
                        after: ({ right, shows }) => {
                            puzzled(shows);
                            if (shows === 'wider') {
                                wider = Math.max(wider, 0.01);
                                shakes = 0.6;
                                t.effect('crumble');
                                emit({ type: 'shake' });
                            }
                            if (!right) return;
                            wider = 0;
                            spoonWant = SPOON.long;
                            spell({ x: GAP.x0 + 1, y: 0.2, z: SPOON.z });
                        },
                    });
                    yield* t.wait(0.5);
                    t.shot = undefined;
                    t.goal = {
                        en: 'Walk over the spoon',
                        vi: 'Đi qua cầu bằng thìa',
                    };
                    t.mark = { ...AT.bridge, y: 0.8 };
                    yield* t.frames(() => you.x > GAP.x1 + 0.6);
                },
            },
            {
                id: 'table',
                goal: {
                    en: 'Get on the table and go across',
                    vi: 'Lên mặt bàn để đi qua đám thùng',
                },
                from: AT.bridge,
                *play() {
                    spoon = spoonWant = SPOON.long;
                    yield* t.say([said.climb], { free: true });
                    yield* t.reach(
                        {
                            kind: 'mushroom',
                            ...AT.mushroom,
                            y: 1.9,
                            over: 0.4,
                            word: { en: 'Climb up', vi: 'Trèo lên nấm' },
                            tells: true,
                        },
                        { x: MUSHROOM.x, z: MUSHROOM.z, y: 2 },
                    );
                    // Nobody falls off the mushroom.
                    t.lock(true);
                    yield* t.fly(
                        [{ x: MUSHROOM.x, z: MUSHROOM.z, y: MUSHROOM.low }],
                        { seconds: 0.5, high: 0.7 },
                    );
                    perched = true;
                    t.shot = still(
                        [MUSHROOM.x + 3.4, 5.4, MUSHROOM.z + 10.5],
                        [MUSHROOM.x + 1.6, 2.2, MUSHROOM.z],
                    );
                    you.face = 1.5;
                    let lower = false;
                    yield* t.ask(tasks.G2, {
                        after: ({ right, said: words, shows }) => {
                            puzzled(shows);
                            if (!right) return;
                            lower = words.startsWith('Make the table');
                            if (lower) want.table = MUSHROOM.low;
                            else want.mushroom = TABLE.high;
                            spell({
                                x: lower ? TABLE.area[0] + 1 : MUSHROOM.x,
                                y: 2,
                                z: MUSHROOM.z,
                            });
                        },
                    });
                    if (lower)
                        yield* t.say([said.myTable], { from: above(you) });
                    yield* t.wait(0.8);
                    perched = false;
                    yield* t.fly([{ ...AT.tableWest, y: want.table }], {
                        seconds: 0.55,
                        high: 0.6,
                    });
                    t.lock(false);
                    t.shot = undefined;
                    t.goal = {
                        en: 'Go to the other end of the table',
                        vi: 'Đi tới đầu bàn bên kia',
                    };
                    t.mark = { ...AT.tableEast, y: want.table + 0.7 };
                    yield* t.frames(() => away(you, AT.tableEast) < 1.3);
                },
            },
            {
                id: 'path',
                goal: step(
                    0,
                    'Con gà thấy rồi. Chạy!',
                    'The hen has seen you. Run!',
                ),
                from: AT.tableEast,
                *play() {
                    // Her head comes up over the edge.
                    henWant = HEN;
                    hen = {
                        x: AT.tableEast.x + 4.6,
                        z: AT.tableEast.z - 1,
                        face: -1.4,
                        pecks: 0,
                        size: HEN,
                    };
                    t.effect('cluck');
                    moods.na = 'panic';
                    you.face = 1.4;
                    t.shot = still(
                        [AT.tableEast.x + 1.4, high.table + 2.3, 7],
                        [AT.tableEast.x + 1.6, high.table + 0.4, -2.6],
                    );
                    t.lock(true);
                    yield* t.wait(0.7);
                    yield* t.say([said.food]);
                    for (let time = 0; time < 0.5;) {
                        time += (yield).dt;
                        if (hen)
                            hen.pecks = Math.sin((time / 0.5) * 3.14) * 0.6;
                    }
                    t.lock(false);
                    yield* t.fly(
                        [
                            {
                                x: AT.nests.path.x + 1.6,
                                z: AT.nests.path.z + 0.6,
                                y: 0,
                            },
                        ],
                        { seconds: 0.8, high: 1.5 },
                    );
                    t.shot = undefined;
                    want.table = high.table = TABLE.high;
                    behind(AT.nests.path, 4.5);
                    t.call([said.faster]);
                    yield* t.wait(1.2);
                    yield* chased('path', {
                        nest: AT.nests.path,
                        stop: AT.nests.path.x + 3.4,
                        mark: { x: AT.nests.path.x + 5.6, z: -0.45, y: 1.1 },
                    });
                },
            },
            {
                id: 'teapot',
                goal: step(1, 'Trốn con gà mái', 'Hide from the hen'),
                from: AT.nests.teapot,
                *play() {
                    if (!hen || hen.x > AT.nests.teapot.x)
                        behind(AT.nests.teapot, 5.5);
                    // She was stuck, and comes over the boxes now.
                    if (hen && hen.x < AT.nests.teapot.x - 3) {
                        yield* t.frames(() => you.x > AT.nests.teapot.x - 1.6);
                        behind(AT.nests.teapot, 4.6);
                        t.effect('cluck');
                    }
                    const pot = POTS.pot15;
                    yield* chased('teapot', {
                        nest: AT.nests.teapot,
                        stop: AT.nests.teapot.x + 2.4,
                        mark: { x: pot.x - 1.9, z: pot.z, y: 1.6 },
                    });
                    // In, and very quiet
                    hidden = true;
                    yield* t.fly([{ x: pot.x, z: pot.z, y: 0.3 }], {
                        seconds: 0.45,
                        high: 0.9,
                    });
                    t.lock(true);
                    for (let left = 2.6; left > 0;) {
                        const { dt } = yield;
                        left -= dt;
                        if (runs({ x: pot.x - 3, z: pot.z - 1 }, 5, dt) && hen)
                            hen.pecks = Math.max(0, Math.sin(left * 5) * 0.5);
                    }
                    t.effect('cluck');
                    t.lock(false);
                    hidden = false;
                    yield* t.fly([{ ...AT.behindPot, y: 0 }], {
                        seconds: 0.5,
                        high: 0.8,
                    });
                },
            },
            {
                id: 'stairs',
                goal: step(2, 'Chạy lên cầu thang', 'Run up the stairs'),
                from: AT.nests.stairs,
                *play() {
                    behind(AT.nests.stairs, 5);
                    yield* chased('stairs', {
                        nest: AT.nests.stairs,
                        stop: AT.nests.stairs.x + 1,
                        mark: { x: STAIRS.blue.x0 + 0.4, z: -4, y: 1.4 },
                    });
                },
            },
            {
                id: 'corner',
                goal: {
                    en: 'No way out! Make the hen small',
                    vi: 'Bị dồn vào góc rồi! Làm con gà nhỏ lại',
                },
                from: AT.corner,
                *play() {
                    yield* t.go(AT.corner, 3.5);
                    t.lock(true);
                    hen = {
                        x: AT.corner.x - 6.4,
                        z: AT.corner.z - 0.6,
                        face: 1.5,
                        pecks: 0,
                        size: HEN,
                    };
                    henWant = HEN;
                    moods.na = 'panic';
                    t.effect('cluck');
                    you.face = -1.3;
                    for (let left = 1.3; left > 0;) {
                        const { dt } = yield;
                        left -= dt;
                        runs(
                            { x: AT.corner.x - 2.9, z: AT.corner.z - 0.6 },
                            3.6,
                            dt,
                        );
                    }
                    if (hen) hen.stride = undefined;
                    t.lock(false);
                    const shot = still(
                        [AT.corner.x + 1.2, 6.4, 11.4],
                        [AT.corner.x - 0.4, 3.6, AT.corner.z - 0.6],
                    );
                    t.shot = shot;
                    yield* t.ask(tasks.G3, {
                        late() {
                            sits = true;
                            if (hen)
                                Object.assign(hen, {
                                    x: you.x - 0.2,
                                    z: you.z - 0.1,
                                    face: 0.2,
                                });
                            t.effect('cluck');
                            t.call([said.warm]);
                        },
                        after: ({ right, shows }) => {
                            puzzled(shows);
                            if (!right) return;
                            henWant = 0.85;
                            if (sits && hen)
                                Object.assign(hen, {
                                    x: AT.corner.x - 1.5,
                                    z: AT.corner.z + 0.2,
                                    face: 1.3,
                                });
                            sits = false;
                            if (hen) spell({ x: hen.x, y: 3, z: hen.z });
                        },
                    });
                    yield* t.wait(0.6);
                    moods.na = 'proud';
                    t.effect('chirp');
                    yield* t.say([said.cute]);
                    yield* t.say([said.seen], { from: above(you) });
                    t.shot = undefined;
                    t.goal = {
                        en: 'Go under the door of the clothes shop',
                        vi: 'Chui qua khe cửa vào tiệm quần áo',
                    };
                    yield* t.say([said.door], { free: true });
                    yield* t.reach({
                        kind: 'door',
                        ...AT.door,
                        y: 3.5,
                        over: 0.4,
                        word: { en: 'Go in', vi: 'Chui vào' },
                        tells: true,
                    });
                },
            },
            {
                id: 'tailor',
                goal: {
                    en: 'Get back to your own size',
                    vi: 'Xin cây đũa cho trở lại cỡ cũ',
                },
                from: AT.desk,
                *play() {
                    yield* t.cut(atDesk);
                    yield* t.wait(0.7);
                    yield* t.say([said.buttons]);
                    yield* t.ask(tasks.G4, {
                        after: ({ right, shows }) => {
                            if (shows === 'attic') atAttic();
                            if (right)
                                spell({ x: AT.desk.x + 0.5, y: 0.6, z: 1 });
                        },
                    });
                    yield* t.wait(0.5);
                    yield* t.cut(atShop);
                    yield* t.wait(0.5);
                    yield* t.say([said.better]);
                },
            },
            {
                id: 'card',
                goal: {
                    en: 'Write a postcard for Na',
                    vi: 'Làm bưu thiếp cho bạn của Na',
                },
                from: AT.shop,
                *play() {
                    atShop();
                    yield* t.say([said.postcard], { to: AT.shopNa });
                    t.lock(true);
                    if (t.game.card === undefined) {
                        cards = true;
                        t.turn();
                        yield* t.frames(() => t.game.card !== undefined);
                        cards = false;
                        t.turn();
                    }
                    const task = CARDS[t.game.card ?? 0];
                    yield* t.ask(task, {
                        after: ({ right, said: words }) => {
                            if (right) posted = words;
                        },
                    });
                    t.effect('stick');
                    yield* t.say([said.sent]);
                    yield* t.wait(1);
                    posted = undefined;
                    t.turn();
                    t.lock(false);
                },
            },
            {
                id: 'hook',
                from: AT.shop,
                *play() {
                    atShop();
                    moods.na = 'panic';
                    moods.long = 'wary';
                    yield* t.say([said.him]);
                    yield* t.say([said.tired]);
                    yield* t.say([said.crack]);
                    broken = true;
                    moods.long = 'shy';
                    t.effect('snap');
                    yield* t.wait(1.1);
                    t.shot = HOOK;
                    roof = 5.6;
                    t.effect('rumble');
                    emit({ type: 'shake' });
                    for (let time = 0; time < 3.4;) {
                        time += (yield).dt;
                        roof = 5.6 - Math.min(1, time / 3.2) * 2.3;
                        shakes = 1;
                    }
                },
            },
        ];
    }

    /* From a reload on: what earlier stages have left behind */
    t.begin();
    const order = [
        'cross',
        'table',
        'path',
        'teapot',
        'stairs',
        'corner',
        'tailor',
        'card',
        'hook',
    ];
    const index = order.indexOf(t.game.at);
    if (index > 0) spoon = spoonWant = SPOON.long;
    if (index > 0 && index < 6) put(you, you.face);
    if (index === 1) hen = undefined;
    if (t.game.at === 'done') {
        atShop();
        broken = true;
        roof = 3.3;
        moods.na = 'panic';
        t.shot = HOOK;
    }

    return extend(tale, {
        people,
        get high() {
            return high;
        },
        get spoon() {
            return spoon;
        },
        get wider() {
            return wider;
        },
        get hen() {
            return hen;
        },
        get sits() {
            return sits;
        },
        /** What Na calls now. */
        get turning() {
            return turning;
        },
        get hidden() {
            return hidden;
        },
        get bubbles() {
            return bubbles;
        },
        get magic() {
            return magic;
        },
        get attic() {
            return attic;
        },
        get cards() {
            return cards;
        },
        /** One of the three postcards. */
        take(card: number) {
            if (cards && CARDS[card]) t.change({ card });
        },
        get posted() {
            return posted;
        },
        get broken() {
            return broken;
        },
        get roof() {
            return roof;
        },
        get shakes() {
            return shakes;
        },
        get pose() {
            return broken
                ? {
                      shows: {
                          x: you.x + Math.sin(VIEW.yaw) * 2,
                          z: you.z + Math.cos(VIEW.yaw) * 2,
                      },
                  }
                : undefined;
        },
        /** To understand her is the game. */
        hidesMeaning: (line: Line) => !!turning && line.en === turning.call.en,
        probe: () => ({
            ...tale.probe(),
            y: you.y,
            hen: hen && { x: hen.x, z: hen.z, size: hen.size },
            turning: turning && {
                right: turning.right,
                way: POTS[turning.right as Pot] ?? undefined,
            },
            cards,
            sits,
            solid: solids(),
        }),
    });
}
export type TinyRun = ReturnType<typeof createRun>;
