/** What happens in chapter 2. Knows nothing of drawing, sound or React. */
import type { Box } from '@/features/town/engine/walk';
import type { Line, Text } from '../../../data/types';
import { VIEW } from '../../../street/engine/view';
import { createStore } from '../../../street/logic/save';
import { angle } from '../../../street/logic/spot';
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
import { AT, LEVELS, map, STAIRS, WARES, type Ware } from './map';
import {
    elsewhere,
    hints,
    NOTE,
    rounds,
    said,
    tasks,
    type Round,
    type RoundId,
} from './talk';

export type Tower = Saved & {
    /** What you have pulled out in each round. It stays out. */
    took: Partial<Record<RoundId, Ware>>;
};
export const fresh = (): Tower => ({ ...freshTale(), took: {} });
export const store = createStore(fresh, 'giant-market/play-2');

export type Event =
    | TaleEvent
    /** You have pulled too long at once: everything shakes. */
    | { type: 'jerk' }
    | { type: 'creak' }
    /** Something is out. */
    | { type: 'out'; what: Ware }
    /** It leans a little more. */
    | { type: 'leans' }
    | { type: 'falls' };

/** Seconds of pulling, and how long you can pull at once. */
const PULL = 2;
const BREATH = 0.95;
/** So many wrong things, and it falls. */
export const MOST = 3;
const ROUNDS = Object.keys(rounds) as RoundId[];
const QUEST = {
    en: 'Who made Na so small?',
    vi: 'Tìm người đã làm Na nhỏ bằng ngón tay',
};
const [FIRST, SECOND, THIRD] = LEVELS;
/** The tiny girl, and how high over Bu's feet she sits. */
export const TINY = 0.34;
const ON_BU = 0.94;

