// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { away } from '@/features/journey/street/logic/spot';
import { sentence } from '@/features/journey/street/logic/sentence';
import { judge } from '@/features/journey/worlds/tomorrow-station/kit/words';
import {
    CLOCK_SIDE,
    DOOR,
    MOUTHS,
    PIPES,
    PLACES,
    STALLS,
    STOP,
    TODAY,
    TRUCK_BOX,
} from '@/features/journey/worlds/tomorrow-station/play-3/data/map';
import {
    ASKS,
    misses,
    puzzles,
    QUESTIONS,
    questions,
    replies,
    said,
    ways,
    type AskId,
} from '@/features/journey/worlds/tomorrow-station/play-3/data/talk';
import {
    createRun,
    RIDE,
} from '@/features/journey/worlds/tomorrow-station/play-3/engine/run';
import {
    fresh,
    store,
    type Game,
} from '@/features/journey/worlds/tomorrow-station/play-3/logic/game';
import {
    BUS_AT,
    clockOf,
    MEETS,
    MINUTE,
    MISSED,
} from '@/features/journey/worlds/tomorrow-station/play-3/logic/morning';
import { createPlayer, isRight, orders } from './tomorrow-station-tools';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const begin = (from: Partial<Game> = {}) =>
    createPlayer((emit) => createRun({ ...fresh(), ...from }, emit));
const MORNING: Partial<Game> = { stage: 'morning', asked: [...ASKS] };
type Player = ReturnType<typeof begin>;
const beside = (id: AskId) => ({ x: TODAY[id].x, z: TODAY[id].z + 0.9 });
/** Lets the morning run to this minute. */
function untilClock({ run, until }: Player, minute: number) {
    run.hurry(true);
    until(() => run.game.clock >= minute, 90);
    run.hurry(false);
}

describe('the three questions', () => {
    it.each(ASKS)('takes every right order of %s and no other', (id) => {
        const puzzle = puzzles[id];
        for (const pieces of orders(puzzle.pieces)) {
            const { right, why, reply } = judge(puzzle, pieces);
            expect(right, pieces.join(' ')).toBe(isRight(puzzle, pieces));
            expect(why.vi).toMatch(/[à-ỹ]/);
            if (!right) expect(reply?.who).toBe(id);
        }
    });
    it('are the sentences of the script', () => {
        expect(
            ASKS.map((id) => sentence(puzzles[id], puzzles[id].answer)),
        ).toEqual([
            'Where will you be at eight tomorrow?',
            'What will you be doing at half past eight?',
            'Will you be working at quarter to nine?',
        ]);
    });
    it('can be asked in any order, after Thu, and open the clock', () => {
        const player = begin();
        const { run, press, until } = player;
        press({ x: TODAY.thu.x, z: TODAY.thu.z + 0.9 }, 'thu');
        until(() => run.game.stage === 'ask', 30);
        expect(player.said()).toEqual([said.thu.en]);
        for (const id of ['ba', 'khang', 'ngan'] as const) {
            press(beside(id), 'ask', id);
            run.answer([puzzles[id].pieces[0]]);
            expect(run.reason?.right).toBe(false);
            run.answer(puzzles[id].answer);
            expect(run.reason?.right).toBe(true);
            expect(run.hidesMeaning(replies[id])).toBe(true);
            until(() => run.game.asked.includes(id), 30);
        }
        expect(run.game.stage).toBe('clock');
        player.wait(4);
        run.walk.put(CLOCK_SIDE.bu);
        player.step();
        expect(run.walk.near?.kind).toBe('clock');
        player.wait(1.3, { hold: true });
        expect(run.game.stage).toBe('morning');
        expect(clockOf(run.game.clock)).toBe('8:00');
    });
});

