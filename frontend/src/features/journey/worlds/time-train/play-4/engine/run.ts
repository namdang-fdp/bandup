/** Chapter 4, frame by frame: four pages in the wind, a lie, a chase over the roofs, and why. */
import type { Input } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import type { Line, Text } from '../../../../data/types';
import type {
    Point,
    Run,
    StreetEvent,
    Target,
} from '../../../../street/chapter';
import {
    lookAt,
    person,
    stand,
    walkTo,
    type Person,
} from '../../../../street/engine/person';
import { createWalker } from '../../../../street/engine/walker';
import { away, type Spot } from '../../../../street/logic/spot';
import { createWait } from '../../../../street/play-boss/engine/part';
import { trainMap } from '../../place/carriages';
import type { Seen } from '../../place/components/riders';
import { createAsking } from '../../place/engine/asking';
import type { TrainLook } from '../../place/engine/look';
import { closeUp } from '../../place/engine/view';
import {
    AN,
    BEGIN,
    CLOCK,
    HOURGLASS,
    KHOA,
    LAMP,
    PICTURE,
    TABLES,
    VY,
    WINDOW,
} from '../../place/map';
import { SKIES } from '../../place/sky';
import { kitchenware } from '../../place/things';
import { miss } from '../../play-1/logic/game';
import {
    AGAIN,
    BELL,
    DOWN,
    HATCH,
    HOLE,
    ladder,
    LADDER,
    LANES,
    MARKS,
    POSTS,
    roofs,
    SOUP,
    START,
    UP,
} from '../data/roof';
import {
    asks,
    goals,
    hatch,
    HIDES,
    nothing,
    PAGES,
    PARTS,
    quest,
    said,
    SIGNS,
    thoughts,
    words,
    type PlaceId,
} from '../data/talk';
import {
    BRIDGE,
    collected,
    isHere,
    isPast,
    isUnder,
    next,
    passed,
    RINGS,
    steams,
    store,
    type Torn,
} from '../logic/game';

export type Keys = Input & { hold?: boolean };
type Who = 'quang' | 'khoa' | 'an' | 'vy';
export const map = trainMap({ add: [...kitchenware(), ladder, ...roofs] });

const WEST = -Math.PI / 2;
/** Where you can look, when you have read where. */
export const PLACES: Record<PlaceId, Point> = {
    first: { x: 1.4, z: -1.5, y: 1.5 },
    small: { x: 11.5, z: -1.4, y: 1.5 },
    big: { x: WINDOW.x + 0.3, z: -1.3, y: 1.6 },
    dining: { x: 21.3, z: -1, y: 1.5 },
    table: { x: TABLES[1].x + 0.3, z: -0.95, y: 1.2 },
    clock: { x: CLOCK.x, z: -1.4, y: 1.4 },
    glass: { x: HOURGLASS.x, z: -1.1, y: 1.4 },
    pot: { x: 32.3, z: -1.1, y: 1.3 },
    bread: { x: 35.4, z: -1.1, y: 1.3 },
    lamp: { x: LAMP.x, z: -1.1, y: 1.5 },
};
const IDS = Object.keys(PLACES) as PlaceId[];
/** The first page lies before his room. */
const FIRST: Point = { x: 4.7, z: -0.5, y: 0.2 };
/** The wind carries the second one from one of these to the next. */
const FLIGHTS: readonly Point[] = [
    { x: 15.4, z: 0.5, y: 0.2 },
    { x: 12.4, z: 0.3, y: 0.2 },
    { x: 18.9, z: 0.7, y: 0.2 },
];
/** He waits for you here, until you have passed the sign. */
const AHEAD: readonly Spot[] = [
    { x: 118, z: 0.7 },
    { x: 107.4, z: -0.2 },
    { x: 100.6, z: 0 },
];
/** In front of the picture of the sea. */
const PENSIVE = { x: 25, z: -0.75, face: Math.PI + 0.5 };
const BESIDE = { x: 26.1, z: -0.2 };
/** Seconds until the bridge is there. */
const COMES = 8;