export function createRun(
    saved: Tower,
    emit: (event: Event) => void,
    calm = false,
) {
    const people = createCrowd({
        phuc: AT.phuc,
        nga: AT.nga,
        na: { ...AT.na, face: 0.6 },
    });
    const { moods } = people;
    moods.phuc = 'happy';
    moods.nga = 'busy';
    moods.na = 'proud';

    let round: Round | undefined;
    let pull: { id: Ware; part: number; strain: number } | undefined;
    /** You have to let go first. */
    let spent = false;
    let tilt = 0;
    /** Seconds since it began to fall. */
    let falling: number | undefined;
    let shakes = 0;
    let rides = false;
    let wand = false;
    let big = 1;
    let rope = false;
    let otherLadder = false;
    /** Seconds since the cat jumped down. */
    let jumped: number | undefined;
    let hen: number | undefined;
    let paper: 'receipt' | 'note' | undefined;
    let bag = false;

    const tale: TaleRun<Tower> = createTale<Tower>(stages, {
        map,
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

    const gone = (id: Ware) => Object.values(t.game.took).includes(id);
    const catSleeps = () => !t.passed('cat') && jumped === undefined;

    function solids(): Box[] {
        const { x, z } = AT.cat;
        return [
            ...people.solids(you),
            ...(t.passed('cat')
                ? []
                : [[x - 1.1, x + 1.1, z - 0.6, z + 0.6, 0.9] as const]),
        ];
    }
    function* offers(): Generator<Offer> {
        if (!round) return;
        for (const [id, { level, ...at }] of Object.entries(WARES)) {
            const ware = id as Ware;
            if (gone(ware) || Math.abs(you.y - LEVELS[level].y) > 0.5) continue;
            yield {
                kind: 'pull',
                id,
                ...at,
                // A step in front of it
                z: at.z + 0.35,
                y: at.y + 0.9,
                over: 0.3,
                word: { en: 'Pull in pulses', vi: 'Giữ từng nhịp để rút' },
                tells: true,
                hold: {
                    part: () => (pull?.id === ware ? pull.part : 0),
                    strain: () => (pull?.id === ware ? pull.strain : 0),
                    bad: () => spent,
                },
            };
        }
    }

    function tick({ dt }: Frame) {
        people.step(you, dt);
        shakes = Math.max(0, shakes - dt);
        if (falling !== undefined) falling += dt;
        if (jumped !== undefined) jumped += dt;
        if (hen !== undefined) hen += dt;
        const na = people.at('na');
        if (rides && na) {
            na.x = you.x + Math.sin(you.face) * 0.06;
            na.z = you.z + Math.cos(you.face) * 0.06;
            na.y = you.y + you.air + ON_BU;
            na.face = you.face;
            na.pace = 0;
        }
    }

    /* Pulling */

    const isRight = (now: Round, id: Ware) => now.right.includes(id);
    function* pulls(id: RoundId): Beat {
        const now: Round = rounds[id];
        let misses = 0;
        round = now;
        t.hint = hints.pull;
        t.turn();
        t.call([now.call]);
        for (;;) {
            if (id === 'green' || misses > 1) {
                // The first round shows what to touch, and so does the second mistake.
                const [next] = now.right
                    .filter((each) => !gone(each as Ware))
                    .map((each) => WARES[each as Ware])
                    .toSorted(
                        (a, b) => Math.abs(a.x - you.x) - Math.abs(b.x - you.x),
                    );
                t.mark = { x: next.x, y: next.y + 1.1, z: next.z };
            }
            const { dt, keys } = yield;
            if (!keys.hold) spent = false;
            const { near } = walk;
            const at = near?.kind === 'pull' ? (near.id as Ware) : undefined;
            if (pull && pull.id !== at) pull = undefined;
            if (at && !pull) pull = { id: at, part: 0, strain: 0 };
            if (!pull) continue;
            if (!keys.hold || spent) {
                pull.strain = Math.max(0, pull.strain - dt * 2.2);
                continue;
            }
            const before = pull.part;
            pull.part += dt / PULL;
            pull.strain += dt / BREATH;
            if (Math.floor(before * 5) !== Math.floor(pull.part * 5))
                emit({ type: 'creak' });
            if (pull.strain >= 1) {
                // Too much at once: it slides back a little.
                pull.strain = 1;
                pull.part = Math.max(0, pull.part - 0.3);
                spent = true;
                shakes = 0.7;
                emit({ type: 'jerk' });
                continue;
            }
            if (pull.part < 1) continue;
            const what = pull.id;
            pull = undefined;
            spent = true;
            if (isRight(now, what)) {
                t.change({ took: { ...t.game.took, [id]: what } });
                round = undefined;
                t.mark = undefined;
                shakes = 0.4;
                emit({ type: 'out', what });
                t.judge({
                    task: id,
                    right: true,
                    said: now.took,
                    reason: now.reason,
                });
                yield* t.wait(1.1);
                return;
            }
            misses++;
            tilt++;
            shakes = 0.9;
            emit({ type: 'leans' });
            const { said: name, reason } =
                now.wrong[what] ?? elsewhere(now.call);
            t.judge({ task: id, right: false, said: name, reason });
            if (tilt >= MOST) yield* falls(id);
        }
    }
    function* falls(id: RoundId): Beat {
        const now = round;
        round = undefined;
        t.turn();
        falling = 0;
        emit({ type: 'falls' });
        moods.nga = 'laugh';
        yield* t.fly([{ ...AT.pillows, y: 0.5 }], {
            seconds: calm ? 0.4 : 1.3,
            high: calm ? 0 : 1.2,
        });
        yield* t.say([said.again]);
        yield* t.cut(() => {
            tilt = 0;
            falling = undefined;
            walk.put(places[id], Math.PI);
        });
        moods.nga = 'busy';
        round = now;
        t.turn();
        if (now) t.call([now.call]);
    }

    const pulled = () => ROUNDS.filter((id) => t.passed(id)).length;
    const pulling = (): Text => ({
        en: `Listen to Mrs. Nga and pull out the right thing · ${pulled()}/5`,
        vi: `Nghe cô Nga rồi rút đúng món, đừng làm đổ tháp · ${pulled()}/5`,
    });
    const tools = (n: number): Text => ({
        en: `Ask Mr. Phuc for what you need to climb · ${n}/2`,
        vi: `Xin bác Phúc đồ nghề để leo · ${n}/2`,
    });
    /** Where each round begins. */
    const places = {
        green: { x: 31.6, z: -0.5 },
        drum: { x: 33, z: -0.5 },
        book: { x: 35.7, z: -3.3 },
        orange: { x: 30, z: -6.2 },
        bag: { x: 33.6, z: -6.5 },
    } as const;
    const atPhuc = (): Offer => ({
        kind: 'phuc',
        ...AT.phuc,
        y: 1.3,
        over: 0.55,
        word: 'talk',
    });
    const UP = { en: 'Climb up', vi: 'Leo lên' };
    /** Looks up at the umbrella and the bag, high over your head. */
    const looksUp = () => {
        const { x, y, z } = WARES.umbrella;
        t.shot = {
            still: {
                from: { x: x + 2.1, y: y + 2, z: z + 5.4 },
                at: { x: x + 0.8, y: y + 0.5, z },
            },
        };
    };

    function stages(): readonly Stage[] {
        return [
            {
                id: 'meet',
                goal: {
                    en: 'Listen to Na, and go to the tower',
                    vi: 'Nghe Na kể, rồi tới tháp hàng chỗ cô Nga',
                },
                from: AT.start,
                *play() {
                    yield* t.wait(0.4);
                    t.shot = {
                        still: {
                            from: {
                                x: AT.na.x + 1.9,
                                y: AT.na.y + 0.75,
                                z: AT.na.z + 2.3,
                            },
                            at: {
                                x: AT.na.x + 0.7,
                                y: AT.na.y + 0.15,
                                z: AT.na.z,
                            },
                        },
                    };
                    you.face = angle(you, AT.na);
                    yield* t.say([said.na]);
                    moods.na = 'panic';
                    yield* t.say([said.man]);
                    yield* t.say([said.wand]);
                    yield* t.say([said.bag]);
                    moods.na = 'proud';
                    t.effect('pick');
                    rides = true;
                    t.shot = undefined;
                    yield* t.reach({
                        kind: 'nga',
                        ...AT.nga,
                        y: 1.2,
                        over: 0.6,
                        word: 'talk',
                    });
                    yield* t.say([said.tower], { to: AT.nga });
                    yield* t.say([said.climb]);
                },
            },
            {
                id: 'rope',
                goal: () => tools(0),
                from: { x: 30.6, z: 2.9 },
                *play() {
                    t.hint = hints.phuc;
                    yield* t.reach(atPhuc());
                    yield* t.ask(tasks.G1, {
                        to: AT.phuc,
                        after: ({ shows }) => {
                            moods.phuc = shows ? 'confused' : 'happy';
                        },
                    });
                    moods.phuc = 'happy';
                    rope = true;
                    t.effect('pick');
                    yield* t.say([said.rope], { to: AT.phuc });
                },
            },
            {
                id: 'ladder',
                goal: () => tools(1),
                from: { x: 28, z: 3.2 },
                *play() {
                    rope = true;
                    yield* t.reach(atPhuc());
                    yield* t.ask(tasks.G2, {
                        to: AT.phuc,
                        after: ({ shows, right }) => {
                            otherLadder = !!shows && !right;
                            moods.phuc = right ? 'happy' : 'confused';
                        },
                    });
                    otherLadder = false;
                    people.send('phuc', AT.phucLadder);
                    yield* t.frames(() => people.there('phuc'));
                    t.effect('stick');
                    yield* t.say([said.ladder], { free: true });
                },
            },
            {
                id: 'climb',
                goal: { en: 'Climb the ladder', vi: 'Leo thang lên tháp' },
                from: { x: 30.4, z: 2.2 },
                *play() {
                    yield* t.reach({
                        kind: 'ladder',
                        ...AT.ladder,
                        y: 1,
                        over: 0.3,
                        word: UP,
                        tells: true,
                    });
                    yield* t.fly(
                        [
                            { ...AT.ladder, y: 0 },
                            { ...AT.ladder, y: FIRST.y },
                            { ...AT.firstFloor, y: FIRST.y },
                        ],
                        { seconds: 0.6 },
                    );
                    looksUp();
                    yield* t.wait(0.9);
                    yield* t.ask(tasks.G3);
                    t.shot = undefined;
                    yield* t.say([said.remembers]);
                },
            },
            {
                id: 'green',
                goal: pulling,
                from: places.green,
                play: () => pulls('green'),
            },
            {
                id: 'drum',
                goal: pulling,
                from: places.drum,
                play: () => pulls('drum'),
            },
            {
                id: 'higher',
                goal: {
                    en: 'Go up to the second floor',
                    vi: 'Lên tầng hai bằng bậc thang bên phải · 2/5',
                },
                from: { x: 34, z: -0.5 },
                *play() {
                    yield* t.say([said.higher], { free: true });
                    t.mark = {
                        x: (STAIRS.x0 + STAIRS.x1) / 2,
                        y: SECOND.y + 0.5,
                        z: STAIRS.z0 - 0.5,
                    };
                    yield* t.frames(
                        () => you.y > SECOND.y - 0.15 && you.z < STAIRS.z0,
                    );
                    t.mark = undefined;
                    looksUp();
                    yield* t.wait(0.9);
                    yield* t.ask(tasks.G4);
                    moods.na = 'proud';
                    yield* t.say([said.yes]);
                    t.shot = undefined;
                },
            },
            {
                id: 'book',
                goal: pulling,
                from: places.book,
                play: () => pulls('book'),
            },
            {
                id: 'cat',
                goal: {
                    en: 'Get the cat out of the way',
                    vi: 'Dụ con mèo đi chỗ khác để leo lên · 3/5',
                },
                from: places.book,
                *play() {
                    yield* t.reach({
                        kind: 'cat',
                        x: AT.cat.x + 1,
                        z: AT.cat.z + 0.4,
                        y: SECOND.y + 1.1,
                        over: 0.4,
                        word: { en: 'Look at the cat', vi: 'Xem con mèo' },
                        tells: true,
                    });
                    yield* t.say([said.cat]);
                    yield* t.ask(tasks.G5, {
                        after: ({ right }) => {
                            moods.nga = right ? 'laugh' : 'surprised';
                        },
                    });
                    yield* t.say([said.fish], { free: true });
                    jumped = 0;
                    t.effect('meow');
                    yield* t.wait(1.6);
                },
            },
            {
                id: 'orange',
                goal: pulling,
                from: { x: 32.6, z: -3.9 },
                *play() {
                    if (you.y < THIRD.y - 0.3) {
                        t.goal = {
                            en: 'Climb up the rope',
                            vi: 'Leo dây lên tầng ba · 3/5',
                        };
                        yield* t.reach({
                            kind: 'rope',
                            ...AT.rope,
                            y: SECOND.y + 1,
                            over: 0.3,
                            word: UP,
                            tells: true,
                        });
                        yield* t.fly(
                            [
                                { ...AT.rope, y: SECOND.y },
                                { ...AT.rope, y: THIRD.y },
                                { ...AT.thirdFloor, y: THIRD.y },
                            ],
                            { seconds: 0.6 },
                        );
                        t.goal = pulling();
                    }
                    yield* pulls('orange');
                },
            },
            {
                id: 'bag',
                goal: pulling,
                from: places.bag,
                play: () => pulls('bag'),
            },
            {
                id: 'receipt',
                goal: {
                    en: "Look into Na's bag",
                    vi: 'Xem trong túi của Na có gì',
                },
                from: { x: AT.bag.x - 1.2, z: AT.bag.z + 0.3 },
                *play() {
                    if (!bag) yield* t.cut(atBag);
                    else atBag();
                    yield* t.wait(0.7);
                    yield* t.reach({
                        kind: 'bag',
                        ...AT.bag,
                        y: 1.1,
                        over: 0.4,
                        word: { en: 'Open the bag', vi: 'Mở túi' },
                        tells: true,
                    });
                    t.effect('stick');
                    show('receipt');
                    yield* t.say([said.receipt]);
                    yield* t.say([said.shop]);
                    show(undefined);
                },
            },
            {
                id: 'lost',
                goal: {
                    en: "Put Na's note together",
                    vi: 'Chọn từng mẩu cho tờ giấy tìm đồ của Na',
                },
                from: { x: AT.bag.x - 1.2, z: AT.bag.z + 0.3 },
                *play() {
                    atBag();
                    moods.na = 'panic';
                    yield* t.say([said.empty]);
                    show('note');
                    t.lock(true);
                    for (const task of NOTE) {
                        if (t.game.said[task.id]) continue;
                        yield* t.ask(task);
                        t.effect('stick');
                        yield* t.wait(2.2);
                    }
                    moods.na = 'proud';
                    yield* t.say([said.note]);
                    t.lock(false);
                    show(undefined);
                },
            },
            {
                id: 'hook',
                from: { x: AT.bag.x - 1.2, z: AT.bag.z + 0.3 },
                *play() {
                    atBag();
                    wand = true;
                    t.effect('sparkle');
                    yield* t.say([said.shaking]);
                    yield* t.cut(atHen);
                    yield* t.wait(0.6);
                    yield* t.say([said.welcome]);
                    hen = 0;
                    t.effect('hen');
                    moods.na = 'panic';
                    yield* t.wait(3);
                },
            },
        ];
    }
    function show(what: typeof paper) {
        paper = what;
        t.turn();
    }
    /** Down again, with the bag. */
    function atBag() {
        bag = true;
        rides = false;
        rope = false;
        moods.phuc = 'happy';
        moods.nga = 'laugh';
        const { x, z } = AT.bag;
        people.put('na', { x: x + 0.05, z: z + 0.1, y: 0.66, face: -0.6 });
        people.put('phuc', { x: 31.2, z: 2.6 });
        people.put('nga', { x: 36.4, z: 2.4 });
        walk.put({ x: x - 1.2, z: z + 0.3 }, Math.PI / 2);
        t.shot = { zoom: 0.66 };
    }
    /** Both as small as a finger, on the floor of the market. */
    function atHen() {
        bag = false;
        wand = false;
        rides = false;
        big = 1 / TINY;
        people.leave('phuc');
        people.leave('nga');
        const { x, z } = AT.tiny;
        people.put('na', { x: x + 0.95, z, face: -0.3 });
        walk.put(AT.tiny, 0.35);
        t.shot = {
            still: {
                from: { x: x + 1.5, y: 0.95, z: z + 4.6 },
                at: { x: x + 0.75, y: 1.75, z: z - 1 },
            },
        };
    }
    /** From a reload on: what earlier stages have left behind. */
    function settle() {
        if (t.is('meet')) return;
        rides = true;
        if (t.passed('ladder')) people.put('phuc', AT.phucLadder);
        rope = t.passed('rope') && !t.passed('cat');
    }

    t.begin();
    settle();
    if (['receipt', 'lost', 'hook'].includes(t.game.at)) atBag();
    if (t.game.at === 'done') {
        atHen();
        hen = 9;
        moods.na = 'panic';
    }

    return extend(tale, {
        people,
        gone,
        /** What Mrs. Nga wants now. */
        get round() {
            return round;
        },
        get pull() {
            return pull;
        },
        get tilt() {
            return tilt;
        },
        get falling() {
            return falling;
        },
        get shakes() {
            return shakes;
        },
        /** How big Na is: as tall as Bu when both are small. */
        get naSize() {
            return TINY * big;
        },
        get rope() {
            return rope;
        },
        get hangs() {
            return t.passed('cat') && !bag && hen === undefined;
        },
        get otherLadder() {
            return otherLadder;
        },
        catSleeps,
        get jumped() {
            return jumped;
        },
        get hen() {
            return hen;
        },
        get bag() {
            return bag;
        },
        get paper() {
            return paper;
        },
        get pose() {
            return wand
                ? {
                      shows: {
                          x: you.x + Math.sin(VIEW.yaw) * 2,
                          z: you.z + Math.cos(VIEW.yaw) * 2,
                      },
                  }
                : undefined;
        },
        /** To understand her is the game. */
        hidesMeaning: (line: Line) => !!round && line.en === round.call.en,
        probe: () => ({
            ...tale.probe(),
            y: you.y,
            tilt,
            pull,
            round: round?.id,
            right: round?.right
                .filter((id) => !gone(id as Ware))
                .map((id) => ({ id, ...WARES[id as Ware] })),
            falls: falling !== undefined,
            solid: solids(),
        }),
    });
}
export type TowerRun = ReturnType<typeof createRun>;