describe('the morning', () => {
    it('lasts six minutes', () => {
        const { run, wait } = begin(MORNING);
        wait(30);
        expect(run.game.clock).toBeCloseTo(30 / MINUTE, 0);
        expect(clockOf(7.9)).toBe('8:07');
        expect(clockOf(60)).toBe('9:00');
    });
    it('stands still without a limit, until you walk', () => {
        const { run, wait } = begin(MORNING);
        run.timed(false);
        wait(10);
        expect(run.game.clock).toBe(0);
        wait(6, { z: 1 });
        expect(run.game.clock).toBeGreaterThan(0.8);
    });
    it.each(ASKS)('gives the thing of %s at the right time', (id) => {
        for (const minute of [MEETS[id][0], MEETS[id][1] - 0.5]) {
            const player = begin({ ...MORNING, clock: minute });
            player.press(PLACES[id].you, 'place', id);
            expect(player.run.game.got).toEqual([id]);
            expect(player.run.reason).toMatchObject({
                right: true,
                line: replies[id],
            });
            expect(player.run.hidesMeaning(replies[id])).toBe(false);
            if (id !== 'ba') expect(player.said()).toContain(ways[id].en);
        }
    });
    it.each(ASKS)('has nobody at the place of %s before and after', (id) => {
        for (const [minute, why] of [
            [MEETS[id][0] - 1, misses.early],
            [MEETS[id][1] + 0.2, misses.late],
        ] as const) {
            if (minute < 0) continue;
            const player = begin({ ...MORNING, clock: minute });
            player.press(PLACES[id].you, 'place', id);
            expect(player.run.game.got).toEqual([]);
            expect(player.run.reason?.text).toBe(why);
            expect(player.run.blown).toBeDefined();
        }
    });
    it('finds Ms. Ngan at no other stall, and Mr. Ba not at the front', () => {
        for (const [i, spot] of STALLS.entries()) {
            const player = begin({ ...MORNING, clock: 30 });
            player.press(spot, 'stall', `${i}`);
            expect(player.run.reason?.text).toBe(misses.stall);
        }
        const player = begin({ ...MORNING, clock: 43 });
        player.press({ x: DOOR.x - 0.3, z: DOOR.z }, 'door');
        expect(player.said()).toContain(said.back.en);
        expect(player.run.game.got).toEqual([]);
    });
    it('goes ten minutes back as often as you like, and keeps what you have', () => {
        const { run, count } = begin({ ...MORNING, clock: 35, got: ['khang'] });
        for (let i = 0; i < 6; i++) run.back();
        expect(run.game.clock).toBe(0);
        expect(run.game.got).toEqual(['khang']);
        expect(count('blink')).toBe(4);
    });
    it('runs fast only while you hold the key', () => {
        const { run, wait } = begin(MORNING);
        run.hurry(true);
        wait(6);
        const then = run.game.clock;
        expect(then).toBeGreaterThan(8);
        run.hurry(false);
        wait(6);
        expect(run.game.clock - then).toBeLessThan(1.2);
    });
    it('closes both streets while the bikes ride, and opens them again', () => {
        for (const [x0, x1, , z1] of MOUTHS) {
            const x = (x0 + x1) / 2;
            const shut = begin({ ...MORNING, clock: 20 });
            shut.run.walk.put({ x, z: z1 + 2 });
            shut.wait(3, { z: -1 });
            expect(shut.run.walk.you.z).toBeGreaterThan(z1);
            expect(shut.run.reason?.text).toBe(misses.bikes);
            const open = begin({ ...MORNING, clock: 39 });
            open.run.walk.put({ x, z: z1 + 2 });
            open.wait(3, { z: -1 });
            expect(open.run.walk.you.z).toBeLessThan(z1 - 2);
        }
    });
    it('never locks you in where the bikes or the truck come', () => {
        for (const [box, minute] of [
            [MOUTHS[0], 1.9],
            [MOUTHS[1], 1.9],
            [TRUCK_BOX, 34.9],
        ] as const) {
            const { run, wait } = begin({ ...MORNING, clock: minute });
            run.walk.put({
                x: (box[0] + box[1]) / 2,
                z: (box[2] + box[3]) / 2,
            });
            wait(2);
            const from = { ...run.walk.you };
            wait(4, { z: 1 });
            expect(away(from, run.walk.you)).toBeGreaterThan(2);
        }
    });
    it('whispers about ducks at both pipes, once each', () => {
        const player = begin(MORNING);
        for (const pipe of PIPES) {
            player.run.walk.put({ x: pipe.x + 1, z: pipe.z + 0.6 });
            player.wait(12);
        }
        expect(player.said()).toEqual(said.ducks.map(({ en }) => en));
    });
    it('starts again at 8:40 when you miss the bus', () => {
        const player = begin({ ...MORNING, clock: 54.5, got: ['khang', 'ba'] });
        player.until(() => player.run.game.clock < 50, 10);
        expect(player.run.game.clock).toBeCloseTo(MISSED, 0);
        expect(player.run.game.got).toEqual(['khang', 'ba']);
        expect(player.run.reason?.text).toBe(misses.bus);
    });
    it('lets you on the bus only with all three', () => {
        const some = begin({ ...MORNING, clock: 50, got: ['khang', 'ba'] });
        some.press(STOP, 'bus');
        expect(some.run.ride).toBeUndefined();
        expect(some.run.reason?.text).toBe(misses.things);
        const all = begin({ ...MORNING, clock: 50, got: [...ASKS] });
        all.until(() => all.said().includes(ways.ba.en), 10);
        all.press(STOP, 'bus');
        all.wait(RIDE + 0.2);
        expect(all.run.game.stage).toBe('talk');
    });
});

