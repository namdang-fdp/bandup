// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { within } from '@/features/journey/street/logic/spot';
import {
    GATE,
    LOCK,
} from '@/features/journey/worlds/tomorrow-station/place/hill';
import {
    BOARD_AT,
    courtAt,
    HEAPS,
    LEGS,
    pasteAt,
    TENTS,
    ways,
} from '@/features/journey/worlds/tomorrow-station/play-4/data/map';
import {
    forks,
    gates,
    misplaced,
    ORDER,
    PARTS,
    parts,
    reasons,
    said,
    type PartId,
} from '@/features/journey/worlds/tomorrow-station/play-4/data/talk';
import {
    createRun,
    LIMIT,
} from '@/features/journey/worlds/tomorrow-station/play-4/engine/run';
import {
    fresh,
    holds,
    store,
    type Game,
} from '@/features/journey/worlds/tomorrow-station/play-4/logic/game';
import { createPlayer, orders } from './tomorrow-station-tools';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const begin = (from: Partial<Game> = {}) =>
    createPlayer((emit) => createRun({ ...fresh(), ...from }, emit));
type Player = ReturnType<typeof begin>;
const middle = ([x0, x1, z0, z1]: readonly number[]) => ({
    x: (x0 + x1) / 2,
    z: (z0 + z1) / 2,
});
const TURNS = forks.map((fork, i) => [i, fork] as const);
const GATES = gates.map((gate, i) => [i, gate] as const);

function reach({ run, until }: Player, i: number) {
    run.walk.put(courtAt(i));
    until(() => run.asks === gates[i], 5);
}
/** Catches this paper and brings it to the gate. */
function paste(player: Player, i: number, sheet: number) {
    const { run, step } = player;
    for (let n = 0; n < 20 && run.held !== sheet; n++) {
        const { x, z } = run.sheetAt(sheet);
        player.press({ x, z });
    }
    expect(run.held).toBe(sheet);
    player.press({ x: pasteAt(i).x, z: pasteAt(i).z }, 'gate');
    step();
}
const hang = ({ run }: Player, list: readonly PartId[]) =>
    list.forEach((id) => run.place(id));

describe('the chase', () => {
    it('runs away when you come near, and is gone before the turning', () => {
        const { run, until } = begin();
        run.walk.put(LEGS[0].from);
        until(() => run.does === 'runs', 1);
        until(() => run.does === 'gone', 5);
        expect(run.it.x).toBeLessThan(ways.steps[0]);
    });
    it('tells a story about ducks when you take long', () => {
        const player = begin();
        player.wait(30);
        expect(player.said()).toEqual(
            expect.arrayContaining(said.ducks.map(({ en }) => en)),
        );
    });
    it.each(TURNS)('only goes on the right way at turning %i', (i, fork) => {
        const player = begin({ fork: i });
        const { run, step } = player;
        for (const way of fork.wrong) {
            run.walk.put(middle(ways[way]));
            step();
            expect(run.game.fork).toBe(i);
            expect(run.reason?.text).toBe(reasons[i].wrong);
        }
        run.walk.put(middle(ways[fork.right]));
        step();
        expect(run.game.fork).toBe(i + 1);
        expect(run.reason).toMatchObject({
            right: true,
            line: fork.call,
            text: reasons[i].right,
        });
    });
    it.each(TURNS)(
        'is called to you at turning %i, without a meaning',
        (i, { call }) => {
            const player = begin({ fork: i });
            expect(player.run.hidesMeaning(call)).toBe(true);
            player.wait(1);
            const spots = [
                { x: 12, z: 3 },
                { x: 29, z: -12 },
                { x: 41, z: -19 },
            ];
            player.run.walk.put(spots[i]);
            player.wait(3);
            expect(player.said()).toContain(call.en);
            expect(begin({ fork: i + 1 }).run.hidesMeaning(call)).toBe(false);
        },
    );
    it('needs a jump over a heap of paper', () => {
        const [x0, x1] = HEAPS[0];
        const player = begin();
        player.run.walk.put({ x: x0 - 1.5, z: 3 });
        player.wait(2, { x: 1, run: true });
        expect(player.run.walk.you.x).toBeLessThan(x0);
        player.wait(0.5, { x: -1 });
        player.wait(0.25, { x: 1, run: true });
        player.wait(0.8, { x: 1, run: true, jump: true });
        expect(player.run.walk.you.x).toBeGreaterThan(x1);
    });
    it('lets you crawl under a sheet, slowly', () => {
        const player = begin();
        player.run.walk.put(middle(TENTS[0]));
        player.step();
        expect(player.run.pose.digs).toBe(true);
        const { x } = player.run.walk.you;
        player.wait(0.5, { x: 1, run: true });
        expect(player.run.walk.you.x - x).toBeLessThan(1.4);
    });
    it('never opens the gate over the stone steps', () => {
        const player = begin();
        player.run.walk.put({ x: 12, z: -6 });
        player.wait(2, { z: -1 });
        expect(player.run.walk.you.z).toBeGreaterThan(LOCK[3]);
    });
});

