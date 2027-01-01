/**
 * A chapter of this world is told stage by stage. A stage is a generator: it says something, waits
 * until you have done something, and ends. The saved game is the stage you are in, so a reload goes
 * back to its beginning, and never further. Knows nothing of drawing, sound or React.
 */
import type { Input } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import type { Line, Text } from '../../../data/types';
import type {
    Point,
    Run,
    Shot,
    Sky,
    StreetEvent,
    StreetMap,
    Target,
} from '../../../street/chapter';
import { createWalker } from '../../../street/engine/walker';
import { count, HELP_AFTER, type Limit } from '../../../street/logic/sentence';
import { angle, away, type Spot } from '../../../street/logic/spot';
import { createWait, STILL } from '../../../street/play-boss/engine/part';
import { between } from '../../../street/play-boss/engine/view';
import { check, type Task, type Verdict } from './task';

export type Keys = Input & { hold?: boolean };
export type Frame = { dt: number; keys: Keys };
/** Something that takes time. `yield` waits for the next frame. */
export type Beat<T = void> = Generator<void, T, Frame>;

export type Saved = {
    v: number;
    /** The stage you are in. `done` is after the last one. */
    at: string;
    /** Wrong answers, by task. */
    missed: Record<string, number>;
    /** What was said right, by task. */
    said: Record<string, string>;
    time: number;
};
export const fresh = (): Saved => ({
    v: 1,
    at: '',
    missed: {},
    said: {},
    time: 0,
});

export type Offer = Target & {
    /** E at it. Without this, a stage is waiting for it. */
    act?: () => void;
};
export type TaleEvent =
    | StreetEvent
    /** Something on the panels is different. */
    | { type: 'turn' }
    /** An answer. `right` is false for one that costs nothing too. */
    | { type: 'answer'; task: Task; verdict: Verdict; misses: number }
    /** You did something, and it was right or wrong. */
    | { type: 'judged'; right: boolean }
    /** The notebook should help, or has helped. */
    | { type: 'help'; page?: number }
    /** It is dark for a moment. */
    | { type: 'cut' }
    | { type: 'over' };

export type Stage = {
    id: string;
    goal?: Text | (() => Text);
    /** Where Bu is when a reload starts here. */
    from: Spot & { face?: number };
    play: () => Beat;
};

/** The last answer, as it is shown. */
export type Told = Verdict & {
    task: string;
    meaning?: string;
    n: number;
    /** It was something you did, not something you said: no panel is open. */
    done?: boolean;
};

export type AskOptions = {
    /** Who hears it: the camera shows both. */
    to?: Spot & { y?: number };
    /** You may walk while you think. */
    free?: boolean;
    /** Every answer, before anybody says something to it. */
    after?: (verdict: Verdict) => void;
    /** The time is over. */
    late?: () => void;
};

export type TaleOptions<S extends Saved> = {
    map: StreetMap;
    emit: (event: TaleEvent) => void;
    saved: S;
    save: (game: S) => void;
    quest: Text;
    solids?: () => Box[];
    /** What is always there to touch. */
    offers?: () => Iterable<Offer>;
    /** Moves everything of the chapter on. Before Bu walks. */
    tick?: (frame: Frame) => void;
    /** How fast Bu is, as a number to multiply with. */
    pace?: () => number;
    /** What the keys become, when something else moves Bu too. */
    steer?: (keys: Keys) => Keys;
};

/** Adds to a run what only one chapter has. Getters stay getters. */
export const extend = <A extends object, B extends object>(run: A, more: B) =>
    Object.defineProperties(
        {},
        {
            ...Object.getOwnPropertyDescriptors(run),
            ...Object.getOwnPropertyDescriptors(more),
        },
    ) as Omit<A, keyof B> & B;

