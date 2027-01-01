// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRandom } from '@/features/town/engine/random';
import { save, fresh as newGame } from '@/features/journey/logic/progress';
import { SUSPECTS, type Suspect } from '@/features/journey/data/types';
import { away, type Spot } from '@/features/journey/street/logic/spot';
import {
    PAPER_AT,
    PARTS,
    questionOf,
} from '@/features/journey/street/play-4/data/case';
import {
    behind,
    ENTRY,
    STOPS,
} from '@/features/journey/street/play-4/data/yard';
import {
    createRun,
    type Event,
} from '@/features/journey/street/play-4/engine/run';
import { load, store } from '@/features/journey/street/play-4/logic/case';
import { minuteOf } from '@/features/journey/street/play-4/logic/tape';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const DT = 1 / 30;
const IDLE = { x: 0, z: 0, run: false, jump: false, use: false, hold: false };

/** Plays with keys only, like a person: everything it knows it reads from the run. */
function player(culprit: Suspect) {
    const events: Event[] = [];
    let quiet = 0;
    const start = () =>
        createRun(
            load(),
            (event) => {
                events.push(event);
                if (event.type === 'say') {
                    quiet = event.lines.length * 2;
                    run.talks(true);
                }
                if (event.type === 'mission') run.save();
            },
            createRandom(3),
        );
    save(newGame(culprit));
    let run = start();
    const me = {
        get run() {
            return run;
        },
        events,
        count: (type: string) =>
            events.filter((event) => event.type === type).length,
        /** The page is loaded again. */
        reload() {
            run = start();
        },
        step(keys: Partial<typeof IDLE> = {}) {
            if (quiet > 0) {
                quiet -= DT;
                if (quiet <= 0) run.talks(false);
            }
            run.step({ ...IDLE, ...keys }, DT);
        },
        until(
            done: () => unknown,
            keys: () => Partial<typeof IDLE> = () => ({}),
            most = 60,
        ) {
            for (let t = 0; t < most; t += DT) {
                if (done()) return;
                me.step(keys());
            }
            throw new Error(`Stuck: ${JSON.stringify(run.probe())}`);
        },
        go(to: Spot, near = 0.2, runs = true) {
            me.until(
                () => away(run.you, to) < near,
                () => ({
                    x: Math.sign(Math.round((to.x - run.you.x) * 8)),
                    z: Math.sign(Math.round((to.z - run.you.z) * 8)),
                    run: runs && away(run.you, to) > 1,
                }),
            );
        },
        use() {
            me.step({ use: true });
            me.step();
        },
        papers() {
            me.go({ x: 61.5, z: -0.8 });
            me.until(
                () => run.game.papers.includes('tu'),
                () => ({ hold: run.nap === 'nap' }),
            );
            me.go({ x: 33, z: -0.3 });
            me.go({ x: 29.3, z: -1.1 });
            me.use();
            me.until(
                () => !run.bill,
                () => {
                    const { at } = run.bill!;
                    return {
                        x: Math.sign(Math.round((at.x - run.you.x) * 3)),
                        z: Math.sign(Math.round((at.z - run.you.z) * 3)),
                        run: true,
                        jump: away(at, run.you) < 0.7 && at.y > 0.3,
                    };
                },
            );
            me.go({ x: 24.2, z: -1.8 });
            me.go({ x: 24.2, z: -6.6 });
            me.go({ x: 21.8, z: -7 });
            me.use();
            me.go({ x: 24.2, z: -6.6 });
            me.go({ x: 24.2, z: -1.5 });
            me.go({ x: 58, z: -0.4 });
            me.go({ x: 60.72, z: -0.8 });
            me.use();
        },
        wind(minute: number) {
            me.until(
                () => run.asking || run.tape.time === minute,
                () => {
                    const left = minute - run.tape.time;
                    run.rewind(left < -0.45);
                    return { hold: left > 0.45, use: false };
                },
            );
            run.rewind(false);
        },
        /** E held long enough is time; the run needs the press before it. */
        forward(minute: number) {
            me.until(
                () => run.asking || minuteOf(run.tape) >= minute,
                (() => {
                    let first = true;
                    return () => {
                        const use = first;
                        first = false;
                        return { use, hold: true };
                    };
                })(),
            );
            me.until(() => run.asking || Number.isInteger(run.tape.time));
        },
        answer(wrongs = 0) {
            me.until(() => run.asking);
            const id = run.asking!;
            const question = questionOf(culprit, id);
            for (let n = 0; n < wrongs; n++) {
                const piece = question.pieces.find(
                    (each) => !question.answer.includes(each),
                )!;
                expect(run.answer([piece]).right).toBe(false);
                expect(run.asking).toBe(id);
                for (let t = 0; t < 4; t += DT) me.step();
            }
            expect(run.answer(question.answer).right).toBe(true);
            return id;
        },
        past() {
            const spots = {
                tu: [61.1, -0.7],
                hoa: [38.5, -0.75],
                nam: [17.2, 0.4],
            };
            for (const who of ['tu', 'hoa', 'nam'] as const) {
                const [x, z] = spots[who];
                me.go({ x: Math.min(x + 1.5, 61), z: 0.1 }, 0.4);
                me.go({ x, z }, 0.3);
                const minute = PAPER_AT[who](culprit);
                if (run.tape.time < minute) me.forward(minute);
                me.wind(minute);
                run.pick(who);
                me.use();
                expect(run.game.placed).toContain(who);
            }
            me.go({ x: 0.6, z: -0.8 }, 0.5);
            if (!run.asking && run.tape.time < 12) me.forward(12);
            me.wind(12);
        },
        call() {
            me.until(() => run.game.segment === 'call');
            for (const part of PARTS.keys()) {
                if (run.game.part > part) continue;
                const lane = { x: STOPS[part].x - 5.4, z: 0.25 };
                if (part) me.go(lane, 0.3, false);
                me.go(behind(part), 0.25, false);
                me.until(
                    () => run.game.part > part || run.game.segment !== 'call',
                );
            }
        },
    };
    return me;
}