describe('the interview', () => {
    it.each(QUESTIONS)('takes only the answer to %s', (id) => {
        const player = begin({
            ...MORNING,
            stage: 'talk',
            got: [...ASKS],
            answered: QUESTIONS.slice(0, QUESTIONS.indexOf(id)),
        });
        const { run, until } = player;
        until(() => run.open, 30);
        expect(run.question).toBe(id);
        expect(run.hidesMeaning(questions[id].ask)).toBe(true);
        run.choose('wrong');
        expect(run.reason).toMatchObject({
            right: false,
            text: questions[id].why,
        });
        until(() => run.open, 30);
        expect(player.said()).toContain(said.interesting.en);
        expect(run.game.answered).not.toContain(id);
        run.choose('right');
        until(() => run.game.answered.includes(id), 30);
    });
});

describe('the whole chapter', () => {
    it('can be played through one morning', () => {
        const player = begin();
        const { run, press, until } = player;
        press({ x: TODAY.thu.x, z: TODAY.thu.z + 0.9 }, 'thu');
        until(() => run.game.stage === 'ask', 30);
        for (const id of ASKS) {
            press(beside(id), 'ask', id);
            run.answer(puzzles[id].answer);
            until(() => run.game.asked.includes(id), 30);
        }
        player.wait(4);
        run.walk.put(CLOCK_SIDE.bu);
        player.step();
        player.wait(1.3, { hold: true });
        for (const id of ASKS) {
            untilClock(player, MEETS[id][0] + 1);
            press(PLACES[id].you, 'place', id);
        }
        untilClock(player, BUS_AT[0] + 1);
        press(STOP, 'bus');
        for (const id of QUESTIONS) {
            until(() => run.open && run.question === id, 40);
            run.choose('right');
        }
        until(() => run.done, 90);
        expect(player.said().slice(-2)).toEqual([said.sure.en, said.hook.en]);
        expect(player.count('over')).toBe(1);
    });
    it.each([
        { stage: 'ask', asked: ['khang'] },
        { stage: 'clock', asked: [...ASKS] },
        { ...MORNING, clock: 23, got: ['khang'] },
        { ...MORNING, stage: 'talk', got: [...ASKS], answered: ['job'] },
    ] as Partial<Game>[])('goes on after a reload in $stage', (from) => {
        const { run, step } = begin(from);
        step();
        run.save();
        const again = begin(store.load());
        again.step();
        expect(again.run.game.stage).toBe(from.stage);
        expect(again.run.game.got).toEqual(from.got ?? []);
        expect(again.run.goal).toEqual(run.goal);
    });
    it('still ends when it was closed after the last answer', () => {
        const { run, until } = begin({
            ...MORNING,
            stage: 'talk',
            got: [...ASKS],
            answered: [...QUESTIONS],
        });
        until(() => run.done, 60);
    });
});
