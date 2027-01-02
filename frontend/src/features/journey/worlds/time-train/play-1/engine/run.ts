/** Chapter 1, frame by frame: the tunnel, four people, and three photos in the dark. */
import type { Input } from '@/features/town/engine/player';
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
import { createAsking } from '../../place/engine/asking';
import type { TrainLook } from '../../place/engine/look';
import { createLoop } from '../../place/engine/loop';
import type { RiderPose } from '../../place/components/riders';
import { closeUp } from '../../place/engine/view';
import {
    AISLE,
    AN,
    BEGIN,
    CLOCK,
    CORDS,
    KHOA,
    QUANG,
    TABLES,
    VY,
} from '../../place/map';
import { trainMap } from '../../place/carriages';
import { SKIES } from '../../place/sky';
import { DARK, TUNNEL } from '../../place/logic/time';
import {
    asking as askingGoal,
    asks,
    goals,
    misses,
    photos,
    PHOTOS,
    quest,
    said,
    shooting,
    thoughts,
    told,
    WITNESSES,
    type PhotoId,
    type Witness,
} from '../data/talk';
import {
    flash,
    FLASHES,
    heard,
    keep,
    miss,
    MOMENTS,
    store,
    type Tunnel,
} from '../logic/game';

export type Keys = Input & { hold?: boolean };
const STILL: Keys = { x: 0, z: 0, run: false, jump: false, use: false };
export const map = trainMap();
/** Where you stand at 5:18 with the camera in your paws. */
const READY = { x: 20.6, z: 0.3, face: Math.PI / 2 };
/** When you are back at a quarter past five, and how long you have to get there. */
const EARLY = 18;

export type Near = Target &
    (
        | { kind: 'clock' }
        | { kind: 'witness'; id: Witness }
        | { kind: 'camera' }
        | { kind: 'cord' }
        | { kind: 'flash' }
    );
export type Event =
    | StreetEvent
    /** A photo that shows something. */
    | { type: 'photo'; id: PhotoId }
    /** One that shows nothing. */
    | { type: 'nothing' }
    | { type: 'noise'; id: PhotoId }
    | { type: 'note'; note: Text; by: Text }
    | { type: 'tune' }
    | { type: 'over' };
/** What you look at, while nothing else goes on. */
type Shown =
    | { kind: 'photo'; id: PhotoId; left: number; was: Spot }
    | { kind: 'memory'; who: Witness }
    | { kind: 'clock' }
    | { kind: 'review'; n: number };

const NAMES: Record<Witness, Text> = {
    an: { en: 'An', vi: 'An' },
    vy: { en: 'Ms. Vy', vi: 'Chị Vy' },
    khoa: { en: 'Khoa', vi: 'Khoa' },
    quang: { en: 'Mr. Quang', vi: 'Chú Quang' },
};
/** What the memory of each of them looks like, and where. */
export const MEMORIES: Record<
    Witness,
    { at: Person; pose: RiderPose; look: Point; far: number }
> = {
    an: {
        at: person({ ...AN, z: -1.36, face: 0.6 }),
        pose: 'sits',
        look: { x: AN.x + 0.4, y: 0.7, z: -1.2 },
        far: 5.2,
    },
    vy: {
        at: person({ x: TABLES[1].x + 0.3, z: -0.35, face: -1.1 }),
        pose: 'slips',
        look: { x: TABLES[1].x + 1.2, y: 0.9, z: -0.9 },
        far: 6.6,
    },
    khoa: {
        at: person({ ...KHOA, z: -1.36 }),
        pose: 'sits',
        look: { x: KHOA.x + 0.6, y: 0.7, z: -0.8 },
        far: 5.4,
    },
    quang: {
        at: person({ x: 7, z: -0.5, face: 0.2 }),
        pose: 'calm',
        look: { x: 7, y: 0.8, z: -0.8 },
        far: 5.4,
    },
};
/** How near the steps are, from far to next to you. */
const TREADS = [
    { far: 2.4, name: 'tread3' },
    { far: 6, name: 'tread2' },
    { far: 14, name: 'tread1' },
];

