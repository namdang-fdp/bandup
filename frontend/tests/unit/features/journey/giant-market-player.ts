/** Plays a chapter of the giant market without a screen: finds the way, presses E, answers. */
import { expect } from 'vitest';
import {
    check,
    rightOf,
    saidOf,
    type Task,
} from '@/features/journey/worlds/giant-market/kit/task';
import type { TaleRun } from '@/features/journey/worlds/giant-market/kit/tale';
import { collide, type Box, type Place } from '@/features/town/engine/walk';

export const DT = 1 / 30;
export const IDLE = {
    x: 0,
    z: 0,
    run: false,
    jump: false,
    use: false,
    hold: false,
};
type Keys = typeof IDLE;
type Spot = { x: number; z: number };
type Run = Pick<
    TaleRun,
    'walk' | 'tale' | 'step' | 'done' | 'mark' | 'busy'
> & {
    talks: (on: boolean) => void;
    save: () => void;
};
const STEP = 0.25;

/** The corners of the way from here to there. Undefined when there is none. */
export function wayTo(
    { place, crates }: { place: Place; crates: readonly Box[] },
    from: Spot,
    to: Spot,
    {
        near = 0.5,
        blocked = () => false,
        more = [],
    }: {
        near?: number;
        blocked?: (at: Spot) => boolean;
        more?: readonly Box[];
    } = {},
): Spot[] | undefined {
    const solid = { ...place, boxes: [...place.boxes, ...crates, ...more] };
    const at = ([i, j]: readonly [number, number]) => ({
        x: from.x + i * STEP,
        z: from.z + j * STEP,
    });
    const open = ({ x, z }: Spot) => {
        const [a, b] = collide(solid, x, z);
        return Math.hypot(a - x, b - z) < 0.02 && !blocked({ x, z });
    };
    const came = new Map<string, readonly [number, number] | undefined>([
        ['0,0', undefined],
    ]);
    const queue: (readonly [number, number])[] = [[0, 0]];
    for (let n = 0; n < queue.length; n++) {
        const cell = queue[n];
        const here = at(cell);
        if (Math.hypot(here.x - to.x, here.z - to.z) <= near) {
            const way: Spot[] = [];
            for (
                let back: readonly [number, number] | undefined = cell;
                back;
                back = came.get(back.join())
            )
                way.unshift(at(back));
            // Only where it turns
            return way.filter((spot, i) => {
                const [a, b] = [way[i - 1], way[i + 1]];
                return (
                    !a ||
                    !b ||
                    Math.hypot(a.x + b.x - 2 * spot.x, a.z + b.z - 2 * spot.z) >
                        0.01
                );
            });
        }
        for (const [di, dj] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1],
        ]) {
            const next = [cell[0] + di, cell[1] + dj] as const;
            if (came.has(next.join()) || !open(at(next))) continue;
            // Not across a corner
            if (
                di &&
                dj &&
                !(
                    open(at([cell[0] + di, cell[1]])) &&
                    open(at([cell[0], cell[1] + dj]))
                )
            )
                continue;
            came.set(next.join(), cell);
            queue.push(next);
        }
    }
}

