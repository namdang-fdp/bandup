// @vitest-environment node
import { Texture } from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
    BOX,
    GUARDED,
    posts,
    stands,
} from '@/features/journey/street/play-2/data/map';
import { inShop, YARD } from '@/features/journey/street/data/street';
import {
    questionOf,
    said,
    type ItemId,
} from '@/features/journey/street/play-2/data/mission';
import {
    createRun,
    type Event,
} from '@/features/journey/street/play-2/engine/run';
import { count, limitOf } from '@/features/journey/street/logic/sentence';
import type { Spot } from '@/features/journey/street/logic/spot';
import {
    ask,
    fresh,
    guards,
    knock,
    readSlip,
} from '@/features/journey/street/play-2/logic/mission';
import {
    doubt,
    hear,
    letGo,
    pickPost,
    search,
    sees,
    tick,
    TIMES,
    untouched,
    type Watch,
} from '@/features/journey/street/play-2/logic/shop';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));

const five = ['bell', 'phone', 'tape', 'clock', 'map'] as const;
const world = {
    there: true,
    guards: false,
    talks: false,
    waits: false,
    frees: () => true,
    random: () => 0,
};

describe('Nam at work', () => {
    it('works, stops, looks round and goes somewhere else', () => {
        let watch: Watch = { phase: 'walk', left: 0, post: 'shelf' };
        const seen: string[] = [];
        for (let time = 0; time < 9; time += 0.1) {
            watch = tick(watch, 0.1, world);
            if (seen.at(-1) !== watch.phase) seen.push(watch.phase);
        }
        expect(seen).toEqual(['work', 'notice', 'look', 'walk', 'work']);
        expect(watch.post).toBe('counter');
    });

    it('never picks a place where he sees all you need', () => {
        const only = { ...world, frees: (post: string) => post === 'door' };
        expect(pickPost('shelf', only)).toBe('door');
        // Nothing better than where he is
        expect(pickPost('door', only)).toBe('door');
    });

    it('turns round when it is loud, but not twice', () => {
        const watch: Watch = { phase: 'work', left: 4, post: 'shelf' };
        const now = hear(watch);
        expect(now.phase).toBe('notice');
        expect(hear(now)).toBe(now);
    });

    it('sees what is in front of him or very near', () => {
        const nam = { x: 0, z: 0, face: 0 };
        expect(sees('work', nam, { x: 0, z: 4 })).toBe(true);
        expect(sees('work', nam, { x: 0, z: -4 })).toBe(false);
        expect(sees('work', nam, { x: 0, z: -1 })).toBe(true);
        expect(sees('look', nam, { x: 0, z: -4 })).toBe(true);
        // The second to let go
        expect(sees('notice', nam, { x: 0, z: 4 })).toBe(false);
    });
});

describe('a search', () => {
    it('goes on where you let go', () => {
        const half = search(untouched(), 'map', false, TIMES.search / 2);
        const rest = letGo(half.search);
        expect(rest.done.map).toBeCloseTo(0.5);
        expect(search(rest, 'map', false, TIMES.search / 2).result).toBe(
            'found',
        );
    });

    it('starts again when he sees it, and leaves the others alone', () => {
        const now = { ...untouched(), done: { map: 0.8, phone: 0.4 } };
        const { search: next, result } = search(now, 'map', true, TIMES.seen);
        expect(result).toBe('caught');
        expect(next.done).toEqual({ map: 0, phone: 0.4 });
    });

    it('of the tape is loud when you never let go', () => {
        expect(search(untouched(), 'tape', false, TIMES.tape).result).toBe(
            'loud',
        );
        expect(search(untouched(), 'phone', false, TIMES.tape).result).toBe(
            undefined,
        );
    });
});

it('counts doubt up to three and down to nothing', () => {
    expect(doubt(2, 1)).toBe(3);
    expect(doubt(3, 1)).toBe(3);
    expect(doubt(0, -1)).toBe(0);
});

describe('the time for a question', () => {
    const [clock, tape] = [questionOf('clock'), questionOf('tape')];
    it('is longer for many pieces, and there is none for the first', () => {
        expect(limitOf(clock, false, true)?.total).toBe(25);
        expect(limitOf(tape, false, true)?.total).toBe(15);
        expect(limitOf(clock, true, true)).toBeUndefined();
        expect(limitOf(clock, false, false)).toBeUndefined();
    });
    it('is over only once', () => {
        const { limit, over } = count({ total: 15, left: 0.1 }, 0.2);
        expect(over).toBe(true);
        expect(count(limit, 100).over).toBe(false);
    });
});

