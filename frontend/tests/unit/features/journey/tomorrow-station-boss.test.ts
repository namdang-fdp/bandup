// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { lines } from '@/features/journey/worlds/tomorrow-station/spoken';
import { sheetOf } from '@/features/journey/worlds/tomorrow-station/play-boss/components/practice';
import {
    SHEETS,
    slabAt,
    STARTS,
} from '@/features/journey/worlds/tomorrow-station/play-boss/data/map';
import {
    asks,
    facts,
    practice,
    reasons,
    report,
    said,
    slots,
    steps,
} from '@/features/journey/worlds/tomorrow-station/play-boss/data/talk';
import {
    createPlanes,
    LONG,
    stopsAt,
    WARNING,
} from '@/features/journey/worlds/tomorrow-station/play-boss/engine/planes';
import {
    createRun,
    END,
    LIMITS,
    STAND,
} from '@/features/journey/worlds/tomorrow-station/play-boss/engine/run';
import {
    fresh,
    PIECES,
    store,
    type Game,
} from '@/features/journey/worlds/tomorrow-station/play-boss/logic/game';
import { createPlayer } from './tomorrow-station-tools';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

/** Without a clock there are no planes either: the questions alone. */
function begin(from: Partial<Game> = {}, timed = false) {
    const player = createPlayer((emit) =>
        createRun({ ...fresh(), ...from }, emit),
    );
    player.run.timed(timed);
    return player;
}
type Player = ReturnType<typeof begin>;
function start(from: Partial<Game> = {}, timed = false) {
    const player = begin(from, timed);
    player.run.begin();
    player.until(() => player.run.phase === 'play', 20);
    return player;
}
const rightOf = (list: readonly object[]) =>
    list.findIndex((each) => 'right' in each);

function standOn({ run, until }: Player, i: number) {
    run.walk.put(SHEETS[i]);
    until(() => run.phase !== 'play' || run.game.tried.includes(i), STAND + 1);
}
/** As if you had jumped over there. */
function jumpTo({ run, step }: Player, i: number) {
    run.walk.put(slabAt(run.slab, i));
    step();
}
function grab({ run, step }: Player, i: number) {
    for (let n = 0; n < 30; n++) {
        if (run.game.got.includes(i) || run.game.gone.includes(i)) return;
        run.walk.put(run.paperAt(i));
        step();
        step({ use: run.walk.near?.id === `${i}` });
    }
    expect.fail(`not caught: ${i}`);
}
function drill({ run, until }: Player) {
    until(() => run.phase === 'drill', 20);
    practice[run.game.round - 1].forEach(() => run.drilled());
}

describe('round 1', () => {
    it.each([0, 1, 2])(
        'takes only the sheet that answers, question %i',
        (turn) => {
            const { ask, sheets } = asks[turn];
            expect(sheets.filter((sheet) => 'right' in sheet)).toHaveLength(1);
            for (const [i, sheet] of sheets.entries()) {
                const player = start({ turn });
                expect(player.said()).toEqual([ask.en]);
                expect(player.run.hidesMeaning(ask)).toBe(true);
                standOn(player, i);
                const right = 'right' in sheet;
                expect(player.run.reason).toMatchObject({
                    right,
                    text: sheet.why,
                });
                expect(player.run.game).toMatchObject(
                    right
                        ? { turn: turn + 1, shields: 3, tried: [] }
                        : { turn, shields: 2, tried: [i] },
                );
                expect(player.run.hidesMeaning(ask)).toBe(!right);
            }
        },
    );
    it('lets you run over the wrong one', () => {
        const player = start();
        player.run.walk.put(SHEETS[1]);
        player.wait(STAND - 0.4);
        player.run.walk.put(STARTS[0]);
        player.wait(2);
        expect(player.run.game.shields).toBe(3);
    });
    it('throws no plane before the first answer, and costs a shield when time is up', () => {
        const player = start({}, true);
        player.wait(LIMITS[0] - 0.5);
        expect(player.run.game.shields).toBe(3);
        player.until(() => player.run.game.shields === 2, 1);
        expect(player.run.reason?.text).toBe(reasons.late);
        expect(player.run.phase).toBe('play');
    });
    it('throws planes from then on', () => {
        const player = start({ turn: 1 }, true);
        player.until(() => player.run.game.shields === 2, 8);
        expect(player.run.reason?.text).toBe(reasons.hit);
    });
    it('has neither planes nor an end of time when you want no clock', () => {
        const player = start({ turn: 1 });
        player.wait(60);
        expect(player.run.game.shields).toBe(3);
        expect(player.run.planes.list).toHaveLength(0);
    });
});

