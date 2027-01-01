/** What happens in chapter 1. Knows nothing of drawing, sound or React. */
import type { Box } from '@/features/town/engine/walk';
import type { Text } from '../../../data/types';
import { VIEW } from '../../../street/engine/view';
import { angle, away, type Spot } from '../../../street/logic/spot';
import { createStore } from '../../../street/logic/save';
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
import { AT, BANANAS, BOWL, BOWL_R, IN_OVEN, map } from './map';
import { hints, LIST, RECIPE, said, tasks, type Row } from './talk';

export type Bakery = Saved & {
    /** How big the dough is: 1 is at the door. */
    dough: number;
};
export const fresh = (): Bakery => ({ ...freshTale(), dough: 0.34 });
export const store = createStore(fresh, 'giant-market/play-1');

/** What the wand has made. Only some of it is what you wanted. */
export type Made =
    | 'flower'
    | 'flour'
    | 'eggSoup'
    | 'eggs'
    | 'twoNecks'
    | 'milk'
    | 'saltQueue'
    | 'hiss'
    | 'bananaLump'
    | 'threeGarlics'
    | 'smoke';
export type Carried = 'flour' | 'eggs' | 'milk' | 'bananas';

export type Event =
    | TaleEvent
    /** The dough has grown after a wrong sentence, or is smaller after a right thing. */
    | { type: 'dough'; grows: boolean }
    | { type: 'burst' }
    | { type: 'baked' };

/** Seconds of walking until the dough is at the door, from nothing. */
const TO_DOOR = 230;
const STEP = { less: 0.13, more: 0.06 };
/** Its edge, in metres from the middle of the bowl. */
export const reachOf = (dough: number) => 1.5 + dough * 3.9;
const QUEST = {
    en: 'The dough must become a cake before it fills the market',
    vi: 'Khối bột phải thành bánh trước khi nó tràn khắp chợ',
};

const ROWS = RECIPE.rows.map(({ id }) => id);