/** The game without pictures: whoever talks takes as long as it takes to read it. */
function play(solved: readonly ItemId[], seed = 1) {
    let mission = knock(readSlip(fresh()), 'shop').mission;
    for (const id of solved)
        mission = ask(mission, id, questionOf(id).answer).mission;
    const events: Event[] = [];
    let lines: readonly { who: string; en: string }[] = [];
    let left = 0;
    let n = seed;
    const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
    const run = createRun(
        mission,
        (event) => {
            events.push(event);
            if (event.type === 'say') {
                lines = event.lines;
                left = 0;
            }
        },
        random,
    );
    const goes = Object.values(said.goes) as unknown[];
    const step = (keys = {}, dt = 1 / 60) => {
        left -= dt;
        if (left <= 0 && lines.length) {
            const [line, ...rest] = lines;
            lines = rest;
            left = 0.9 + line.en.length * 0.05;
            if (line.who === 'nam') run.answered();
            if (
                goes.includes(line) ||
                line === said.guard ||
                line === said.wait
            )
                run.resume();
            if (line === said.out) run.sendOut();
        }
        run.talks(left > -1.5);
        run.step(
            { x: 0, z: 0, run: false, jump: false, use: false, ...keys },
            dt,
        );
    };
    const until = (done: () => boolean, keys: () => object = () => ({})) => {
        for (let time = 0; time < 60; time += 1 / 60) {
            if (done()) return time;
            step(keys());
        }
        throw new Error('stuck');
    };
    const put = ({ x, z }: Spot) => Object.assign(run.you, { x, z });
    /** Straight on, as a player holds the keys. */
    const walk = (...way: Spot[]) =>
        way.reduce((sum, to) => {
            const [dx, dz] = [() => to.x - run.you.x, () => to.z - run.you.z];
            return (
                sum +
                until(
                    () => Math.hypot(dx(), dz()) < 0.25,
                    () => ({
                        x: Math.abs(dx()) > 0.1 ? Math.sign(dx()) : 0,
                        z: Math.abs(dz()) > 0.1 ? Math.sign(dz()) : 0,
                    }),
                )
            );
        }, 0);
    const types = () => events.map(({ type }) => type);
    return { run, events, types, step, until, put, walk };
}
const hold = () => ({ hold: true });