export function createTale<S extends Saved>(
    stages: () => readonly Stage[],
    {
        map,
        emit,
        saved,
        save,
        quest,
        solids,
        offers,
        tick,
        pace,
        steer = (keys) => keys,
    }: TaleOptions<S>,
) {
    let list: readonly Stage[] = [];
    let index = 0;
    let game = saved;
    let beat: Beat | undefined;
    let talking = false;
    /** Bu stands still while somebody speaks or you think. */
    let locks = 0;
    let task: Task | undefined;
    let answer: readonly string[] | undefined;
    let verdict: Told | undefined;
    let limit: Limit | undefined;
    let timed = true;
    let wanted: Offer | undefined;
    let took = false;
    let mark: Point | undefined;
    let shot: Shot | undefined;
    let talkTo: Shot | undefined;
    let goal: Text | undefined;
    let hint: Line | undefined;
    let sky: Sky | undefined;
    let n = 0;
    /** Where Bu walks by itself. */
    const smoothly = { x: 0, z: 0 };
    let flies = false;
    let tune = 'market';

    const turn = () => emit({ type: 'turn' });
    const keep = (to: Partial<S>) => {
        game = { ...game, ...to };
        emit({ type: 'mission' });
    };

    function* targets(): Generator<Offer> {
        if (wanted) yield wanted;
        if (!locks && offers) yield* offers();
    }
    const walk = createWalker<Offer>(map, emit, {
        at: map.place.spawn,
        solids,
        targets,
        act(near) {
            if (near.act) near.act();
            else if (wanted && near.kind === wanted.kind && !wanted.hold)
                took = true;
        },
    });
    const { you } = walk;

    /* What a stage is told with */

    function* frames(until: (frame: Frame) => boolean): Beat {
        for (;;) if (until(yield)) return;
    }
    function* wait(seconds: number): Beat {
        let left = seconds;
        while (left > 0) left -= (yield).dt;
    }
    /** A step to the side, so the camera sees both faces. */
    function* beside(to: Spot): Beat {
        const side = you.x < to.x ? -1 : 1;
        if (Math.abs(you.x - to.x) < 0.8 || you.z > to.z + 0.9)
            yield* go({ x: to.x + side * 1.1, z: to.z + 0.35 }, 0.8);
        you.face = angle(you, to);
    }
    const talks = createWait(() => talking);
    /** Says it without waiting. */
    const call = (lines: readonly Line[], from?: Point) =>
        emit({ type: 'say', lines, from });
    /** Says it, and goes on when it is said. With `to`, Bu looks there and stands still. */
    function* say(
        lines: readonly Line[],
        { to, free, from }: { to?: Spot; free?: boolean; from?: Point } = {},
    ): Beat {
        if (!lines.length) return;
        const before = talkTo;
        if (!free) locks++;
        if (to) {
            yield* beside(to);
            talkTo ??= between(you, to, map.place.groundAt(to.x, to.z));
        }
        emit({ type: 'say', lines, from });
        talks.for(4 + lines.length * 7);
        for (;;) {
            const { dt } = yield;
            if (talks.step(dt)) break;
        }
        if (!free) locks--;
        talkTo = before;
    }
    /** Asks until the answer is right. Returns how often it was wrong. */
    function* ask(
        now: Task,
        { to, free, after, late }: AskOptions = {},
    ): Beat<number> {
        if (!free) locks++;
        if (to) {
            yield* beside(to);
            talkTo = between(you, to, map.place.groundAt(to.x, to.z));
        }
        task = now;
        answer = undefined;
        limit =
            now.limit && timed
                ? { total: now.limit, left: now.limit }
                : undefined;
        turn();
        let misses = 0;
        for (;;) {
            const { dt } = yield;
            const { limit: left, over } = count(timed ? limit : undefined, dt);
            limit = left;
            if (over) late?.();
            if (!answer) continue;
            const said = check(now, answer);
            answer = undefined;
            verdict = {
                ...said,
                task: now.id,
                meaning: said.right ? now.meaning : undefined,
                n: ++n,
            };
            limit = undefined;
            if (said.right) {
                task = undefined;
                game = {
                    ...game,
                    said: { ...game.said, [now.id]: said.said },
                };
                emit({ type: 'help' });
            } else if (!said.free) {
                misses++;
                game = {
                    ...game,
                    missed: {
                        ...game.missed,
                        [now.id]: (game.missed[now.id] ?? 0) + 1,
                    },
                };
                if (misses >= HELP_AFTER)
                    emit({ type: 'help', page: now.page });
            }
            emit({ type: 'answer', task: now, verdict: said, misses });
            emit({ type: 'mission' });
            turn();
            after?.(said);
            if (said.right) break;
            if (said.lines.length) {
                // The pieces stay: you may try again while they still talk.
                call(said.lines);
            }
        }
        if (now.kind === 'say')
            yield* say([
                {
                    who: 'bu',
                    en: game.said[now.id],
                    vi: now.meaning,
                },
            ]);
        if (!free) locks--;
        talkTo = undefined;
        return misses;
    }
    /** Waits until you press E there. An arrow shows the way. */
    function* reach(offer: Offer, arrow: Point | false = offer): Beat {
        wanted = offer;
        took = false;
        const before = mark;
        if (arrow) mark = arrow;
        yield* frames(() => took);
        wanted = undefined;
        mark = before;
    }
    /** Waits until you have held E there for so long. */
    function* hold(offer: Offer, seconds: number): Beat {
        let part = 0;
        wanted = { tells: true, ...offer, hold: { part: () => part } };
        mark = offer;
        while (part < 1) {
            const { dt, keys } = yield;
            const on = keys.hold && walk.near?.kind === offer.kind;
            part = Math.max(0, part + (on ? dt / seconds : -dt * 0.5));
        }
        wanted = undefined;
        mark = undefined;
    }
    /** Dark for a moment, and something else is there when it is light again. */
    function* cut(change: () => void): Beat {
        locks++;
        emit({ type: 'cut' });
        yield* wait(0.22);
        change();
        yield* wait(0.25);
        locks--;
    }
    /** Bu walks there by itself. */
    function* go(to: Spot, most = 4): Beat {
        locks++;
        let left = most;
        while (left > 0 && Math.hypot(to.x - you.x, to.z - you.z) > 0.25) {
            left -= (yield).dt;
            smoothly.x = Math.abs(to.x - you.x) > 0.12 ? to.x - you.x : 0;
            smoothly.z = Math.abs(to.z - you.z) > 0.12 ? to.z - you.z : 0;
        }
        smoothly.x = smoothly.z = 0;
        locks--;
    }

    /**
     * Bu goes through the air from point to point, `seconds` for each: up a ladder, or thrown off
     * something. `high` is how far the arc goes up.
     */
    function* fly(
        points: readonly Point[],
        { seconds = 0.8, high = 0 }: { seconds?: number; high?: number } = {},
    ): Beat {
        locks++;
        flies = true;
        for (const to of points) {
            const from = { x: you.x, y: you.y + you.air, z: you.z };
            if (away(from, to) > 0.1) you.face = angle(from, to);
            let time = 0;
            while (time < 1) {
                const { dt } = yield;
                time = Math.min(1, time + dt / seconds);
                you.x = from.x + (to.x - from.x) * time;
                you.y = from.y + (to.y - from.y) * time;
                you.z = from.z + (to.z - from.z) * time;
                you.air = Math.sin(time * Math.PI) * high;
                you.stride += dt * 9;
                you.pace = high ? 0 : 0.7;
            }
        }
        you.air = you.rise = you.speed = you.pace = 0;
        flies = false;
        locks--;
    }
    /** You did it, right or wrong: shows why, like after an answer. */
    function judge({
        lines = [],
        ...now
    }: Pick<Verdict, 'right' | 'said' | 'reason'> & {
        task: string;
        meaning?: string;
        lines?: readonly Line[];
    }) {
        verdict = { ...now, lines, n: ++n, done: true };
        if (!now.right)
            game = {
                ...game,
                missed: {
                    ...game.missed,
                    [now.task]: (game.missed[now.task] ?? 0) + 1,
                },
            };
        emit({ type: 'judged', right: now.right });
        emit({ type: 'mission' });
        turn();
        if (lines.length) call(lines);
    }

    function enter(to: number) {
        index = to;
        const stage = list[index];
        mark = talkTo = wanted = hint = undefined;
        // After the last one the picture stays as it is.
        if (stage) shot = undefined;
        else {
            game = { ...game, at: 'done' };
            goal = undefined;
            beat = undefined;
            emit({ type: 'mission' });
            turn();
            emit({ type: 'over' });
            return;
        }
        if (game.at !== stage.id) {
            game = { ...game, at: stage.id };
            if (to > 0) emit({ type: 'mission' });
        }
        goal = typeof stage.goal === 'function' ? stage.goal() : stage.goal;
        beat = stage.play();
        // Up to where it waits for the first time
        if (beat.next().done) enter(to + 1);
        turn();
    }

    const tale = {
        walk,
        you,
        say,
        call,
        ask,
        reach,
        hold,
        cut,
        go,
        fly,
        judge,
        wait,
        frames,
        get game() {
            return game;
        },
        change: keep,
        /** Whether this stage is behind you. */
        passed: (id: string) =>
            game.at === 'done' || index > list.findIndex((s) => s.id === id),
        is: (id: string) => list[index]?.id === id,
        get talking() {
            return talking;
        },
        /** You think or listen: nothing may run out meanwhile. */
        get still() {
            return locks > 0;
        },
        lock: (on: boolean) => void (locks += on ? 1 : -1),
        get task() {
            return task;
        },
        get verdict() {
            return verdict;
        },
        forget() {
            verdict = undefined;
            turn();
        },
        get limit() {
            return limit;
        },
        get timed() {
            return timed;
        },
        /** You have put something together, or chosen it. */
        answer(pieces: readonly string[]) {
            if (task) answer = pieces;
        },
        set goal(to: Text | undefined) {
            goal = to;
        },
        set mark(to: Point | undefined) {
            mark = to;
        },
        set shot(to: Shot | undefined) {
            shot = to;
        },
        set tune(to: string) {
            tune = to;
        },
        set sky(to: Sky | undefined) {
            sky = to;
        },
        /** What Bu thinks when you do nothing for a while. */
        set hint(to: Line | undefined) {
            hint = to;
        },
        turn,
        effect: (name: string, at: Spot = you) =>
            emit({ type: 'effect', name, at }),
        /** Call it once all else is there. */
        begin() {
            list = stages();
            const found = list.findIndex(({ id }) => id === game.at);
            if (game.at === 'done') {
                index = list.length;
                return;
            }
            const at = Math.max(0, found);
            if (found > 0) {
                const { from } = list[at];
                walk.put(from, from.face);
            }
            enter(at);
        },
    };

    /** What the street reads. A chapter adds to it. */
    const run = {
        walk,
        tale,
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            if (game.at !== 'done') game = { ...game, time: game.time + time };
            const frame = { dt: time, keys };
            tick?.(frame);
            if (beat?.next(frame).done) enter(index + 1);
            if (flies) walk.wait(dt);
            else
                walk.step(
                    locks ? { ...STILL, ...smoothly } : steer(keys),
                    dt,
                    pace?.() ?? 1,
                );
            walk.look();
        },
        get quest() {
            return game.at === 'done' ? undefined : quest;
        },
        get goal() {
            return goal;
        },
        get mark() {
            return task || locks ? undefined : mark;
        },
        get busy() {
            return !!task || locks > 0;
        },
        get done() {
            return game.at === 'done';
        },
        get isNew() {
            return index === 0;
        },
        get shot() {
            return shot ?? talkTo;
        },
        get sky() {
            return sky;
        },
        get tune() {
            return tune;
        },
        talks(on: boolean) {
            talking = on;
        },
        timed(on: boolean) {
            timed = on;
        },
        nudge: () => (task || locks ? undefined : hint),
        save: () => save(game),
        probe: () => ({
            at: game.at,
            task: task && {
                id: task.id,
                pieces:
                    task.kind === 'say'
                        ? task.pieces
                        : task.options.map(({ text }) => text),
                answer:
                    task.kind === 'say'
                        ? task.answer
                        : task.options
                              .filter(({ right }) => right)
                              .map(({ text }) => text),
            },
            mark: task || locks ? undefined : mark,
            busy: !!task || locks > 0,
            talking,
            missed: game.missed,
        }),
    };
    return run satisfies Run;
}
export type TaleRun<S extends Saved = Saved> = ReturnType<typeof createTale<S>>;