/** What you do with your whole body, and nothing else meanwhile. */
type Fall = { kind: 'bump' | 'net' | 'slide'; t: number; from: Spot };
const FALLS = { bump: 1.7, net: 1.9, slide: 1.5 } as const;

export type Near = Target & {
    kind: 'page' | 'shut' | 'look' | 'climb' | 'down' | 'quang';
};
export type Event =
    | StreetEvent
    | { type: 'found'; n: number }
    | { type: 'cut' }
    | { type: 'tune' }
    | { type: 'over' };

export function createRun(start: Torn, emit: (event: Event) => void) {
    let game = start;
    let talks = false;
    let timed = true;
    /** The page you read now. */
    let reads: number | undefined;
    /** Places where you have looked for this page. */
    let looked: PlaceId[] = [];
    /** It has come off the window. */
    let loose = start.shut && start.pages === 1;
    let flight = 0;
    const sheet = { ...FLIGHTS[0] };
    let scene: 'comes' | 'goes' | 'grows' | undefined;
    let grown = 0;
    let given = false;
    /** The front of the bridge. */
    let front = 0;
    let bell = 0;
    let rings = 0;
    let ducks = false;
    let fall: Fall | undefined;
    let soupSeen = false;
    const wait = createWait(() => talks);
    let then: (() => void) | undefined;
    const after = (most: number, to: () => void, least = 0.4) => {
        then = to;
        wait.for(most, least);
    };
    const people: Record<Who, Person> = {
        quang: person({ x: 45, z: 0.4, face: 0.6 }),
        khoa: person({ ...KHOA, z: -1.36 }),
        an: person({ ...AN, z: -1.36 }),
        vy: person(VY),
    };
    const { quang, khoa } = people;
    const put = (who: Who, at: Spot & { face: number }) =>
        Object.assign(people[who], person(at));
    const change = (to: Torn) => {
        game = to;
        emit({ type: 'mission' });
    };
    const say = (...lines: readonly Line[]) => emit({ type: 'say', lines });
    const effect = (name: string, at: Spot = you) =>
        emit({ type: 'effect', name, at });
    const asking = createAsking({
        emit,
        missed: () => game.missed,
        onMiss: (id) => change(miss(game, id)),
    });
    const isOn = (stage: Torn['stage']) => game.stage === stage;
    const isBusy = () =>
        asking.on ||
        reads !== undefined ||
        !!scene ||
        !!fall ||
        isOn('compare') ||
        isOn('opened') ||
        isOn('wish') ||
        isOn('done');

    const walk = createWalker<Near>(map, emit, {
        at: BEGIN,
        solids: () => {
            const list: Box[] = [];
            // Until the bridge is over nobody leaves the last carriage.
            if (isOn('roof') && game.signs === 0)
                list.push([119.4, 119.9, -3, 3, 2]);
            return list;
        },
        *targets(): Generator<Near> {
            if (isBusy()) return;
            const at = { tells: true };
            if (isOn('pages')) {
                if (game.pages === 0)
                    yield { kind: 'page', ...FIRST, ...at, word: words.take };
                if (loose && game.pages === 1) {
                    if (!game.shut)
                        yield {
                            kind: 'shut',
                            ...PLACES.big,
                            ...at,
                            word: words.shut,
                        };
                    else
                        yield {
                            kind: 'page',
                            ...sheet,
                            ...at,
                            word: words.take,
                        };
                    return;
                }
                if (game.pages > 0)
                    for (const id of IDS)
                        if (!looked.includes(id))
                            yield {
                                kind: 'look',
                                id,
                                ...PLACES[id],
                                ...at,
                                word: words.look,
                            };
            }
            if (isOn('climb'))
                yield {
                    kind: 'climb',
                    x: LADDER.x,
                    z: -1.2,
                    y: 1.5,
                    ...at,
                    word: words.climb,
                };
            if (isOn('roof') && game.signs === 3)
                for (const [id, spot] of [
                    ['ladder', DOWN],
                    ['marks', MARKS],
                    ['hatch', HATCH],
                ] as const)
                    yield {
                        kind: 'down',
                        id,
                        ...spot,
                        y: spot.y + 0.7,
                        ...at,
                        word: id === 'ladder' ? words.down : words.look,
                    };
            if (isOn('talk'))
                yield {
                    kind: 'quang',
                    x: quang.x,
                    z: quang.z,
                    y: 1.9,
                    ...at,
                    word: 'talk',
                };
        },
        act(near) {
            switch (near.kind) {
                case 'page':
                    open(game.pages);
                    break;
                case 'shut':
                    effect('window', WINDOW);
                    change({ ...game, shut: true });
                    asking.why(thoughts.still, undefined, 9);
                    break;
                case 'look':
                    look(near.id as PlaceId);
                    break;
                case 'climb':
                    up();
                    break;
                case 'down':
                    if (near.id === 'ladder') clear();
                    else wrong(near.id === 'hatch' ? hatch : SIGNS[3].wrong);
                    break;
                case 'quang':
                    question();
            }
        },
    });
    const { you } = walk;
    you.face = BEGIN.face;

    /* The pages */

    function open(n: number) {
        reads = n;
        asking.hush();
        effect('page');
        if (n === 0) say(said.torn);
        emit({ type: 'tune' });
    }
    function look(id: PlaceId) {
        if (isHere(game, id)) {
            if (id === 'big') {
                loose = true;
                Object.assign(sheet, { ...WINDOW, z: -1.5 });
                flight = 0;
                effect('wind');
                say(said.flew);
                asking.why(thoughts.wind, undefined, 14);
                emit({ type: 'tune' });
            } else {
                effect('coin');
                open(game.pages);
            }
            return;
        }
        looked = [...looked, id];
        effect('empty');
        change(miss(game, `page${game.pages}`));
        // She knows that lamp.
        if (game.pages === 2 && (id === 'pot' || id === 'bread'))
            say(said.lamp);
        asking.why(nothing[id], false, 7);
    }
    /** The page is read: on to the place it tells of. */
    function close() {
        if (reads === undefined) return;
        const n = reads;
        reads = undefined;
        loose = false;
        looked = [];
        effect('page');
        change(collected(game));
        emit({ type: 'found', n });
        asking.why(PAGES[n].found, n ? true : undefined, 16);
        if (isOn('compare')) after(7, compare, 4);
    }

    /* The lie */

    function compare() {
        given = true;
        asking.why(thoughts.compare, undefined, 12);
        emit({ type: 'tune' });
    }
    /** Which part of what he said does not fit? */
    function tap(index: number) {
        const part = PARTS[index];
        if (!isOn('compare') || !given || !part) return;
        asking.why(part.note, !!part.wrong, 12);
        if (!part.wrong) {
            change(miss(game, 'claim'));
            say(said.maybe);
            return { right: false };
        }
        given = false;
        after(
            8,
            () => {
                change(next(game));
                opened();
            },
            4.5,
        );
        return { right: true };
    }
    function opened() {
        asking.question(asks.opened, () =>
            after(
                8,
                () => {
                    change(next(game));
                    meet();
                },
                4,
            ),
        );
        emit({ type: 'tune' });
    }
    /** He hears it, and runs. */
    function meet() {
        scene = 'comes';
        asking.hush();
        walk.put({ x: 26, z: 0.1 }, Math.PI / 2);
        put('quang', { x: 31.4, z: 0, face: WEST });
        emit({ type: 'tune' });
        after(
            3,
            () => {
                say(said.weren);
                after(
                    7,
                    () => {
                        say(said.roof);
                        after(
                            7,
                            () => {
                                scene = 'goes';
                                effect('tread3', quang);
                                put('khoa', { x: 21.4, z: 0.2, face: 1.5 });
                                after(3, called, 2.4);
                            },
                            2.6,
                        );
                    },
                    2.4,
                );
            },
            2,
        );
    }
    function called() {
        say(said.ladder);
        after(
            7,
            () => {
                scene = undefined;
                change(next(game));
                climb();
            },
            2.4,
        );
    }
    function climb() {
        put('quang', { x: 200, z: 0, face: 0 });
        asking.why(thoughts.climb, undefined, 12);
        emit({ type: 'tune' });
    }

    /* The roof */

    function up() {
        emit({ type: 'cut' });
        effect('wind');
        change(next(game));
        roof();
        asking.why(thoughts.roof, undefined, 7);
    }
    function roof() {
        const { signs } = game;
        walk.put({ x: signs ? AGAIN[signs] : START.x, z: 0 }, WEST);
        begin();
        if (signs < 3) put('quang', { ...AHEAD[signs], face: -WEST });
        emit({ type: 'tune' });
    }
    /** What this sign warns of starts from the beginning. */
    function begin() {
        front = START.x - BRIDGE.pace * COMES * (timed ? 1 : 2);
        bell = rings = 0;
        fall = undefined;
        ducks = false;
        you.y = 0;
    }
    function wrong(note: Text) {
        effect('empty');
        change(miss(game, `sign${game.signs}`));
        asking.why(note, false, 12);
    }
    function trip(kind: Fall['kind']) {
        fall = { kind, t: 0, from: { x: you.x, z: you.z } };
        wrong(SIGNS[game.signs].wrong);
        effect('bump');
        effect('slam');
        // He always looks whether you are well.
        if (game.signs < 3) say(said.right);
    }
    function falls(time: number) {
        if (!fall) return;
        fall.t += time;
        const { kind, t, from } = fall;
        const k = Math.min(1, t / FALLS[kind]);
        if (kind === 'bump') you.y = -0.42 * Math.min(1, (1 - k) * 4);
        if (kind === 'net') {
            const middle = (HOLE.x0 + HOLE.x1) / 2;
            you.x += (middle - you.x) * Math.min(1, time * 8);
            you.air = 0;
            you.y = -0.9 + Math.abs(Math.sin(t * 6)) * 0.3 * (1 - k);
        }
        if (kind === 'slide') {
            you.x = from.x + (AGAIN[2] - from.x) * k;
            you.face = WEST + k * Math.PI * 4;
            you.y = -0.3;
        }
        if (k < 1) return;
        const { signs } = game;
        if (kind !== 'bump') walk.put({ x: AGAIN[signs], z: 0 }, WEST);
        begin();
    }
    /** Past this one. */
    function clear() {
        const { signs } = game;
        asking.why(SIGNS[signs].right, true, 10);
        effect('coin');
        change(passed(game));
        begin();
        if (isOn('talk')) {
            emit({ type: 'cut' });
            walk.put({ x: DOWN.x - UP, z: 0.1 }, Math.PI / 2);
            down();
        }
    }
    function chase(time: number, keys: Keys) {
        const { signs } = game;
        if (signs === 0) {
            front += BRIDGE.pace * time;
            if (isUnder(front, you.x) && !ducks) trip('bump');
            else if (isPast(front, you.x)) clear();
            return;
        }
        if (signs === 1) {
            if (you.x < POSTS[1] + 1.2) bell += time;
            const now = RINGS.filter((at) => bell >= at).length;
            if (now > rings) {
                rings = now;
                effect('bell', BELL);
            }
            if (rings === 2 && you.x < HOLE.x1 + 2.4) walk.teach('Space');
            if (you.x < HOLE.x0 && you.air < 0.05 && rings === 2) clear();
            else if (
                you.x < HOLE.x1 - 0.1 &&
                (rings < 2 || (you.air < 0.02 && you.x > HOLE.x0 + 0.05))
            ) {
                const early = rings < 2;
                trip('net');
                if (!early)
                    asking.why(
                        {
                            en: 'The time was right, but you have to jump over the gap: Space.',
                            vi: 'Đúng lúc rồi, nhưng phải nhảy qua khe: bấm phím cách.',
                        },
                        false,
                        10,
                    );
            }
            return;
        }
        if (signs === 2) {
            const { x0, x1, z0 } = SOUP;
            if (you.x < x1 + 0.7 && you.z > 0) soupSeen = true;
            if (you.z > z0 && you.x > x0 && you.x < x1) trip('slide');
            else if (you.x < LANES.x0 - 0.3) clear();
            return;
        }
        // Down there the wind is not so loud.
        void keys;
    }

    /* Why */

    function down() {
        put('quang', PENSIVE);
        put('khoa', { ...KHOA, z: -1.36, face: 0 });
        if (!asking.reason) asking.why(thoughts.down, undefined, 10);
        else after(6, () => asking.why(thoughts.down, undefined, 10), 5);
        emit({ type: 'tune' });
    }
    function question() {
        walk.put(BESIDE, -2.2);
        emit({ type: 'tune' });
        if (game.sea) return reasons();
        asking.question(asks.sea, () => {
            change({ ...game, sea: true });
            scene = 'comes';
            after(
                16,
                () => {
                    scene = undefined;
                    reasons();
                },
                5,
            );
        });
    }
    function reasons() {
        asking.question(asks.why, () => {
            change(next(game));
            after(11, heard, 3.5);
        });
        emit({ type: 'tune' });
    }
    function heard() {
        say(said.who);
        after(
            6,
            () => {
                scene = 'grows';
                effect('flip', HOURGLASS);
                effect('slam', HOURGLASS);
                emit({ type: 'tune' });
                after(
                    4,
                    () => {
                        emit({
                            type: 'say',
                            lines: [said.did],
                            from: { ...HOURGLASS, y: 2.5 },
                        });
                        after(
                            11,
                            () => {
                                change(next(game));
                                emit({ type: 'over' });
                            },
                            5,
                        );
                    },
                    2.6,
                );
            },
            2,
        );
    }

    /* Where you were */

    switch (game.stage) {
        case 'pages':
            if (game.pages === 0) asking.why(thoughts.start, undefined, 20);
            else {
                walk.put({ x: [0, 4.7, 16, 38][game.pages], z: 0 }, 1.5);
                asking.why(PAGES[game.pages - 1].found, undefined, 14);
            }
            break;
        case 'compare':
            walk.put({ x: 28.4, z: 0 }, WEST);
            compare();
            break;
        case 'opened':
            walk.put({ x: 28.4, z: 0 }, WEST);
            opened();
            break;
        case 'meet':
            meet();
            break;
        case 'climb':
            walk.put({ x: 28.4, z: 0 }, -WEST);
            climb();
            break;
        case 'roof':
            roof();
            break;
        case 'talk':
            walk.put({ x: 19, z: 0 }, -WEST);
            down();
            break;
        case 'wish':
            walk.put(BESIDE, -2.2);
            put('quang', PENSIVE);
            heard();
            break;
        case 'done':
            walk.put(BESIDE, -2.2);
            put('quang', PENSIVE);
            scene = 'grows';
            grown = 1;
    }

    function others(time: number) {
        for (const who of ['an', 'vy', 'khoa'] as const)
            if (who !== 'khoa' || scene !== 'goes') stand(people[who], time);
        if (scene === 'goes') {
            walkTo(quang, { x: 41, z: 0.1 }, 5.2, time);
            walkTo(khoa, { x: 24.8, z: 0.7 }, 2.6, time);
        } else if (isOn('meet')) walkTo(quang, { x: 28.2, z: -0.2 }, 2.4, time);
        else if (isOn('roof') && game.signs < 3) {
            const to = AHEAD[game.signs];
            if (away(quang, to) > 0.1) walkTo(quang, to, 4.9, time);
            else {
                stand(quang, time);
                lookAt(quang, you, time);
            }
        } else stand(quang, time);
    }
    /** The page is never where you are, while there is wind. */
    function flutters(time: number) {
        if (!loose || game.pages !== 1) return;
        const to = FLIGHTS[flight];
        const far = away(sheet, to);
        const by = Math.min(1, (time * 4.2) / Math.max(0.01, far));
        sheet.x += (to.x - sheet.x) * by;
        sheet.z += (to.z - sheet.z) * by;
        sheet.y = to.y + Math.min(0.9, far * 0.4);
        if (!game.shut && far < 0.1 && away(you, to) < 1.5) {
            flight = (flight + 1) % FLIGHTS.length;
            effect('wind', sheet);
        }
    }

    return {
        walk,
        you,
        people,
        asking,
        close,
        tap,
        sheet,
        get game() {
            return game;
        },
        /** Number of the page you read. */
        get reads() {
            return reads;
        },
        /** Places you have not looked at. */
        get places(): readonly PlaceId[] {
            return isOn('pages') && game.pages > 0 && !loose && !isBusy()
                ? IDS.filter((id) => !looked.includes(id))
                : [];
        },
        get loose() {
            return loose && game.pages === 1 && reads === undefined;
        },
        /** The page before his room. */
        get first() {
            return isOn('pages') && game.pages === 0 && reads === undefined
                ? FIRST
                : undefined;
        },
        /** You may point at what does not fit. */
        get compares() {
            return isOn('compare') && given;
        },
        /** To read now, on the roof. */
        get sign() {
            const { signs } = game;
            return isOn('roof') && (signs === 0 || you.x < POSTS[signs] + 1.8)
                ? signs
                : undefined;
        },
        get isUp() {
            return isOn('roof');
        },
        get bridge() {
            return isOn('roof') && game.signs === 0 ? front : undefined;
        },
        get rings() {
            return rings;
        },
        get steam() {
            return isOn('roof') && game.signs === 1 && steams(bell);
        },
        get soup() {
            return soupSeen;
        },
        get ducks() {
            return ducks;
        },
        /** He has them with him. */
        get carries() {
            return isOn('meet') || isOn('roof');
        },
        get grows() {
            return scene === 'grows';
        },
        seen(who: Who): Seen | undefined {
            const at = people[who];
            if (who === 'quang') {
                if (isOn('climb')) return;
                if (isOn('roof')) {
                    if (game.signs > 2) return;
                    const under = game.signs === 0 && isUnder(front, at.x);
                    return {
                        at,
                        pose: under ? 'hides' : 'calm',
                        face: 'open',
                    };
                }
                if (isOn('meet'))
                    return {
                        at,
                        face: 'open',
                        pose: scene === 'goes' ? 'calm' : 'shocked',
                    };
                return {
                    at,
                    lantern: isOn('pages'),
                    face: isOn('pages') ? 'smile' : 'flat',
                };
            }
            if (who === 'an')
                return {
                    at,
                    pose: 'sits',
                    face: loose && !game.shut ? 'open' : 'smile',
                };
            if (who === 'khoa') {
                const up = isOn('meet') || isOn('climb');
                return {
                    at,
                    pose: up ? 'calm' : 'sits',
                    face: up ? 'open' : 'smile',
                };
            }
            return { at };
        },
        timed(on: boolean) {
            timed = on;
            asking.timed(on);
        },
        talks(on: boolean) {
            talks = on;
            asking.talks(on);
        },
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            if (!isOn('done')) game = { ...game, time: game.time + time };
            asking.step(time);
            if (wait.step(time)) {
                const now = then;
                then = undefined;
                now?.();
            }
            if (scene === 'grows') grown = Math.min(1, grown + time * 0.34);
            if (fall) {
                walk.wait(time);
                falls(time);
            } else if (isBusy()) walk.wait(time);
            else if (isOn('roof')) {
                ducks = game.signs === 0 && keys.z > 0;
                if (ducks)
                    walk.step({ ...keys, x: 0, z: 0, jump: false }, time);
                else walk.step(keys, time);
                you.y = ducks ? -0.42 : 0;
                chase(time, keys);
            } else walk.step(keys, time);
            flutters(time);
            others(time);
            walk.look();
        },

        // What the street reads
        quest,
        get goal(): Text | undefined {
            switch (game.stage) {
                case 'pages':
                    return loose
                        ? game.shut
                            ? goals.catch
                            : goals.shut
                        : goals.pages(game.pages);
                case 'compare':
                case 'opened':
                    return goals.compare;
                case 'meet':
                    return goals.meet;
                case 'climb':
                    return goals.climb;
                case 'roof':
                    return goals.roof(game.signs);
                case 'talk':
                case 'wish':
                    return goals.talk;
            }
        },
        get mark(): Point | undefined {
            if (isBusy()) return;
            if (isOn('pages')) {
                if (game.pages === 0) return { ...FIRST, y: 1 };
                if (!loose) return;
                return game.shut
                    ? { ...sheet, y: sheet.y + 0.8 }
                    : { ...PLACES.big, y: 2.1 };
            }
            if (isOn('climb')) return { x: LADDER.x, z: -1.3, y: 2.2 };
            if (isOn('talk')) return { x: quang.x, z: quang.z, y: 2.4 };
        },
        get busy() {
            return isBusy();
        },
        get done() {
            return isOn('done');
        },
        get isNew() {
            return isOn('pages') && game.pages === 0;
        },
        get shot(): Run['shot'] {
            if (isOn('roof')) return { zoom: 1.05 };
            if (scene === 'grows')
                return closeUp({ x: 27.6, y: 1.15, z: -1 }, 7.2, {
                    pitch: 0.2,
                });
            if (isOn('meet'))
                return closeUp(
                    { x: scene === 'goes' ? 26.6 : 27.2, y: 0.95, z: -0.2 },
                    7,
                    { pitch: 0.34 },
                );
            if (isOn('compare') || isOn('opened'))
                return closeUp({ x: 27.4, y: 0.9, z: -0.9 }, 7, {
                    pitch: 0.36,
                });
            if (isOn('wish') || (isOn('talk') && isBusy()))
                return closeUp({ x: PICTURE.x + 1.2, y: 1, z: -0.9 }, 5.6, {
                    pitch: 0.28,
                });
            return { zoom: 0.95 };
        },
        get pose() {
            return { digs: ducks || fall?.kind === 'bump' };
        },
        sky: SKIES.day,
        get tune() {
            if (isOn('roof') || isOn('climb')) return 'last';
            if (reads !== undefined || isBusy()) return 'film';
            return isOn('talk') ? 'sea' : 'sly';
        },
        get train(): TrainLook {
            const { stage, pages } = game;
            const late = isOn('roof') || isOn('talk') || isOn('wish');
            return {
                minutes:
                    stage === 'pages'
                        ? 22 + pages * 2
                        : late || isOn('done')
                          ? 36
                          : 31,
                speed: 1,
                dark: false,
                hands: false,
                suitcase: 'rack',
                window: game.shut ? 'shut' : 'open',
                sea: true,
                bread: 'whole',
                box: 'shut',
                pot: true,
                grown,
            };
        },
        /** Both are the puzzle, or come before the answer. */
        hidesMeaning: () => false,
        save: () => store.save(game),
        probe: () => ({
            game,
            reads,
            loose,
            sheet: { ...sheet },
            scene,
            grown,
            front,
            bell,
            rings,
            ducks,
            falls: fall?.kind,
            compares: isOn('compare') && given,
            near: walk.near?.kind,
            what: walk.near?.id,
            asking: asking.ask?.id,
            reason: asking.reason?.text.en,
            clock: walk.clock,
            quang: { x: quang.x, z: quang.z },
            ...you,
        }),
    };
}
export type TornRun = ReturnType<typeof createRun>;
export const pageAt = (id: PlaceId) => HIDES[id];
