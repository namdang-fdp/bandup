/** Chapter 2, frame by frame: what has changed, and a conductor who wants to see a ticket. */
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
import { type Spot } from '../../../../street/logic/spot';
import { createWait } from '../../../../street/play-boss/engine/part';
import { createAsking } from '../../place/engine/asking';
import { createLoop } from '../../place/engine/loop';
import type { TrainLook } from '../../place/engine/look';
import { closeUp } from '../../place/engine/view';
import {
    AN,
    BEGIN,
    BREAD,
    carOf,
    CUPS,
    HOURGLASS,
    KHOA,
    LIST,
    LOCKER,
    PICTURE,
    POT,
    QUANG,
    RACK,
    SPOON,
    SUITCASE,
    TABLES,
    VY,
    WINDOW,
} from '../../place/map';
import { SKIES } from '../../place/sky';
import { miss } from '../../play-1/logic/game';
import { hideIn, map } from '../data/map';
import {
    asks,
    CHANGES,
    goals,
    meeting,
    quest,
    said,
    same,
    searching,
    thoughts,
    words,
    type Change,
    type Same,
} from '../data/talk';
import { find, isTaken, sees, store, type Differences } from '../logic/game';
import { createPatrol } from './patrol';

export type Keys = Input & { hold?: boolean };
const STILL: Keys = { x: 0, z: 0, run: false, jump: false, use: false };
/** Seconds until he is sure that it is you. */
const SURE = 1;
/** Seconds he leaves you alone after you have answered. */
const MERCY = 90;
/** Without a find for so long, an arrow shows the way. */
const STUCK = 50;
/** A quarter past five comes slowly today: there is no tunnel in this chapter. */
const PACE = 0.06;

/** Where you stand to touch them. */
export const PLACES: Record<Change | Same, Point> = {
    suitcase: { ...RACK, z: -1.5, y: 1.9 },
    window: { ...WINDOW, z: -1.5, y: 1.6 },
    picture: { ...PICTURE, z: -1.5, y: 1.75 },
    bread: { ...BREAD, z: -1.4, y: 1.25 },
    soup: { ...POT, z: -1.4, x: POT.x + 0.35, y: 1.35 },
    cups: { ...CUPS, z: -1.4, y: 1.45 },
    spoon: { ...SPOON, z: -1.4, y: 1.45 },
    seats: { x: 12.4, z: 1.4, y: 0.9 },
    glass: { ...HOURGLASS, z: -1.3, y: 1.4 },
    flowers: { ...TABLES[0], y: 1.2 },
};
const IN_KITCHEN: readonly Same[] = ['soup', 'cups', 'spoon'];
const ELSEWHERE: readonly Same[] = ['seats', 'glass', 'flowers'];

export type Near = Target &
    (
        | { kind: 'change'; id: Change }
        | { kind: 'same'; id: Same }
        | { kind: 'list' | 'hide' | 'out' | 'vy' | 'locker' }
    );
export type Event =
    | StreetEvent
    | { type: 'note'; note: Text }
    /** He has come where he said, so now you may know what it meant. */
    | { type: 'there'; line: Line }
    /** It is dark for a moment, and you are somewhere else. */
    | { type: 'cut' }
    | { type: 'tune' }
    | { type: 'over' };
type Round = { line: Line; known: boolean };