describe('the gates', () => {
    it.each(GATES)(
        'have one right paper, gate %i',
        (i, { ask, sheets, keys }) => {
            expect(sheets.filter(({ right }) => right)).toHaveLength(1);
            for (const key of keys) expect(ask.en).toContain(key);
            for (const [n, sheet] of sheets.entries()) {
                const player = begin({ stage: 'gates', gate: i, fork: 3 });
                reach(player, i);
                expect(player.said()).toEqual([ask.en]);
                paste(player, i, n);
                expect(player.run.game.gate).toBe(sheet.right ? i + 1 : i);
                expect(player.run.reason).toMatchObject({
                    right: !!sheet.right,
                    text: sheet.why,
                });
                if (sheet.right) continue;
                // It says so, asks again, and that paper is gone.
                expect(player.said().slice(-2)).toEqual([
                    said.asked.en,
                    ask.en,
                ]);
                expect(player.run.lit).toBe(true);
                expect(player.run.game.tried).toEqual([n]);
            }
        },
    );
    it('hold you back until they open', () => {
        const player = begin({ stage: 'gates', fork: 3 });
        reach(player, 0);
        const on = () => {
            player.run.walk.put({ x: GATE.x, z: GATE.z[0] + 1 });
            player.wait(1.5, { z: -1, run: true });
            return player.run.walk.you.z < GATE.z[0];
        };
        expect(on()).toBe(false);
        paste(player, 0, 1);
        expect(on()).toBe(true);
    });
    it('send the papers to you after forty seconds, and nothing worse', () => {
        const player = begin({ stage: 'gates', fork: 3 });
        const { run } = player;
        reach(player, 0);
        player.until(() => run.kind, LIMIT + 15);
        expect(run.game).toMatchObject({ gate: 0, tried: [], missed: {} });
        for (const i of [0, 1, 2]) {
            const { x, z } = run.sheetAt(i);
            expect(
                Math.hypot(x - run.walk.you.x, z - run.walk.you.z),
            ).toBeLessThan(1.5);
        }
        paste(player, 0, 1);
        expect(run.game.gate).toBe(1);
    });
    it('know no time when you want none', () => {
        const player = begin({ stage: 'gates', fork: 3 });
        player.run.timed(false);
        reach(player, 0);
        player.wait(LIMIT + 15);
        expect(player.run.kind).toBe(false);
        expect(player.run.left).toBeUndefined();
    });
});

describe('the news', () => {
    const NEWS: Partial<Game> = { stage: 'news', fork: 3, gate: 3 };
    const open = (from: Partial<Game> = {}) => {
        const player = begin({ ...NEWS, ...from });
        player.press(BOARD_AT, 'board');
        expect(player.run.sorting).toBe(true);
        return player;
    };
    it('has one order, and every other one falls down from its first mistake', () => {
        let right = 0;
        for (const list of orders(PARTS, 5) as PartId[][]) {
            if (list.length < 5) continue;
            const good = holds(list);
            if (good === 5) right++;
            else expect(list[good]).not.toBe(ORDER[good]);
            expect(list.slice(0, good)).toEqual(ORDER.slice(0, good));
        }
        expect(right).toBe(1);
        expect(ORDER.map((id) => parts[id].en)[0]).toBe(
            'Our school is having an open day next Saturday.',
        );
    });
    // The opening is never the first mistake.
    it.each(PARTS.filter((id) => id !== 'b'))('says why %s is wrong', (id) => {
        const before = ORDER.includes(id) ? 0 : 1;
        const rest = PARTS.filter(
            (each) => each !== id && !ORDER.slice(0, before).includes(each),
        );
        const list = [...ORDER.slice(0, before), id, ...rest].slice(0, 5);
        const player = open();
        hang(player, list);
        player.run.check();
        expect(player.run.reason).toMatchObject({
            right: false,
            text: misplaced[id],
        });
        expect(player.run.game.parts).toEqual(ORDER.slice(0, before));
        expect(player.run.sorting).toBe(true);
    });
    it('takes a sentence down with all that came after it', () => {
        const player = open();
        hang(player, ['b', 'f', 'a']);
        player.run.place('f');
        expect(player.run.game.parts).toEqual(['b']);
        player.run.check();
        expect(player.run.reason).toBeUndefined();
    });
    it('ends with the storm', () => {
        const player = open();
        hang(player, ORDER);
        player.run.check();
        player.until(() => player.run.done, 90);
        expect(player.said()).toEqual(
            [...said.sad, said.storm].map(({ en }) => en),
        );
        expect(player.count('over')).toBe(1);
    });
});

describe('the whole chapter', () => {
    it('can be played from the road to the tower', () => {
        const player = begin();
        const { run, until } = player;
        for (const { right } of forks) {
            run.walk.put(LEGS[run.game.fork].from);
            until(() => run.does === 'gone', 12);
            run.walk.put(middle(ways[right]));
            player.step();
        }
        run.walk.put(LEGS[3].from);
        until(() => run.game.stage === 'gates', 12);
        for (const [i, { sheets }] of GATES) {
            reach(player, i);
            paste(
                player,
                i,
                sheets.findIndex(({ right }) => right),
            );
        }
        expect(run.game.stage).toBe('news');
        player.press(BOARD_AT, 'board');
        hang(player, ORDER);
        run.check();
        until(() => run.done, 90);
    });
    it.each([
        { stage: 'chase', fork: 2 },
        { stage: 'gates', fork: 3, gate: 1, tried: [0] },
        { stage: 'news', fork: 3, gate: 3, parts: ['b', 'f'] },
    ] as Partial<Game>[])('goes on after a reload in $stage', (from) => {
        const { run, step } = begin(from);
        step();
        run.save();
        const again = begin(store.load());
        again.step();
        expect(again.run.game).toMatchObject(from);
        expect(again.run.goal).toEqual(run.goal);
        const ground = run.map.place.floors.some((floor) =>
            within(
                [floor[0], floor[1], floor[2], floor[3]],
                again.run.walk.you,
            ),
        );
        expect(ground).toBe(true);
    });
    it('still ends when it was closed after the last sentence', () => {
        const { run, until } = begin({
            stage: 'news',
            fork: 3,
            gate: 3,
            parts: [...ORDER],
        });
        until(() => run.done, 60);
    });
});