/** `run` is read each time, so a reload may put another one there. */
export function createBot<R extends Run>(
    map: { place: Place; crates: readonly Box[] },
    start: (emit: (event: { type: string }) => void) => R,
) {
    const events: { type: string }[] = [];
    let silence = 0;
    const make = () =>
        start((event) => {
            events.push(event);
            if (event.type !== 'say') return;
            run?.talks(true);
            silence = 0.4;
        });
    let run = undefined as unknown as R;
    run = make();
    // What was said while it was made
    if (events.some(({ type }) => type === 'say')) silence = 0.4;
    /** What a chapter keeps clear of: a dough, a tower. */
    let blocked: (at: Spot) => boolean = () => false;
    let more: readonly Box[] = [];

    const step = (keys: Partial<Keys> = {}) => {
        if (silence > 0 && (silence -= DT) <= 0) run.talks(false);
        run.step({ ...IDLE, ...keys }, DT);
    };
    const until = (when: () => boolean, keys?: Partial<Keys>, most = 60) => {
        for (let time = 0; !when(); time += DT) {
            if (time > most)
                throw new Error(
                    `Nothing happened at ${run.tale.game.at}: ${when}`,
                );
            step(keys);
        }
    };
    const towards = ({ x, z }: Spot, fast = true) => {
        const { you } = run.walk;
        const far = Math.max(Math.hypot(x - you.x, z - you.z), 0.001);
        step({
            x: (x - you.x) / far,
            z: (z - you.z) / far,
            run: fast && far > 1.5,
        });
        return far;
    };
    const walk = (to: Spot, near = 0.5, stop = () => false) => {
        for (let tries = 0; tries < 8; tries++) {
            const { you } = run.walk;
            const way = wayTo(map, you, to, { near, blocked, more });
            if (!way)
                throw new Error(
                    `No way from ${you.x.toFixed(1)},${you.z.toFixed(1)} to ${to.x.toFixed(1)},${to.z.toFixed(1)} at ${run.tale.game.at}`,
                );
            let lost = false;
            for (const spot of way) {
                let n = 0;
                while (!stop() && towards(spot) > 0.18 && !lost)
                    lost = ++n > 300;
                if (stop()) return;
                if (lost) break;
            }
            if (!lost) return;
        }
        throw new Error(`Stuck on the way to ${to.x},${to.z}`);
    };
    return {
        get run() {
            return run;
        },
        events,
        count: (type: string) =>
            events.filter((event) => event.type === type).length,
        step,
        until,
        towards,
        walk,
        set blocked(to: (at: Spot) => boolean) {
            blocked = to;
        },
        set more(to: readonly Box[]) {
            more = to;
        },
        wait(seconds: number, keys?: Partial<Keys>) {
            for (let time = 0; time < seconds; time += DT) step(keys);
        },
        calm: () => until(() => !run.busy || !!run.tale.task || run.done),
        /** Goes there and presses E. */
        use(kind: string, at?: Spot, near = 0.9) {
            const here = () => run.walk.near?.kind === kind;
            until(() => !run.busy && (here() || !!(at ?? run.mark)));
            const to = at ?? run.mark!;
            if (!here()) walk(to, near, here);
            until(here, undefined, 3);
            step({ use: true });
            step();
        },
        /** Gives an answer and lets a frame pass. */
        say(pieces: readonly string[]) {
            until(() => !!run.tale.task);
            run.tale.answer(pieces);
            step();
        },
        right(id: string) {
            until(() => !!run.tale.task);
            expect(run.tale.task?.id).toBe(id);
            run.tale.answer(rightOf(run.tale.task!));
            step();
        },
        /** The page is opened again. */
        reload() {
            run.save();
            silence = 0;
            const before = events.length;
            run = make();
            if (events.slice(before).some(({ type }) => type === 'say'))
                silence = 0.4;
        },
    };
}

/** All the ways to put some of the pieces in a row. */
export function* rows(
    pieces: readonly string[],
    most = pieces.length,
): Generator<string[]> {
    for (const [i, piece] of pieces.entries()) {
        yield [piece];
        if (most < 2) continue;
        for (const rest of rows(pieces.toSpliced(i, 1), most - 1))
            yield [piece, ...rest];
    }
}

/** Every answer there is has a reason, and only the right ones are right. */
export function checkTask(task: Task) {
    const written = (said: string) =>
        expect(said, task.id).toMatch(/^[A-Z“"].*[.?!]$/);
    expect(task.why.vi && task.meaning && task.reason.vi).toBeTruthy();
    if (task.kind === 'pick') {
        expect(
            task.options.filter(({ right }) => right),
            task.id,
        ).toHaveLength(1);
        for (const { text, right } of task.options) {
            const verdict = check(task, [text]);
            expect(verdict.right).toBe(!!right);
            expect(verdict.reason.vi.length, text).toBeGreaterThan(10);
            expect(verdict.reason.en.length, text).toBeGreaterThan(5);
            if (!right)
                expect(verdict.reason, `${task.id}: ${text}`).not.toBe(
                    task.reason,
                );
        }
        return;
    }
    const good = [task.answer, ...(task.also ?? [])].map((each) =>
        each.join(' '),
    );
    // Every piece of an answer is there.
    for (const answer of [task.answer, ...(task.also ?? [])]) {
        const left = [...task.pieces];
        for (const piece of answer) {
            expect(left, `${task.id}: ${piece}`).toContain(piece);
            left.splice(left.indexOf(piece), 1);
        }
        written(saidOf(task, answer));
    }
    const used = new Set<RegExp>();
    for (const row of rows(task.pieces, 7)) {
        const verdict = check(task, row);
        if (verdict.right !== good.includes(row.join(' ')))
            throw new Error(`${task.id}: ${row.join(' ')}`);
        if (verdict.right) continue;
        if (!verdict.reason.vi || !verdict.reason.en)
            throw new Error(`${task.id}: no reason for ${verdict.said}`);
        const slip = task.slips.find(({ when }) => when.test(verdict.said));
        if (slip) used.add(slip.when);
    }
    // None is written for a sentence that nobody can put together.
    for (const { when } of task.slips)
        expect(used.has(when), `${task.id}: ${when}`).toBe(true);
}