export function createRun(start: Differences, emit: (event: Event) => void) {
    let game = start;
    let talks = false;
    /** You hold the old photo up, or it comes up by itself for so many seconds. */
    let holds = false;
    let flash = 0;
    let looked = 0;
    let hidden = false;
    let seen = 0;
    let mercy = 0;
    let warned = start.found.length > 1;
    let reads = false;
    let stuck = 0;
    let locker = false;
    /** He comes to you. */
    let comes = false;
    /** He is about to take you to the first carriage. */
    let led = false;
    let round: Round | undefined;
    const loop = createLoop(6);
    const wait = createWait(() => talks);
    let then: (() => void) | undefined;
    const after = (most: number, next: () => void, least = 0.4) => {
        then = next;
        wait.for(most, least);
    };
    const people: Record<'khoa' | 'an' | 'vy', Person> = {
        khoa: person({ ...KHOA, z: -1.36 }),
        an: person({ ...AN, z: -1.36 }),
        vy: person(VY),
    };
    const change = (to: Differences) => {
        if (to === game) return;
        game = to;
        emit({ type: 'mission' });
    };
    const say = (...lines: readonly Line[]) => emit({ type: 'say', lines });
    const effect = (name: string, at: Spot = you) =>
        emit({ type: 'effect', name, at });
    const asking = createAsking({
        emit,
        missed: () => game.missed,
        onMiss: (id) => {
            change(miss(game, id));
            // The photo shows once more what has changed.
            if (CHANGES.some((each) => each === id)) flash = 1.6;
        },
    });
    const patrol = createPatrol(
        ({ line }) => {
            round = { line, known: false };
            say(line);
        },
        () => {
            if (!round) return;
            round = { ...round, known: true };
            emit({ type: 'there', line: round.line });
        },
    );
    const { quang } = patrol;
    /** He is on his round as soon as you have found the first thing. */
    const isOut = () => game.stage === 'find' && game.found.length > 0;

    const walk = createWalker<Near>(map, emit, {
        at: BEGIN,
        *targets(): Generator<Near> {
            if (asking.on || reads || comes || locker) return;
            const { stage, found, read } = game;
            if (hidden) {
                yield {
                    kind: 'out',
                    x: you.x,
                    z: you.z,
                    y: 1.5,
                    word: words.out,
                    tells: true,
                };
                return;
            }
            if (stage === 'find') {
                const list = { ...LIST, y: 1.9, z: -1.5 };
                yield { kind: 'list', ...list, word: words.read, tells: true };
                for (const id of CHANGES)
                    if (!found.includes(id))
                        yield {
                            kind: 'change',
                            id,
                            ...PLACES[id],
                            // In the kitchen the English tells which one it is.
                            word: id === 'bread' ? asks.bread.item : words.look,
                            tells: true,
                        };
                for (const id of [...(read ? IN_KITCHEN : []), ...ELSEWHERE])
                    yield {
                        kind: 'same',
                        id,
                        ...PLACES[id],
                        word: same[id].word,
                        tells: true,
                    };
                const hide = hideIn(carOf(you.x));
                if (hide && found.length)
                    yield {
                        kind: 'hide',
                        ...hide,
                        z: hide.z - 0.4,
                        y: 1.15,
                        word: words.hide,
                        tells: true,
                    };
            }
            if (stage === 'vy')
                yield {
                    kind: 'vy',
                    ...VY,
                    z: VY.z + 0.4,
                    y: 1.6,
                    word: words.talk,
                    tells: true,
                };
            if (stage === 'locker')
                yield {
                    kind: 'locker',
                    ...LOCKER,
                    z: LOCKER.z + 0.5,
                    y: 2.3,
                    word: words.open,
                    tells: true,
                };
        },
        act(near) {
            if (near.kind === 'change') touch(near.id);
            else if (near.kind === 'same') {
                effect('empty');
                if (IN_KITCHEN.includes(near.id)) say(said.list);
                asking.why(same[near.id].note, false, 9);
            } else if (near.kind === 'list') {
                reads = true;
                effect('page');
                emit({ type: 'tune' });
            } else if (near.kind === 'hide') {
                const spot = hideIn(carOf(you.x));
                if (!spot) return;
                hidden = true;
                effect('page');
                walk.put(spot, Math.PI / 5);
            } else if (near.kind === 'vy') {
                walk.put({ x: VY.x - 1, z: 0.1 }, 2.4);
                asking.question(asks.vy, () => {
                    emit({ type: 'note', note: said.since });
                    after(10, () => {
                        change({ ...game, stage: 'locker' });
                        asking.why(thoughts.locker, undefined, 16);
                    });
                });
            } else if (near.kind === 'locker') open();
        },
    });
    const { you } = walk;
    you.face = BEGIN.face;

    function touch(id: Change) {
        if (id === 'bread' && !game.read)
            return void asking.why(thoughts.noList, undefined, 10);
        asking.question(asks[id], () => {
            change(find(game, id));
            stuck = 0;
            effect('coin');
            emit({ type: 'note', note: asks[id].item });
            const own = id === 'picture' ? undefined : said[id];
            after(7, () => {
                if (own) say(own);
                after(9, () => next(id), own ? 1.2 : 0.2);
            });
        });
    }
    /** What this means, and what comes now. */
    function next(id: Change) {
        if (game.stage === 'vy') {
            say(said.helps);
            asking.why(thoughts.all, undefined, 18);
            return;
        }
        asking.why(thoughts[id], undefined, 11);
        if (game.found.length > 1) return;
        patrol.home();
        after(3, () => asking.why(thoughts.hide, undefined, 18), 2.5);
    }
    function open() {
        locker = true;
        asking.hush();
        effect('thud', LOCKER);
        walk.put({ x: LOCKER.x + 1.35, z: -0.5 }, -2.6);
        emit({ type: 'tune' });
        after(
            2.6,
            () => {
                say(said.sea);
                after(
                    8,
                    () => {
                        say(said.lines);
                        after(
                            8,
                            () => {
                                change({ ...game, stage: 'done' });
                                emit({ type: 'over' });
                            },
                            3,
                        );
                    },
                    2.5,
                );
            },
            2.4,
        );
    }
    function call() {
        seen = 0;
        comes = true;
        effect('punch', quang);
        change({ ...game, caught: game.caught + 1 });
    }
    function answerHim() {
        comes = false;
        say(said.caught);
        asking.question(asks.ticket, () => {
            // From the right answer on, not only when he has said his piece.
            mercy = MERCY;
            patrol.resume();
            led = isTaken(game);
            after(8, () => {
                if (!led) return asking.why(thoughts.free, undefined, 8);
                led = false;
                emit({ type: 'cut' });
                walk.put({ x: 6.6, z: 0.7 }, Math.PI / 2);
                patrol.home(12);
                mercy = MERCY / 3;
                asking.why(thoughts.brought, undefined, 14);
            });
        });
    }
    if (game.stage === 'compare') asking.why(thoughts.start, undefined, 20);
    // The page was loaded again
    if (game.stage === 'find') walk.put({ x: 11.4, z: 0.3 }, BEGIN.face);
    if (isOut()) patrol.home(5);
    if (game.stage === 'vy') walk.put({ x: 30.8, z: 0.3 }, BEGIN.face);
    if (game.stage === 'locker') walk.put({ x: 40.8, z: 0.3 }, BEGIN.face);
    if (game.stage === 'done') {
        walk.put({ x: LOCKER.x + 1.35, z: -0.5 }, -2.6);
        locker = true;
    }

    /** What he sees of you. */
    function watch(time: number) {
        mercy = Math.max(0, mercy - time);
        const now = !hidden && !mercy && sees(quang, you);
        const before = seen;
        seen = Math.max(0, Math.min(SURE, seen + (now ? time : -time * 0.7)));
        if (now && !before) effect('step');
        if (seen >= SURE) call();
    }
    function others(time: number) {
        const { khoa, an, vy } = people;
        for (const each of [khoa, an]) stand(each, time);
        lookAt(vy, you, time);
        if (comes) {
            const near = {
                x: you.x + (quang.x < you.x ? -1.1 : 1.1),
                z: you.z,
            };
            if (walkTo(quang, near, 4.2, time)) answerHim();
        } else if (asking.ask?.id === 'ticket') lookAt(quang, you, time);
        else if (!isOut()) {
            if (game.stage === 'find' || game.stage === 'compare')
                lookAt(quang, you, time);
            else if (walkTo(quang, QUANG, 2.2, time)) lookAt(quang, you, time);
        }
    }
    function greet() {
        if (game.met || game.found.length < 2 || asking.on || talks) return;
        // He calls you from anywhere in his carriage: few come past him again.
        if (then || comes || hidden || carOf(you.x) !== 2) return;
        if (isOut() && carOf(quang.x) === 2 && !mercy) return;
        walk.put({ x: KHOA.x + 1.1, z: -0.2 }, -2.4);
        say(said.met);
        asking.choose(meeting, () => change({ ...game, met: true }));
    }
    Object.assign(quang, person(QUANG));
    if (isOut()) patrol.home(5);

    return {
        walk,
        you,
        people,
        quang,
        asking,
        get game() {
            return game;
        },
        /** The photo of the last round is up. */
        get old() {
            return (holds && !asking.on && !reads && !hidden) || flash > 0;
        },
        compare(on: boolean) {
            holds = on;
        },
        get hidden() {
            return hidden;
        },
        /** From 0 to 1: then he comes. */
        get seen() {
            return seen / SURE;
        },
        get mercy() {
            return mercy;
        },
        get round() {
            return isOut() ? round : undefined;
        },
        get isOut() {
            return isOut();
        },
        get reads() {
            return reads;
        },
        /** The list is read. */
        close() {
            if (!reads) return;
            reads = false;
            effect('page');
            if (!game.read) asking.why(thoughts.compareList, undefined, 14);
            change({ ...game, read: true });
        },
        get locker() {
            return locker;
        },
        timed: (on: boolean) => asking.timed(on),
        talks(on: boolean) {
            talks = on;
            asking.talks(on);
        },
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            if (game.stage !== 'done')
                game = { ...game, time: game.time + time };
            asking.step(time);
            flash = Math.max(0, flash - time);
            if (wait.step(time)) {
                const now = then;
                then = undefined;
                now?.();
            }
            loop.step(time, PACE, 19);
            const stands = asking.on || reads || comes || led || locker;
            if (stands) walk.wait(time);
            else if (hidden) {
                walk.wait(time);
                if (keys.use) {
                    hidden = false;
                    const { x, z } = you;
                    walk.put({ x, z: z - 0.85 }, Math.PI);
                    effect('page');
                }
            } else walk.step(keys, time);
            if (game.stage === 'done') walk.step(STILL, 0);

            const { stage } = game;
            if (stage === 'compare') {
                const near = Math.abs(you.x - SUITCASE.x) < 4.2;
                looked = holds && near ? looked + time : 0;
                if (looked > 0.5) {
                    change({ ...game, stage: 'find' });
                    asking.why(thoughts.first, undefined, 16);
                }
            }
            if (stage === 'find' && !stands) {
                stuck += time;
                // Nothing of his goes on while you read or answer.
                if (isOut()) {
                    patrol.step(time, talks);
                    watch(time);
                    if (hidden) warned = true;
                }
                if (carOf(you.x) === 4 && !game.read && !game.missed.kitchen) {
                    change(miss(game, 'kitchen'));
                    asking.why(thoughts.kitchen, undefined, 14);
                }
            }
            greet();
            others(time);
            walk.look();
        },

        // What the street reads
        quest,
        get goal() {
            const { stage, found } = game;
            if (stage === 'compare') return goals.compare;
            if (stage === 'find')
                return found.length ? searching(found.length) : goals.first;
            return stage === 'done' ? undefined : goals[stage];
        },
        get mark(): Point | undefined {
            if (asking.on || reads || comes || locker || hidden) return;
            const { stage, found, read } = game;
            if (stage === 'compare') return { ...SUITCASE, y: 1.3 };
            if (stage === 'vy') return { ...VY, y: 1.9 };
            if (stage === 'locker') return { ...LOCKER, y: 2.6 };
            if (stage !== 'find') return;
            if (!found.length) return { ...PLACES.suitcase, y: 2.5 };
            const car = carOf(you.x);
            const hide = hideIn(car);
            // The first time he comes, you see where to go.
            if (!warned && hide && patrol.to === car)
                return { ...hide, y: 1.5 };
            if (car === 4 && !read) return { ...LIST, y: 2.1 };
            if (stuck < STUCK) return;
            const next = CHANGES.find((id) => !found.includes(id))!;
            return next === 'bread' && !read
                ? { ...LIST, y: 2.1 }
                : { ...PLACES[next], y: PLACES[next].y + 0.4 };
        },
        get busy() {
            return asking.on || reads || comes || locker;
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return game.stage === 'compare';
        },
        get shot(): Run['shot'] {
            if (locker)
                return closeUp(
                    game.stage === 'done'
                        ? { x: LOCKER.x - 1.9, y: 1.05, z: LOCKER.z + 0.5 }
                        : { x: LOCKER.x - 0.1, y: 1.05, z: LOCKER.z + 0.5 },
                    5.4,
                    { pitch: 0.2 },
                );
            const { ask, pick } = asking;
            if (pick) return { talk: people.khoa };
            if (ask?.id === 'vy') return { talk: people.vy };
            if (ask?.id === 'ticket') return { talk: quang };
            if (ask) {
                const at = PLACES[ask.id as Change];
                return closeUp({ x: at.x, y: 1, z: -1.2 }, 6.2, {
                    pitch: 0.4,
                });
            }
            return { zoom: 0.95 };
        },
        get pose() {
            return {
                shows:
                    holds && !hidden ? { x: you.x, z: you.z + 1 } : undefined,
            };
        },
        sky: SKIES.day,
        get tune() {
            if (locker) return 'film';
            return isOut() ? 'sly' : 'ride';
        },
        get train(): TrainLook {
            const old = (holds && !asking.on && !hidden) || flash > 0;
            return {
                minutes: loop.minutes,
                speed: 1,
                dark: false,
                hands: true,
                suitcase: old ? 'aisle' : 'rack',
                window: old ? 'open' : 'shut',
                sea: old,
                bread: 'cut',
                locker,
            };
        },
        nudge(): Line | undefined {
            if (game.stage === 'find' && game.found.length)
                return {
                    who: 'bu',
                    en: 'Hold Q and look around.',
                    vi: 'Giữ Q rồi nhìn quanh xem có gì khác ảnh không.',
                };
        },
        /** Where he goes is for you to find out. */
        hidesMeaning: (line: Line) =>
            line.en === round?.line.en && !round.known,
        things: () => [{ ...people.vy, y: 1.2, size: 0.5 }],
        save: () => store.save(game),
        probe: () => ({
            game,
            hidden,
            seen,
            mercy,
            comes,
            reads,
            quang: { x: quang.x, z: quang.z },
            phase: patrol.phase,
            to: patrol.to,
            near: walk.near?.kind,
            id: walk.near?.id,
            asking: asking.ask?.id ?? asking.pick?.id,
            reason: asking.reason?.text.en,
            clock: walk.clock,
            ...you,
        }),
    };
}
export type DifferencesRun = ReturnType<typeof createRun>;