describe('in the shop', () => {
    /** Where a player stops: the clock is reached in front of its box. */
    const stops = { ...stands, clock: { x: 20.95, z: -9.4 } };
    it.each(five.filter((id) => id !== 'bell'))(
        'you never wait long at one thing, whenever you come: %s',
        (id) => {
            let longest = 0;
            let [free, all] = [0, 0];
            for (let seed = 1; seed <= 60; seed++) {
                // As the last one, or with four of them left
                const { run, step, put } = play(
                    seed % 2 ? five.filter((each) => each !== id) : ['bell'],
                    seed,
                );
                for (let time = 0; time < (seed * 1.7) % 23; time += 1 / 30) {
                    put({ x: 24.2, z: -6 });
                    step({}, 1 / 30);
                }
                let wait = 0;
                for (let time = 0; time < 25; time += 1 / 30) {
                    put(stops[id]);
                    step({}, 1 / 30);
                    all++;
                    if (!run.watched()) free++;
                    wait = run.watched() ? wait + 1 / 30 : 0;
                    longest = Math.max(longest, wait);
                }
            }
            expect(longest).toBeLessThan(6);
            expect(free / all).toBeGreaterThan(0.5);
        },
    );

    it('is quiet until you are in it', () => {
        const events: Event[] = [];
        const run = createRun(fresh(), (event) => events.push(event));
        const still = { x: 0, z: 0, run: false, jump: false, use: false };
        for (let i = 0; i < 900; i++) run.step(still, 1 / 30);
        expect(events.map(({ type }) => type)).not.toContain('effect');
        expect(events.map(({ type }) => type)).not.toContain('say');
    });

    it('lets him see the map from the counter, but not the clock', () => {
        const from = (post: 'shelf' | 'counter' | 'door') =>
            five.filter((id) => !sees('work', posts[post], stands[id]));
        expect(from('counter')).toEqual(['clock']);
        expect(from('shelf')).toEqual(['bell', 'phone', 'tape', 'map']);
        expect(from('door')).toEqual([...five]);
    });

    it('asks you out after three times, and what is done stays done', () => {
        const { run, step, until, put, types } = play(['bell']);
        for (let i = 1; i <= 3; i++) {
            until(() => run.watch.phase === 'look');
            put(stands.phone);
            until(() => run.doubt === i, hold);
            expect(run.part('phone')).toBe(0);
            step();
        }
        expect(types()).not.toContain('open');
        until(() => types().includes('out'));
        expect(inShop(run.you)).toBe(false);
        expect(run.you).toMatchObject(YARD);
        expect(run.doubt).toBe(0);
        expect(run.mission.solved).toEqual(['bell']);
        // Straight back in
        step({ z: -1 });
        for (let i = 0; i < 90; i++) step({ z: -1 });
        expect(inShop(run.you)).toBe(true);
    });

    it('asks out after wrong questions too, and lets you search again', () => {
        const { run, step, until, put, types } = play(['bell']);
        put(stands.phone);
        until(
            () => run.asking === 'phone',
            () => ({ hold: !run.watched() }),
        );
        for (let i = 0; i < 3; i++) run.ask('phone', ["don't you"]);
        expect(run.asking).toBeUndefined();
        until(() => types().includes('out'));
        put(stands.phone);
        step();
        expect(run.part('phone')).toBe(0);
        until(
            () => run.asking === 'phone',
            () => ({ hold: !run.watched() }),
        );
    });

    it('makes a late question cost one doubt, once', () => {
        const { run, step, until, put } = play(['bell']);
        put(stands.phone);
        until(
            () => run.asking === 'phone',
            () => ({ hold: !run.watched() }),
        );
        for (let time = 0; time < 60; time += 1 / 60) step();
        expect(run.doubt).toBe(1);
        run.ask('phone', questionOf('phone').answer);
        expect(run.doubt).toBe(0);
    });

    it('needs the box under the clock', () => {
        const { run, step, until, walk, put, events } = play([]);
        put({ x: 20.9, z: -9.5 });
        step();
        step({ use: true });
        expect(events).toContainEqual({ type: 'say', lines: [said.high] });
        step(hold());
        expect(run.searching).toBeUndefined();
        walk({ x: 22.9, z: -9.3 }, { x: 22.8, z: -9.95 });
        until(
            () => run.box === BOX.to,
            () => ({ x: -1 }),
        );
        put({ x: 20.9, z: -9.4 });
        until(
            () => !!run.searching,
            () => ({ hold: !run.watched() }),
        );
        expect(run.you.y).toBeCloseTo(BOX.h);
    });

    it('rings the bell for a question first, then for Nam', () => {
        const { run, step, put, walk, until } = play(five);
        expect(guards(run.mission)).toBe(true);
        expect(run.watch.phase).toBe('guard');
        // He stands next to it
        put(GUARDED);
        until(() => run.doubt === 1, hold);
        step();
        put(stands.bell);
        step();
        step({ use: true });
        const way = walk(
            { x: 24.9, z: -7 },
            { x: 25.1, z: -8.6 },
            { x: 25.2, z: -9.1 },
        );
        expect(way).toBeLessThan(3.6);
        until(() => run.asking === 'ribbon', hold);
        expect(run.doubt).toBe(1);
        run.ask('ribbon', questionOf('ribbon').answer);
        expect(run.mission.segment).toBe('chase');
        until(() => run.fleeing);
    });

    it('can be played with nothing but patience', () => {
        const { run, step, until, put } = play([]);
        put(stands.bell);
        step();
        step({ use: true });
        expect(run.asking).toBe('bell');
        run.ask('bell', questionOf('bell').answer);
        for (const id of ['tape', 'map', 'phone'] as const) {
            put(stands[id]);
            until(
                () => run.asking === id,
                () => ({ hold: !run.watched() && run.strain < 0.7 }),
            );
            run.ask(id, questionOf(id).answer);
        }
        expect(run.doubt).toBe(0);
        expect(run.mission.solved).toHaveLength(4);
    });
});