export function createRun(
    saved: Bakery,
    emit: (event: Event) => void,
    calm = false,
) {
    const people = createCrowd({
        phuc: AT.phuc,
        long: AT.long,
        nga: AT.ngaWorks,
    });
    const { moods } = people;
    moods.phuc = 'panic';

    let dough = saved.dough;
    let carries: Carried | undefined;
    let made:
        { what: Made; at: Spot & { y: number }; since: number } | undefined;
    /** Everybody flies out of the door. */
    let side: Beat | undefined;
    let bowlZ = BOWL.z;
    let pushes = false;
    let bananas: 'none' | 'all' | 'three' | 'taken' = 'none';
    let garlic: { at: Spot; turn: number } | undefined;
    let slide = 0;
    let slid = -Infinity;
    let wand = false;
    let baked = false;

    const tale: TaleRun = createTale<Bakery>(stages, {
        map,
        emit,
        saved,
        save: (game) => store.save({ ...game, dough }),
        quest: QUEST,
        solids,
        tick,
        pace: () => (carries ? 0.92 : 1),
        // On a banana you go where you were going, only faster.
        steer: (keys) =>
            slide > 0
                ? {
                      ...keys,
                      x: Math.sin(you.face),
                      z: Math.cos(you.face),
                      run: true,
                      jump: false,
                  }
                : keys,
    });
    const { tale: t, walk } = tale;
    const { you } = walk;

    const inBowl = (row: Row) => t.passed(row);
    const filled = () => ROWS.filter(inBowl).length;
    const growing = () => t.passed('meet') && !t.passed('garlic');

    /* The dough */

    function swell(by: number) {
        dough = Math.max(0.05, Math.min(1, dough + by));
        emit({ type: 'dough', grows: by > 0 });
    }
    /** The nearest edge of the dough, for putting things in. */
    const edge = (kind: string, word: Text): Offer => ({
        kind,
        word,
        y: 1,
        over: 0.5,
        tells: true,
        get x() {
            return BOWL.x + Math.sin(angle(BOWL, you)) * (reachOf(dough) - 0.1);
        },
        get z() {
            return BOWL.z + Math.cos(angle(BOWL, you)) * (reachOf(dough) - 0.1);
        },
    });

    function* throwOut(): Beat {
        t.lock(true);
        emit({ type: 'burst' });
        t.call([said.door]);
        const from = { x: you.x, z: you.z };
        const to = {
            x: AT.out.x + (from.x - BOWL.x) * 0.15,
            z: AT.out.z,
        };
        let time = 0;
        while (time < 1) {
            time = Math.min(1, time + (yield).dt * (calm ? 2 : 0.9));
            you.x = from.x + (to.x - from.x) * time;
            you.z = from.z + (to.z - from.z) * time;
            you.air = calm ? 0 : Math.sin(time * Math.PI) * 1.6;
            you.rise = 0;
        }
        you.air = 0;
        dough = 0.5;
        emit({ type: 'dough', grows: false });
        emit({ type: 'mission' });
        yield* t.wait(1.2);
        t.lock(false);
    }

    /* Every frame */

    function tick({ dt, keys }: Frame) {
        people.step(you, dt);
        if (made) {
            made.since += dt;
            if (made.since > 4.5) made = undefined;
        }
        if (side) {
            if (side.next({ dt, keys }).done) side = undefined;
            return;
        }
        t.tune = growing() && dough > 0.7 ? 'hurry' : 'market';
        if (growing() && !t.still && t.timed && !t.talking) {
            dough += dt / TO_DOOR;
            if (dough >= 1) {
                dough = 1;
                side = throwOut();
                side.next();
                return;
            }
        }
        // Soft, but you do not get through
        if (!t.passed('garlic')) {
            const far = away(you, BOWL);
            const least = reachOf(dough) + 0.15;
            if (far < least && far > 0) {
                you.x = BOWL.x + ((you.x - BOWL.x) / far) * least;
                you.z = BOWL.z + ((you.z - BOWL.z) / far) * least;
            }
        }
        slide = Math.max(0, slide - dt);
        if (bananas === 'all' && !t.still && you.speed > 1.5 && you.air === 0)
            for (const each of BANANAS)
                if (away(you, each) < 0.42 && walk.clock - slid > 2.2) {
                    slid = walk.clock;
                    slide = calm ? 0 : 0.55;
                    t.effect('slip');
                    break;
                }
        if (garlic) {
            const far = away(garlic.at, BOWL);
            const stop = reachOf(dough) + 0.55;
            garlic.turn += dt * (far > stop ? 3 : 0.8);
            if (far > stop) garlic.at.z -= dt * 1.1;
        }
    }

    function solids(): Box[] {
        const r = BOWL_R;
        return [
            ...people.solids(you),
            ...(t.passed('garlic') && !t.passed('push')
                ? [[BOWL.x - r, BOWL.x + r, bowlZ - r, bowlZ + r, 0.8] as const]
                : []),
        ];
    }

    /* What a stage needs */

    const make = (what: Made, at: Spot, y = 0) =>
        void (made = { what, at: { ...at, y }, since: 0 });
    /** After every answer: what the wand does, and what the dough thinks of it. */
    const reacts =
        (at: Spot, right?: Made, y = 0) =>
        (verdict: { right: boolean; free?: boolean; shows?: string }) => {
            if (verdict.right) {
                if (right) make(right, at, y);
                return;
            }
            if (verdict.shows) make(verdict.shows as Made, at, y);
            if (!verdict.free) swell(STEP.more);
        };
    const near = (at: Spot, far = 1.3): Spot => {
        const a = angle(at, you);
        return { x: at.x + Math.sin(a) * far, z: at.z + Math.cos(a) * far };
    };

    function* askPhuc(
        task: (typeof tasks)['G1' | 'G2'],
        tells: 'oneBag' | 'few',
    ) {
        const at = AT.phuc;
        t.hint = hints.phuc;
        yield* t.reach({
            kind: 'phuc',
            ...at,
            y: 1.3,
            over: 0.55,
            word: { en: 'Ask Mr. Phuc', vi: 'Hỏi bác Phúc' },
            tells: true,
        });
        moods.phuc = 'confused';
        yield* t.ask(task, { to: at, after: reacts({ x: 7.3, z: -1.4 }) });
        yield* t.say([said[tells]], { to: at });
    }
    /** Goes to where it is, and raises the wand. */
    function* raise(at: Spot, word: Text, arrow = { ...at, y: 1.5 }): Beat {
        yield* t.reach(
            {
                kind: 'raise',
                ...at,
                y: 1.2,
                over: 0.5,
                word,
                tells: true,
            },
            arrow,
        );
        you.face = angle(you, at);
        wand = true;
        t.shot = { zoom: 0.8 };
        t.turn();
    }
    function* lower(): Beat {
        yield* t.wait(0.7);
        wand = false;
        t.shot = undefined;
    }
    function* toBowl(thing: Carried): Beat {
        carries = thing;
        made = undefined;
        t.effect('pick');
        t.hint = hints.bowl;
        t.goal = {
            en: 'Carry it to the bowl in the middle of the dough',
            vi: `Bê tới thau, giữa khối bột · ${filled()}/6`,
        };
        yield* t.reach(
            edge('bowl', { en: 'Put it into the bowl', vi: 'Bỏ vào thau' }),
            { ...BOWL, y: 2.6 },
        );
        carries = undefined;
        t.effect('plop');
        swell(-STEP.less);
        yield* t.wait(0.5);
    }
    const collect = () => ({
        en: `Fill the bowl before the dough is at the door · ${filled()}/6`,
        vi: `Gom đồ làm bánh trước khi bột tràn ra cửa · ${filled()}/6`,
    });
    const WAND = (vi: string, en: string) => ({
        en: `Raise the wand: ${en}`,
        vi: `Giơ đũa: ${vi}`,
    });

    function stages(): readonly Stage[] {
        return [
            {
                id: 'meet',
                goal: {
                    en: "Go to Mr. Phuc's bakery",
                    vi: 'Vào tiệm bánh của bác Phúc',
                },
                from: map.place.spawn,
                *play() {
                    yield* t.reach({
                        kind: 'phuc',
                        ...AT.phuc,
                        y: 1.3,
                        over: 0.55,
                        word: 'talk',
                    });
                    moods.phuc = 'panic';
                    yield* t.say([said.grows], { to: AT.phuc });
                    people.send('long', { x: 7, z: 0.3 });
                    yield* t.say([said.wand], { to: { x: 7, z: 0.3 } });
                    t.effect('sparkle');
                    make('hiss', near(you, 0), 0.9);
                    people.send('long', AT.long);
                    yield* t.say([said.matters]);
                },
            },
            {
                id: 'flour',
                goal: collect,
                from: { x: 6.2, z: 1.4 },
                *play() {
                    yield* askPhuc(tasks.G1, 'oneBag');
                    yield* raise(AT.shelf, WAND('lấy bột mì', 'the flour'));
                    const spot = { x: 13.6, z: -12.4 };
                    yield* t.ask(tasks.flour, { after: reacts(spot, 'flour') });
                    yield* lower();
                    yield* toBowl('flour');
                },
            },
            {
                id: 'eggs',
                goal: collect,
                from: { x: 12.9, z: -3.2 },
                *play() {
                    yield* t.say([said.smaller], { free: true });
                    yield* askPhuc(tasks.G2, 'few');
                    yield* raise(AT.eggs, WAND('lấy trứng', 'the eggs'));
                    const spot = { x: 1.9, z: -6 };
                    yield* t.ask(tasks.eggs, { after: reacts(spot, 'eggs') });
                    yield* lower();
                    yield* toBowl('eggs');
                },
            },
            {
                id: 'milk',
                goal: collect,
                from: { x: 3, z: -3.4 },
                *play() {
                    yield* t.say([said.nowMilk, said.milk], { free: true });
                    yield* raise(AT.shelf, WAND('lấy sữa', 'the milk'));
                    const spot = { x: 13.6, z: -12.4 };
                    yield* t.ask(tasks.G3, { after: reacts(spot, 'milk') });
                    yield* lower();
                    yield* toBowl('milk');
                },
            },
            {
                id: 'salt',
                goal: {
                    en: 'Get rid of the mountain of salt',
                    vi: 'Muối đầy thau! Bảo đũa bớt muối đi · 3/6',
                },
                from: { x: 13, z: -4 },
                *play() {
                    moods.phuc = 'panic';
                    t.effect('pour');
                    yield* t.say([said.salt], { free: true });
                    yield* raiseAtBowl(WAND('bớt muối', 'the salt'));
                    yield* t.ask(tasks.G4, {
                        after: reacts(near(BOWL, reachOf(dough) + 0.9)),
                    });
                    yield* lower();
                    swell(-STEP.less);
                    yield* t.say([said.pinch], { free: true });
                },
            },
            {
                id: 'bananas',
                goal: {
                    en: 'Bananas everywhere! Help Mrs. Nga',
                    vi: 'Chuối khắp sàn! Giúp cô Nga dọn · 4/6',
                },
                from: { x: 13.2, z: -3.4 },
                *play() {
                    bananas = 'all';
                    people.send('nga', AT.nga, 4);
                    moods.nga = 'surprised';
                    yield* t.reach({
                        kind: 'nga',
                        ...AT.nga,
                        y: 1.2,
                        over: 0.6,
                        word: 'talk',
                    });
                    yield* t.say([said.everywhere], { to: AT.nga });
                    wand = true;
                    yield* t.ask(tasks.G5, {
                        after: reacts({ x: 9.9, z: 0.3 }),
                    });
                    bananas = 'three';
                    wand = false;
                    t.effect('sparkle');
                    moods.nga = 'laugh';
                    yield* t.say([said.three], { to: AT.nga });
                    yield* t.reach({
                        kind: 'bananas',
                        x: 12,
                        z: 1.3,
                        y: 0.3,
                        over: 0.3,
                        word: 'take',
                        tells: true,
                    });
                    bananas = 'taken';
                    yield* toBowl('bananas');
                },
            },
            {
                id: 'garlic',
                goal: {
                    en: 'Stop the garlic! The recipe says NO garlic',
                    vi: 'Chặn củ tỏi! Công thức ghi KHÔNG tỏi · 5/6',
                },
                from: { x: 12.4, z: -3.6 },
                *play() {
                    bananas = 'taken';
                    garlic = { at: { x: AT.gate.x, z: 1.4 }, turn: 0 };
                    moods.phuc = 'panic';
                    t.effect('roll');
                    yield* t.say([said.noGarlic], { free: true });
                    wand = true;
                    t.shot = { zoom: 0.95 };
                    yield* t.ask(tasks.G6, {
                        after: reacts({ x: 10.3, z: -3.6 }),
                    });
                    garlic = undefined;
                    t.effect('sparkle');
                    yield* lower();
                },
            },
            {
                id: 'push',
                goal: {
                    en: 'Push the bowl into the oven',
                    vi: 'Đứng sau thau, giữ phím W để đẩy vào lò',
                },
                from: { x: 8.2, z: -4.4 },
                *play() {
                    dough = 0;
                    bowlZ = BOWL.z;
                    moods.phuc = 'happy';
                    moods.nga = 'laugh';
                    people.send('nga', AT.ngaTable);
                    if (away(you, BOWL) < 1.4) you.z = BOWL.z + 1.6;
                    yield* t.say([said.ready], { free: true });
                    t.hint = hints.push;
                    while (bowlZ > IN_OVEN) {
                        t.mark = { x: BOWL.x, z: bowlZ, y: 1.7 };
                        const { dt, keys } = yield;
                        const gap = you.z - bowlZ;
                        pushes =
                            keys.z < 0 &&
                            Math.abs(you.x - BOWL.x) < 0.95 &&
                            gap > 0 &&
                            gap < BOWL_R + 0.45;
                        if (!pushes) continue;
                        // Round a little, so nobody misses it by an inch
                        you.x += (BOWL.x - you.x) * Math.min(1, dt * 3);
                        bowlZ = Math.max(IN_OVEN, bowlZ - dt * 1.05);
                    }
                    pushes = false;
                    t.mark = undefined;
                    baked = true;
                    t.effect('bake');
                    t.goal = undefined;
                    yield* t.wait(1.8);
                },
            },
            {
                id: 'list',
                goal: {
                    en: "Write Mr. Phuc's shopping list",
                    vi: 'Làm giấy đi chợ cho bác Phúc',
                },
                from: { x: 7, z: -7 },
                *play() {
                    dough = 0;
                    baked = true;
                    emit({ type: 'baked' });
                    moods.phuc = 'happy';
                    moods.nga = 'laugh';
                    people.send('phuc', AT.phucTable, 3.4);
                    people.send('long', AT.longTable, 3.2);
                    people.send('nga', AT.ngaTable);
                    yield* t.reach({
                        kind: 'phuc',
                        ...AT.phucTable,
                        y: 1.3,
                        over: 0.55,
                        word: 'talk',
                    });
                    yield* t.say([said.smells, said.yes, said.list], {
                        to: AT.phucTable,
                    });
                    for (const task of LIST) {
                        if (t.game.said[task.id]) continue;
                        yield* t.ask(task, { to: AT.phucTable });
                        t.effect('stick');
                        yield* t.wait(1.6);
                    }
                    yield* t.say([said.thanks], { to: AT.phucTable });
                },
            },
            {
                id: 'hook',
                from: AT.buTable,
                *play() {
                    yield* t.cut(atTable);
                    yield* t.wait(0.8);
                    yield* t.say([said.down]);
                    yield* t.say([said.biscuit], {
                        from: { x: 2.2, y: 1.5, z: -9 },
                    });
                },
            },
        ];
    }
    /** At the edge of the dough, wherever you are. */
    function* raiseAtBowl(word: Text): Beat {
        yield* t.reach(edge('raise', word), { ...BOWL, y: 2.9 });
        you.face = angle(you, BOWL);
        wand = true;
        t.turn();
    }
    /** After the last line too, when the page is opened again. */
    function atTable() {
        dough = 0;
        baked = true;
        people.put('phuc', { ...AT.phucTable, face: 0.4 });
        people.put('long', { ...AT.longTable, face: 0 });
        people.put('nga', { ...AT.ngaTable, face: -0.5 });
        people.put('na', { ...AT.biscuit, face: 0.6 });
        moods.phuc = 'happy';
        moods.nga = 'laugh';
        moods.na = 'panic';
        walk.put(AT.buTable, angle(AT.buTable, AT.biscuit));
        const { x, z, y } = AT.biscuit;
        t.shot = {
            still: {
                from: { x: x + 1.15, y: y + 0.62, z: z + 1.9 },
                at: { x: x + 0.12, y: y + 0.26, z },
            },
        };
    }

    t.begin();
    if (t.game.at === 'done') atTable();

    return extend(tale, {
        people,
        get dough() {
            return dough;
        },
        growing,
        filled,
        get carries() {
            return carries;
        },
        get made() {
            return made;
        },
        get bowlZ() {
            return bowlZ;
        },
        /** The batter stands in the bowl, and then it is in the oven. */
        get bowl() {
            return t.passed('garlic') && !baked;
        },
        get baked() {
            return baked;
        },
        get bananas() {
            return bananas;
        },
        get garlic() {
            return garlic;
        },
        get mountain() {
            return t.is('salt');
        },
        get pose() {
            if (pushes) return { digs: true };
            if (!wand) return;
            return {
                shows: {
                    x: you.x + Math.sin(VIEW.yaw) * 2,
                    z: you.z + Math.cos(VIEW.yaw) * 2,
                },
            };
        },
        probe: () => ({
            ...tale.probe(),
            dough,
            bowlZ,
            carries,
            bananas,
            out: !!side,
        }),
    });
}
export type BakeryRun = ReturnType<typeof createRun>;