describe('a paper plane', () => {
    const fly = (you: { x: number; z: number; air: number }, move = 0) => {
        const planes = createPlanes();
        planes.throw({ x: 6, z: -6 }, you);
        const late = { ...you, x: you.x + move, z: you.z + move };
        let hit = false;
        for (let time = 0; time < WARNING + 3; time += 1 / 30)
            hit = planes.step(late, 1 / 30) || hit;
        expect(planes.list).toHaveLength(0);
        return hit;
    };
    it('hits who stays, and nobody who steps aside or jumps', () => {
        expect(fly({ x: 6, z: 6, air: 0 })).toBe(true);
        expect(fly({ x: 6, z: 6, air: 0 }, 1)).toBe(false);
        expect(fly({ x: 6, z: 6, air: 0.45 })).toBe(false);
    });
    it('does not get through the mast', () => {
        expect(fly({ x: -6, z: 6, air: 0 })).toBe(false);
        expect(stopsAt({ x: 0, z: -9 }, { x: 0, z: 1 })).toBeLessThan(9);
        expect(stopsAt({ x: 5, z: -9 }, { x: 0, z: 1 })).toBe(LONG);
        expect(stopsAt({ x: 0, z: -9 }, { x: 0, z: -1 })).toBe(LONG);
    });
});

describe('round 2', () => {
    it.each([0, 1, 2, 3])(
        'holds you only on the right word, step %i',
        (turn) => {
            const { words, full, gap } = steps[turn];
            const right = rightOf(words);
            expect(words.filter((word) => word.right)).toHaveLength(1);
            expect(gap.replace('___', words[right].word)).toBe(full.en);
            for (const [i, word] of words.entries()) {
                const player = start({ round: 2, turn });
                const before = player.run.slab;
                jumpTo(player, i);
                expect(player.run.reason).toMatchObject({
                    right: i === right,
                    text: word.why,
                });
                expect(player.run.game.shields).toBe(i === right ? 3 : 2);
                if (i === right) {
                    expect(player.run.game.turn).toBe(turn + 1);
                    expect(player.run.slab).toEqual(slabAt(before, i));
                    continue;
                }
                // Back on the slab from which you jumped, with one less to choose from
                player.until(() => player.run.phase === 'play', 3);
                expect(player.run.walk.you).toMatchObject({ ...before, y: 0 });
                expect(
                    player.run.options().filter(({ there }) => there),
                ).toHaveLength(2);
            }
        },
    );
    it('does not let you run off, but jump', () => {
        const player = start({ round: 2 });
        const { you } = player.run.walk;
        player.wait(2, { z: -1, run: true });
        expect(you.z).toBeGreaterThan(STARTS[1].z - 1.2);
        player.until(
            () => player.run.game.turn || player.run.game.tried.length,
            2,
            {
                z: -1,
                run: true,
                jump: true,
            },
        );
    });
    it('costs nothing when you miss all the slabs', () => {
        const player = start({ round: 2 });
        player.run.walk.put({ x: 6, z: 9 });
        player.step();
        expect(player.run.phase).toBe('fall');
        player.until(() => player.run.phase === 'play', 3);
        expect(player.run.game.shields).toBe(3);
    });
});

describe('round 3', () => {
    it('wants the three that answer; the others bite once and are gone', () => {
        for (const [i, fact] of facts.entries()) {
            const player = start({ round: 3 });
            grab(player, i);
            expect(player.run.reason).toMatchObject({
                right: !!fact.right,
                text: fact.why,
            });
            expect(player.run.game).toMatchObject(
                fact.right
                    ? { got: [i], gone: [], shields: 3 }
                    : { got: [], gone: [i], shields: 2 },
            );
        }
    });
    it('keeps what you have when time is up', () => {
        const player = start({ round: 3 }, true);
        const right = rightOf(facts);
        grab(player, right);
        player.until(() => {
            // Planes are not what this is about.
            player.run.game.shields = 3;
            return player.run.reason?.text === reasons.lateFacts;
        }, LIMITS[2] + 2);
        expect(player.run.game.got).toEqual([right]);
    });
});

describe('without a shield', () => {
    it.each([1, 2, 3])(
        'you practise three sentences of round %i, and go on there',
        (round) => {
            const player = start({
                round,
                shields: 1,
                turn: round === 3 ? 0 : 1,
            });
            if (round === 1) standOn(player, 0);
            if (round === 2) jumpTo(player, 1);
            if (round === 3) grab(player, 0);
            expect(player.run.phase).toBe('lost');
            player.until(() => player.run.phase === 'drill', 20);
            expect(player.said().at(-1)).toBe(said.lost.en);
            // A reload does not save you from it.
            player.run.save();
            const again = begin(store.load());
            expect(again.run.phase).toBe('drill');
            drill(again);
            expect(again.run.game).toMatchObject({
                round,
                turn: round === 3 ? 0 : 1,
                shields: 3,
            });
            again.until(() => again.run.phase === 'play', 20);
        },
    );
    it('has exercises that can be done with the number keys', () => {
        expect(practice.map((list) => list.map(({ id }) => id))).toEqual([
            ['t4-1', 't4-5b', 't3-1'],
            ['t2-2', 't2-4', 't2-7'],
            ['t4-2', 't4-3', 't1-6a'],
        ]);
        for (const task of practice.flat()) {
            const { pieces, answers } = sheetOf(task);
            for (const answer of answers)
                for (const piece of answer) expect(pieces).toContain(piece);
            expect(new Set(pieces).size).toBe(pieces.length);
            expect(pieces.length).toBeLessThan(10);
        }
    });
});