/** Who walks through the dark, so many seconds after the lights went out. */
export function walkerAt(seconds: number): number | undefined {
    if (seconds < 0) return;
    if (seconds < 2.8) return 12 + (seconds / 2.8) * (CLOCK.x - 12);
    if (seconds < 6.2) return CLOCK.x;
    const x = CLOCK.x - (seconds - 6.2) * 2.9;
    return x > 3 ? x : undefined;
}

export function createRun(start: Tunnel, emit: (event: Event) => void) {
    let game = start;
    let talks = false;
    let shown: Shown | undefined;
    /** Seconds since the lights went out. */
    let dark: number | undefined;
    let flashes = FLASHES;
    let light = 0;
    let bumped = false;
    let warned = false;
    /** The hands are gone in this loop. */
    let gone = false;
    let looked = false;
    const greeted = new Set<string>();
    let step = 0;
    const heardNow = new Set<PhotoId>();
    const loop = createLoop(0);
    const wait = createWait(() => talks);
    let then: (() => void) | undefined;
    /** Goes on when all is said. */
    const after = (most: number, next: () => void, least = 0.4) => {
        then = next;
        wait.for(most, least);
    };
    const people: Record<Witness, Person> = {
        quang: person(QUANG),
        khoa: person({ ...KHOA, z: -1.36 }),
        an: person({ ...AN, z: -1.36 }),
        vy: person({ x: 29.4, z: 0.5, face: -Math.PI / 2 }),
    };

    const change = (to: Tunnel) => {
        if (to === game) return;
        game = to;
        emit({ type: 'mission' });
    };
    const say = (...lines: readonly Line[]) => emit({ type: 'say', lines });
    const effect = (name: string, at: { x: number; z: number } = walk.you) =>
        emit({ type: 'effect', name, at });
    const asking = createAsking({
        emit,
        missed: () => game.missed,
        onMiss: (id) => change(miss(game, id)),
    });

    const walk = createWalker<Near>(map, emit, {
        at: BEGIN,
        *targets(): Generator<Near> {
            if (shown || asking.on || loop.back !== undefined) return;
            const { stage } = game;
            if (stage === 'tour' && dark === undefined && !looked)
                yield {
                    kind: 'clock',
                    ...CLOCK,
                    z: CLOCK.z + 0.75,
                    word: { en: 'Look at the clock', vi: 'Xem đồng hồ' },
                    tells: true,
                };
            if (stage === 'ask')
                for (const id of WITNESSES)
                    if (!game.asked.includes(id))
                        yield {
                            kind: 'witness',
                            id,
                            x: people[id].x,
                            z: people[id].z + 0.45,
                            y: 1.5,
                            word: 'talk',
                            tells: true,
                        };
            if (stage === 'borrow' && !game.camera)
                yield {
                    kind: 'camera',
                    x: KHOA.x,
                    z: KHOA.z + 0.5,
                    y: 1.5,
                    word: { en: 'Ask for the camera', vi: 'Mượn máy ảnh' },
                    tells: true,
                };
            const pulls =
                (stage === 'borrow' && game.camera) ||
                (stage === 'photos' && dark === undefined && gone);
            const empty =
                stage === 'photos' &&
                dark !== undefined &&
                !flashes &&
                game.photos.length < PHOTOS.length;
            if (pulls || empty)
                for (const [i, cord] of CORDS.entries())
                    yield {
                        kind: 'cord',
                        id: `${i}`,
                        ...cord,
                        z: cord.z + 0.5,
                        word: { en: 'Pull the cord', vi: 'Kéo dây đỏ' },
                        tells: true,
                    };
            if (stage === 'photos' && dark !== undefined && flashes)
                yield {
                    kind: 'flash',
                    x: walk.you.x,
                    z: walk.you.z,
                    y: 1.25,
                    word: { en: 'Flash', vi: 'Chớp đèn' },
                    tells: true,
                };
        },
        act(near) {
            if (near.kind === 'clock') {
                looked = true;
                shown = { kind: 'clock' };
                asking.why(thoughts.clock, undefined, 6);
                loop.on(TUNNEL, 3.2);
                effect('cluck');
            } else if (near.kind === 'witness') {
                const { id } = near;
                // Next to them, so you see both faces
                walk.put({ x: people[id].x - 1, z: people[id].z + 0.75 }, 2.4);
                asking.question(asks[id], () => {
                    shown = { kind: 'memory', who: id };
                    after(
                        11,
                        () => {
                            shown = undefined;
                            change(heard(game, id));
                            emit({
                                type: 'note',
                                note: told[id],
                                by: NAMES[id],
                            });
                            const all = game.stage === 'borrow';
                            asking.why(
                                all ? thoughts.camera : thoughts[id],
                                undefined,
                                all ? 14 : 10,
                            );
                        },
                        3,
                    );
                });
            } else if (near.kind === 'camera') {
                change({ ...game, camera: true });
                effect('coin');
                say(said.camera);
                asking.why(thoughts.cord, undefined, 16);
            } else if (near.kind === 'cord') rewind(EARLY);
            else shoot();
        },
    });
    const { you } = walk;
    you.face = BEGIN.face;

    function rewind(to: number) {
        effect('whistle');
        effect('back');
        asking.hush();
        dark = undefined;
        emit({ type: 'tune' });
        loop.rewind(to);
    }
    function shoot() {
        if (dark === undefined || !flashes) return;
        flashes--;
        light = 0.3;
        effect('flash');
        const result = flash(game, you, dark);
        if (result.kind === 'photo') {
            const { id } = result;
            light = 0;
            shown = { kind: 'photo', id, left: 3.4, was: { ...you } };
            // Whoever holds the camera is not in the picture.
            walk.put({ x: you.x + (id === 'hand' ? -5 : 5), z: 1 });
            change(keep(game, id));
            asking.why(photos[id].next, true, 10);
            emit({ type: 'photo', id });
            return;
        }
        effect('empty');
        emit({ type: 'nothing' });
        if (result.kind === 'early') say(said.early);
        asking.why(misses[flashes ? result.kind : 'empty'], false, 8);
        emit({ type: 'mission' });
    }
    /** The lights go out. */
    function enter() {
        dark = 0;
        bumped = false;
        heardNow.clear();
        effect('tunnel');
        emit({ type: 'tune' });
        if (game.stage === 'tour') {
            shown = undefined;
            say(said.tunnel);
        }
    }
    /** And on again. */
    function leave() {
        dark = undefined;
        gone = true;
        loop.set(TUNNEL + 6);
        emit({ type: 'tune' });
        if (game.stage === 'tour') {
            shown = { kind: 'clock' };
            say(said.hands, said.where);
            asking.why(thoughts.heard, undefined, 12);
            after(
                9,
                () => {
                    shown = undefined;
                    loop.on(40, 2.6);
                    step = 1;
                },
                4,
            );
        } else if (game.photos.length === PHOTOS.length) review();
        else {
            change({ ...game, failed: game.failed + 1 });
            asking.why(misses.over, undefined, 14);
        }
    }
    function review() {
        change({ ...game, stage: 'review' });
        gone = true;
        loop.set(TUNNEL + 6);
        walk.put({ x: 22, z: 1 }, Math.PI / 2);
        asking.hush();
        const lines = [said.order, said.glove, said.hook];
        const show = (n: number) => {
            shown = { kind: 'review', n };
            say(lines[n]);
            after(
                8,
                () => {
                    if (n < 2) return show(n + 1);
                    shown = undefined;
                    change({ ...game, stage: 'done' });
                    emit({ type: 'over' });
                },
                3.6,
            );
        };
        show(0);
    }
    /** Everybody where they are right after the tunnel. */
    function light5_26() {
        loop.set(TUNNEL + 6);
        gone = true;
        Object.assign(people.vy, person(VY));
    }
    /** At the door again, and the tunnel has just gone by. */
    function beginAsking() {
        walk.put(BEGIN, BEGIN.face);
        light5_26();
        asking.why(thoughts.ask, undefined, 14);
    }
    function beginPhotos() {
        change({ ...game, stage: 'photos' });
        walk.put(READY, READY.face);
        loop.set(EARLY);
        gone = false;
        flashes = FLASHES;
        dark = undefined;
        Object.assign(people.vy, person({ x: 31, z: -0.4, face: -1.4 }));
        if (!game.photos.length) asking.why(thoughts.first, undefined, 12);
    }

    /* The page was loaded again */
    if (game.stage === 'ask' || game.stage === 'borrow') {
        walk.put(game.asked.length ? { x: 12, z: 0.4 } : BEGIN, BEGIN.face);
        light5_26();
    }
    if (game.stage === 'photos') beginPhotos();
    if (game.stage === 'review') review();
    if (game.stage === 'done') {
        gone = true;
        loop.set(39);
        walk.put({ x: 27.2, z: 0 }, Math.PI);
    }

    function inTheDark(time: number) {
        if (dark === undefined || shown?.kind === 'photo') return;
        const before = dark;
        dark += time;
        loop.set(TUNNEL + dark / 3);
        for (const id of PHOTOS) {
            const { at, spot } = MOMENTS[id];
            if (before < at && dark >= at) {
                heardNow.add(id);
                effect({ hand: 'cluck', slip: 'slip', box: 'tip' }[id], spot);
                emit({ type: 'noise', id });
            }
        }
        const x = walkerAt(dark);
        if (x !== undefined) {
            const far = Math.hypot(you.x - x, you.z);
            const moves = walkerAt(before) !== x;
            if (moves && Math.floor(dark * 3.4) !== Math.floor(before * 3.4)) {
                const tread = TREADS.find((each) => far < each.far);
                if (tread) effect(tread.name, { x, z: 0 });
            }
            const hit =
                moves && !bumped && far < 0.75 && Math.abs(you.z) < AISLE;
            if (hit && game.stage === 'photos') {
                bumped = warned = true;
                flashes = Math.max(0, flashes - 1);
                effect('bump');
                walk.put({ x: you.x, z: 0.9 });
                asking.why(misses.bumped, false, 8);
            }
        }
        if (dark >= DARK) leave();
    }
    function tour(keys: Keys, time: number) {
        const { at, over } = loop.step(time, 1, 19);
        if (at) walk.put(at, at.face);
        if (over) {
            step = 0;
            change({ ...game, stage: 'ask' });
            beginAsking();
            say(said.again);
            return;
        }
        if (loop.back !== undefined) return walk.wait(time);
        if (step === 1 && !loop.jumps) {
            step = 2;
            effect('brake');
            effect('slam');
            after(1.6, () => rewind(0), 1.4);
        }
        if (looked && dark === undefined && !gone && !loop.jumps) enter();
        if (shown || step) return walk.wait(time);
        loop.mark(you, time);
        walk.step(keys, time);
        const greet = (who: string, x: number, line: Line) => {
            if (greeted.has(who) || you.x < x || talks || dark !== undefined)
                return;
            greeted.add(who);
            say(line);
        };
        greet('an', 15.3, said.pebble);
        greet('vy', 21.5, said.soup);
    }
    function photo(keys: Keys, time: number) {
        if (shown?.kind === 'photo') {
            walk.wait(time);
            shown.left -= time;
            if (shown.left <= 0) {
                walk.put(shown.was);
                shown = undefined;
            }
            return;
        }
        light = Math.max(0, light - time);
        const { at, over } = loop.step(time, 1, TUNNEL + (gone ? 19 : 0));
        if (at) walk.put(at, at.face);
        if (over) return beginPhotos();
        if (loop.back !== undefined) return walk.wait(time);
        if (dark === undefined && !gone && loop.minutes >= TUNNEL) enter();
        loop.mark(you, time);
        walk.step(keys, time);
        inTheDark(time);
    }
    function moves(time: number) {
        const { quang, khoa, an, vy } = people;
        for (const each of [khoa, an]) stand(each, time);
        lookAt(quang, you, time);
        const { stage } = game;
        if (stage === 'tour' && dark === undefined && !gone) {
            if (you.x > 21) walkTo(vy, { x: 25.2, z: 0.55 }, 1.5, time);
            else stand(vy, time);
        } else if (stage === 'photos' && dark === undefined && !gone)
            walkTo(vy, { x: 26.2, z: -0.4 }, 0.9, time);
        else if (gone) lookAt(vy, you, time);
    }

    return {
        walk,
        you,
        people,
        asking,
        get game() {
            return game;
        },
        get shown() {
            return shown;
        },
        get dark() {
            return dark;
        },
        get flashes() {
            return flashes;
        },
        get gone() {
            return gone;
        },
        get backwards() {
            return loop.back !== undefined;
        },
        get heardNow(): ReadonlySet<PhotoId> {
            return heardNow;
        },
        /** How near the steps in the dark are, in metres. */
        get steps() {
            const x = dark === undefined ? undefined : walkerAt(dark);
            return x === undefined ? undefined : Math.abs(x - you.x);
        },
        get warned() {
            return warned;
        },
        /** They show you the way after two tunnels without all the photos. */
        get ghosts() {
            return (
                game.stage === 'photos' &&
                game.failed >= 2 &&
                dark !== undefined &&
                shown?.kind !== 'photo'
            );
        },
        timed: (on: boolean) => asking.timed(on),
        talks(on: boolean) {
            talks = on;
            asking.talks(on);
        },
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            const { stage } = game;
            if (stage !== 'done') game = { ...game, time: game.time + time };
            asking.step(time);
            if (wait.step(time)) {
                const next = then;
                then = undefined;
                next?.();
            }
            if (stage === 'tour') {
                tour(keys, time);
                if (game.stage === 'tour') inTheDark(time);
            } else if (stage === 'photos') photo(keys, time);
            else if (stage === 'ask' || stage === 'borrow') {
                const { at, over } = loop.step(time, 0.3, 39);
                if (at) walk.put(at, at.face);
                if (over) beginPhotos();
                else if (loop.back !== undefined || asking.on || shown)
                    walk.wait(time);
                else {
                    loop.mark(you, time);
                    walk.step(keys, time);
                }
            } else walk.step(STILL, time);
            moves(time);
            walk.look();
        },

        // What the street reads
        quest,
        get goal() {
            const { stage } = game;
            if (stage === 'done') return;
            if (loop.back !== undefined) return goals.back;
            if (stage === 'tour')
                return dark !== undefined
                    ? goals.dark
                    : gone
                      ? goals.after
                      : goals.tour;
            if (stage === 'ask') return askingGoal(game.asked.length);
            if (stage === 'borrow')
                return game.camera ? goals.cord : goals.borrow;
            if (stage === 'review') return goals.review;
            return game.photos.length < PHOTOS.length &&
                (gone || (dark !== undefined && !flashes))
                ? goals.cord
                : shooting(game.photos.length);
        },
        get mark(): Point | undefined {
            if (shown || asking.on || loop.back !== undefined) return;
            const { stage } = game;
            const cord = () =>
                CORDS.toSorted((a, b) => away(a, you) - away(b, you))[0];
            if (stage === 'tour')
                return looked ? undefined : { ...CLOCK, y: 2.2 };
            if (stage === 'ask') {
                const id = WITNESSES.find((each) => !game.asked.includes(each));
                return id && { ...people[id], y: 1.75 };
            }
            if (stage === 'borrow')
                return game.camera ? cord() : { ...people.khoa, y: 1.75 };
            if (stage !== 'photos') return;
            const next = PHOTOS.find((id) => !game.photos.includes(id));
            if (next && (gone || !flashes)) return cord();
            // The first one is easy. Later you find out yourself, unless it did not work.
            if (next && (next === 'hand' || game.failed))
                return { ...MOMENTS[next].spot, y: 1.9 };
        },
        get busy() {
            return !!shown || asking.on || loop.back !== undefined;
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return game.stage === 'tour';
        },
        get shot(): Run['shot'] {
            if (shown?.kind === 'clock')
                return closeUp({ ...CLOCK, x: CLOCK.x + 0.3, y: 1.25 }, 5.2, {
                    pitch: 0.24,
                });
            if (shown?.kind === 'memory') {
                const { look, far } = MEMORIES[shown.who];
                return closeUp(look, far);
            }
            if (shown?.kind === 'photo') return PHOTO_SHOTS[shown.id];
            if (shown?.kind === 'review')
                return PHOTO_SHOTS[
                    shown.n ? 'hand' : PHOTOS[Math.floor(review3(walk.clock))]
                ];
            const { ask } = asking;
            if (ask) return { talk: people[ask.id as Witness] };
            return { zoom: dark === undefined ? 0.95 : 0.88 };
        },
        get pose() {
            return {
                shows:
                    game.stage === 'photos' && dark !== undefined
                        ? {
                              x: you.x + Math.sin(you.face),
                              z: you.z + Math.cos(you.face),
                          }
                        : undefined,
            };
        },
        get sky() {
            if (loop.back !== undefined) return SKIES.back;
            if (light > 0) return SKIES.flash;
            if (shown?.kind === 'photo' || shown?.kind === 'review')
                return SKIES.flash;
            return dark === undefined ? SKIES.day : SKIES.tunnel;
        },
        get tune() {
            if (loop.back !== undefined || step) return;
            if (game.stage === 'review' || game.stage === 'done') return 'film';
            return dark === undefined ? 'ride' : 'dark';
        },
        get train(): TrainLook {
            const { stage } = game;
            const pictured =
                shown?.kind === 'photo'
                    ? shown.id
                    : stage === 'review'
                      ? 'box'
                      : undefined;
            const spilled =
                pictured === 'box' ||
                (dark === undefined ? gone : dark >= MOMENTS.box.at);
            const slipped =
                spilled ||
                pictured === 'slip' ||
                (dark !== undefined && dark >= MOMENTS.slip.at);
            return {
                minutes: loop.minutes,
                speed: loop.back !== undefined ? -3.5 : step === 2 ? 0 : 1,
                dark: dark !== undefined || shown?.kind === 'review',
                hands: !gone && !(dark !== undefined && dark >= 3),
                open:
                    pictured === 'hand' ||
                    shown?.kind === 'review' ||
                    (dark !== undefined && dark >= 3 && dark < 6.4),
                suitcase: 'aisle',
                window: 'open',
                box: spilled ? 'tipped' : 'shut',
                soup: spilled
                    ? 1
                    : slipped
                      ? dark === undefined
                          ? 0.2
                          : Math.min(1, 0.2 + (dark - 8) / 7)
                      : 0,
                screw: slipped || (dark !== undefined && dark >= 3),
                pot: gone,
                brake: step === 2,
            };
        },
        nudge(): Line | undefined {
            const { stage } = game;
            if (stage === 'tour')
                return {
                    who: 'bu',
                    en: 'The great clock is in the dining car.',
                    vi: 'Đồng hồ lớn ở toa ăn, đi về bên phải.',
                };
            if (stage === 'photos' && gone)
                return {
                    who: 'bu',
                    en: 'There is a red cord next to every door.',
                    vi: 'Cạnh cửa mỗi toa có một sợi dây đỏ.',
                };
        },
        /** What An and Ms. Vy say tells where and when: that is the puzzle until the photo is there. */
        hidesMeaning: (line: Line) =>
            (line.en === told.an.en && !game.photos.includes('box')) ||
            (line.en === told.vy.en && !game.photos.includes('slip')),
        save: () => store.save(game),
        probe: () => ({
            game,
            dark,
            shown,
            flashes,
            minutes: loop.minutes,
            asking: asking.ask?.id,
            reason: asking.reason?.text.en,
            gone,
            step,
        }),
    };
}
export type TunnelRun = ReturnType<typeof createRun>;

const review3 = (clock: number) => (clock / 1.5) % 3;
/** How each photo is framed. */
export const PHOTO_SHOTS: Record<PhotoId, Run['shot']> = {
    hand: closeUp({ ...CLOCK, y: 1.42 }, 3.1, { pitch: 0.12, yaw: 0.12 }),
    slip: closeUp({ x: TABLES[1].x + 0.1, y: 0.62, z: -0.5 }, 4.6, {
        pitch: 0.3,
        yaw: -0.15,
    }),
    box: closeUp({ x: AN.x + 0.3, y: 0.45, z: -1 }, 4, { pitch: 0.34 }),
};