describe.each(SUSPECTS)('played with keys when it was %s', (culprit) => {
    it('goes from the book to the last sentence, all right', () => {
        const me = player(culprit);
        me.papers();
        expect(me.run.game.segment).toBe('past');
        me.past();
        for (const id of ['camera', 'one', 'two', 'three'])
            expect(me.answer()).toBe(id);
        me.until(() => !me.run.busy);
        expect(me.run.goal?.en).toBe('Go behind the theatre');
        me.go({ x: 61.6, z: 0.5 });
        me.use();
        me.call();
        for (const id of ['nine', 'theatre', 'door', 'candles', 'tell'])
            expect(me.answer()).toBe(id);
        expect(me.run.done).toBe(true);
        expect(me.count('over')).toBe(1);
        expect(me.run.game).toMatchObject({ lost: 0, seen: 0, missed: {} });
        // What is on the screen is saved, too.
        expect(store.load()).toMatchObject({ culprit, segment: 'done' });
    });

    it('goes on after a reload at every step, and after every mistake', () => {
        const me = player(culprit);
        me.papers();
        me.reload();
        expect(me.run.game.segment).toBe('past');
        // The wrong paper, at the wrong time
        me.run.pick('nam');
        me.go({ x: 61.1, z: -0.7 }, 0.3);
        me.forward(6);
        me.use();
        expect(me.run.game.lost).toBe(1);
        me.until(() => me.run.tape.time <= 2);
        for (let t = 0; t < 1; t += DT) me.step();
        me.past();
        for (const id of ['camera', 'one', 'two', 'three'] as const) {
            me.until(() => me.run.asking);
            me.reload();
            // Only the first needs you to walk to the door once more.
            if (id === 'camera') {
                me.go({ x: 0.6, z: -0.8 }, 0.5);
                me.forward(12);
                me.wind(12);
            }
            expect(me.answer(2)).toBe(id);
        }
        me.reload();
        expect(me.run.onTape).toBe(false);
        me.go({ x: 61.6, z: 0.5 });
        me.use();
        me.reload();
        expect(away(me.run.you, ENTRY)).toBeLessThan(0.1);
        me.call();
        for (const id of ['nine', 'theatre', 'door', 'candles', 'tell']) {
            me.until(() => me.run.asking);
            me.reload();
            expect(me.answer(2)).toBe(id);
        }
        expect(me.run.done).toBe(true);
    });
});

describe('behind the theatre', () => {
    const sneak = (part = 0) => {
        const me = player('hoa');
        store.save({
            ...load(),
            segment: 'call',
            papers: [...SUSPECTS],
            placed: [...SUSPECTS],
            solved: ['camera', 'one', 'two', 'three'],
            part,
        });
        me.reload();
        return me;
    };

    it('says it again when you were too far away', () => {
        const me = sneak(1);
        me.go({ x: STOPS[0].x - 4, z: 0.3 }, 0.3, false);
        for (let t = 0; t < 40; t += DT) me.step();
        expect(me.run.game.part).toBe(1);
        me.call();
        expect(me.run.game.segment).toBe('fill');
    });

    it('believes in a cat once, and the second time it goes back a place', () => {
        const me = sneak(2);
        const seen = () => {
            me.go({ x: STOPS[2].x - 3.4, z: 0.5 }, 0.3, false);
            me.until(() => me.run.watch.phase === 'asks');
            const at = { x: me.run.you.x, z: me.run.you.z };
            // Bu does not dare to move.
            me.step({ x: 1, use: true });
            expect(away(me.run.you, at)).toBeLessThan(0.1);
            expect(me.run.watch.phase).toBe('eased');
            me.until(() => me.run.watch.phase !== 'eased');
        };
        seen();
        expect(me.run.game.part).toBe(2);
        seen();
        expect(me.run.game.part).toBe(1);
        expect(away(me.run.you, behind(1))).toBeLessThan(0.1);
        me.call();
        expect(me.run.game).toMatchObject({ segment: 'fill', seen: 2 });
    });

    it('lets Bu answer by itself when you only stare', () => {
        const me = sneak();
        me.go({ x: STOPS[0].x - 3.4, z: 0.5 }, 0.3, false);
        me.until(() => me.count('meow') > 0);
        expect(me.run.game.seen).toBe(1);
    });
});

it('asks for the last words with a limit, costs one fright, and no limit when you turn it off', () => {
    const me = player('tu');
    store.save({
        ...load(),
        segment: 'think',
        papers: [...SUSPECTS],
        placed: [...SUSPECTS],
        solved: ['camera'],
    });
    me.reload();
    me.until(() => me.run.asking);
    expect(me.run.limit).toBeDefined();
    for (let t = 0; t < 60; t += DT) me.step();
    expect(me.count('late')).toBe(1);
    me.run.timed(false);
    me.answer();
    me.until(() => me.run.asking);
    expect(me.run.limit).toBeUndefined();
});