describe('the report', () => {
    const open = (turn: number) => {
        const player = begin({ round: 4, turn });
        player.press({ x: 0, z: 1.75 }, 'mast');
        expect(player.run.sorting).toBe(true);
        return player;
    };
    it.each([0, 1, 2, 3, 4])(
        'takes one of three strips, line %i, and never a shield',
        (turn) => {
            const { strips } = slots[turn];
            expect(strips.filter(({ right }) => right)).toHaveLength(1);
            for (const [i, strip] of strips.entries()) {
                const player = open(turn);
                player.run.paste(i);
                expect(player.run.reason).toMatchObject({
                    right: !!strip.right,
                    text: strip.why,
                });
                expect(player.run.game.shields).toBe(3);
                if (!strip.right)
                    expect(player.run.game).toMatchObject({ turn, tried: [i] });
                else if (turn < 4) expect(player.run.game.turn).toBe(turn + 1);
                else expect(player.run.game.round).toBe(5);
            }
        },
    );
    it('hears about a duck in between', () => {
        const player = open(1);
        player.run.paste(rightOf(slots[1].strips));
        expect(player.said()).toContain(said.duck.en);
    });
});

describe('the end', () => {
    it('reads the news, strikes nine, and puts the ticket together', () => {
        const player = begin({ round: 5 });
        const { run, until } = player;
        until(() => run.game.end === END.piece, 200);
        expect(player.said()).toEqual(
            [...report, ...said.peace, said.thu].map(({ en }) => en),
        );
        const strokes = player.events.filter(
            (event) =>
                event.type === 'effect' &&
                'name' in event &&
                event.name === 'strike',
        );
        expect(strokes).toHaveLength(9);
        player.press({ x: 0.1, z: 2.6 }, 'piece');
        until(() => run.game.end === END.ticket, 60);
        for (let i = 0; i < PIECES; i++) run.put();
        until(() => run.done, 60);
        expect(player.said().slice(-3)).toEqual(
            [said.old, said.me, said.late].map(({ en }) => en),
        );
        expect(player.count('over')).toBe(1);
    });
    it.each(Object.values(END))('goes on after a reload at step %i', (end) => {
        const { run, until, press, step } = begin({ round: 5, end });
        step();
        until(() => run.game.end === END.piece || end > END.piece, 200);
        if (end <= END.piece) press({ x: 0.1, z: 2.6 }, 'piece');
        until(() => run.game.end >= END.ticket, 60);
        if (run.game.end === END.ticket)
            for (let i = 0; i < PIECES; i++) run.put();
        until(() => run.done, 60);
    });
});

describe('the whole boss', () => {
    it('can be won from the first question to the last line', () => {
        const player = begin();
        const { run, until } = player;
        for (const round of [1, 2, 3]) {
            until(() => run.phase === 'card' && run.game.round === round, 10);
            expect(run.rings).toBe(round - 1);
            run.begin();
            if (round === 1)
                for (const { sheets } of asks) {
                    until(() => run.phase === 'play', 20);
                    standOn(player, rightOf(sheets));
                }
            if (round === 2)
                for (const { words } of steps) {
                    until(() => run.phase === 'play', 20);
                    jumpTo(player, rightOf(words));
                }
            if (round === 3) {
                until(() => run.phase === 'play', 20);
                for (const [i, { right }] of facts.entries())
                    if (right) grab(player, i);
            }
            expect(run.rings).toBe(round);
        }
        until(() => run.phase === 'build', 10);
        expect(player.said().at(-1)).toBe(said.build.en);
        player.press({ x: 0, z: 1.75 }, 'mast');
        for (const { strips } of slots) run.paste(rightOf(strips));
        expect(run.game).toMatchObject({ round: 5, shields: 3, missed: {} });
        expect(run.rings).toBe(4);
    });
    it.each([
        { round: 1, turn: 2, shields: 1 },
        { round: 2, turn: 3, tried: [0] },
        { round: 3, got: [1], gone: [0] },
        { round: 4, turn: 3, tried: [2] },
    ])('goes on after a reload in round $round', (from) => {
        const { run, step } = begin(from);
        step();
        run.save();
        const again = begin(store.load());
        again.step();
        expect(again.run.game).toMatchObject(from);
        if (from.round > 3) return;
        again.run.begin();
        again.until(() => again.run.phase === 'play', 20);
    });
    it.each([
        { round: 1, turn: 3 },
        { round: 2, turn: 4 },
        { round: 3, turn: 1, got: [1, 3, 5] },
    ])('opens the next round when it was closed after round $round', (from) => {
        expect(begin(from).run.game).toMatchObject({
            round: from.round + 1,
            turn: 0,
        });
    });
    it('gives the voices no sentence with a mistake, and no duck of the strips', () => {
        const all = JSON.stringify(lines);
        for (const { strips } of slots)
            for (const { en, right } of strips)
                expect(all.includes(JSON.stringify(en))).toBe(!!right);
        for (const { en } of Object.values(said).flat())
            expect(all).toContain(JSON.stringify(en));
    });
});
