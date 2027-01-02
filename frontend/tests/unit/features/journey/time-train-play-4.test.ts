// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { answerTo } from '@/features/journey/worlds/time-train/place/logic/ask';
import {
    AGAIN,
    DOWN,
    HATCH,
    HOLE,
    LADDER,
    LANES,
    MARKS,
    SOUP,
} from '@/features/journey/worlds/time-train/play-4/data/roof';
import {
    asks,
    hatch,
    nothing,
    PAGES,
    PARTS,
    said,
    SIGNS,
    thoughts,
    type PlaceId,
} from '@/features/journey/worlds/time-train/play-4/data/talk';
import {
    createRun,
    PLACES,
    type Event,
} from '@/features/journey/worlds/time-train/play-4/engine/run';
import {
    BRIDGE,
    collected,
    fresh,
    isPast,
    isUnder,
    passed,
    RINGS,
    steams,
    store,
    type Torn,
} from '@/features/journey/worlds/time-train/play-4/logic/game';
import { playerOf } from './time-train-player';

vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const play = (from?: Partial<Torn>) => {
    if (from) store.save({ ...fresh(), ...from });
    return playerOf((emit) =>
        createRun(store.load(), emit as (e: Event) => void),
    );
};
type Player = ReturnType<typeof play>;
const onRoof = (signs: number) =>
    play({ stage: 'roof', pages: 4, shut: true, signs });
const reason = (p: Player) => p.run.asking.reason;

/** Goes there and looks. */
function look(p: Player, id: PlaceId) {
    const { x, z } = PLACES[id];
    p.go({ x, z: Math.min(-0.4, z + 0.5) });
    expect(p.run.walk.near).toMatchObject({ kind: 'look', id });
    p.press();
}
function read(p: Player, n: number) {
    expect(p.run.reads).toBe(n);
    p.run.close();
    expect(p.run.game.pages).toBe(n + 1);
    expect(reason(p)?.text).toBe(PAGES[n].found);
}
function first(p: Player) {
    expect(p.run.mark).toBeDefined();
    p.go({ x: 4.7, z: 0.1 });
    p.press();
    expect(p.said(said.torn.en)).toBe(true);
    read(p, 0);
}
function second(p: Player) {
    look(p, 'big');
    expect(p.run.loose).toBe(true);
    expect(p.run.game.pages).toBe(1);
    p.go({ x: PLACES.big.x, z: -0.5 });
    p.press();
    expect(p.run.game.shut).toBe(true);
    p.wait(3);
    take(p);
}
function take(p: Player) {
    const { x, z } = p.run.sheet;
    p.go({ x, z: z - 0.3 });
    p.press();
    read(p, 1);
}
const run = { x: -1, run: true };

/* Each sign, as it says */
function under(p: Player) {
    expect(p.run.sign).toBe(0);
    expect(p.until(() => p.run.probe().front > p.run.you.x - 2)).toBe(true);
    expect(p.until(() => p.run.game.signs === 1, 10, { z: 1 })).toBe(true);
}
function over(p: Player) {
    p.until(() => p.run.you.x < HOLE.x1 + 1, 20, run);
    expect(p.run.sign).toBe(1);
    expect(p.until(() => p.run.rings === 2, 10)).toBe(true);
    expect(
        p.until(() => p.run.game.signs === 2, 5, { ...run, jump: true }),
    ).toBe(true);
}
function right(p: Player) {
    p.straight({ x: LANES.x1 + 1, z: -0.8 });
    expect(p.run.sign).toBe(2);
    expect(p.until(() => p.run.game.signs === 3, 8, run)).toBe(true);
}
function ladder(p: Player) {
    p.straight({ x: 94, z: 0.3 });
    p.straight({ x: DOWN.x, z: 0.3 });
    p.straight({ x: DOWN.x, z: -0.5 });
    expect(p.run.walk.near).toMatchObject({ kind: 'down', id: 'ladder' });
    p.press();
    expect(p.run.game.stage).toBe('talk');
}
function questions(p: Player) {
    p.go({ x: 25.6, z: 0 });
    p.press();
    expect(p.run.asking.ask?.id).toBe('sea');
    expect(p.run.asking.answer(asks.sea.answer)?.right).toBe(true);
    expect(p.until(() => p.run.asking.ask?.id === 'why', 30)).toBe(true);
    expect(p.run.asking.answer(asks.why.answer)?.right).toBe(true);
    expect(p.until(() => p.run.done, 60)).toBe(true);
    expect(p.count('over')).toBe(1);
}

describe('the sentences', () => {
    it('takes every right order, and explains every wrong one', () => {
        for (const ask of Object.values(asks)) {
            for (const pieces of [ask.answer, ...(ask.also ?? [])])
                expect(answerTo(ask, pieces).right).toBe(true);
            for (const { pieces = [[ask.pieces[0]]], line, note } of ask.slips)
                for (const wrong of pieces) {
                    expect(answerTo(ask, wrong)).toMatchObject({
                        right: false,
                        replies: [line],
                        note,
                    });
                    for (const piece of wrong)
                        expect(ask.pieces).toContain(piece);
                }
        }
    });
});

describe('the rules', () => {
    it('counts pages and signs', () => {
        expect(collected({ ...fresh(), pages: 3 })).toMatchObject({
            pages: 4,
            stage: 'compare',
        });
        expect(passed({ ...fresh(), stage: 'roof', signs: 3 }).stage).toBe(
            'talk',
        );
        expect(passed(fresh()).signs).toBe(0);
    });
    it('has a bridge in two parts', () => {
        expect(isUnder(0, 5)).toBe(false);
        expect(isUnder(5, 4)).toBe(true);
        // Between the lights you could stand, but not for long.
        expect(isUnder(9.4, 5)).toBe(false);
        expect(isUnder(12, 5)).toBe(true);
        expect(isPast(12, 5)).toBe(false);
        expect(isPast(5.5 + BRIDGE.long, 5)).toBe(true);
    });
    it('stops the steam for a moment after the first ring, and for good after the second', () => {
        expect(steams(1)).toBe(true);
        expect(steams(RINGS[0] + 1)).toBe(false);
        expect(steams(RINGS[1] - 0.5)).toBe(true);
        expect(steams(RINGS[1] + 20)).toBe(false);
    });
});

describe('the chapter', () => {
    it('can be played from start to end, with a reload after every part', () => {
        const p = play();
        first(p);
        p.reload();
        second(p);
        expect(p.said(said.flew.en)).toBe(true);
        p.reload();
        look(p, 'lamp');
        read(p, 2);
        p.reload();
        look(p, 'glass');
        read(p, 3);
        p.reload();
        expect(p.run.compares).toBe(true);
        expect(p.run.tap(1)).toEqual({ right: true });
        expect(p.until(() => p.run.asking.on, 15)).toBe(true);
        p.reload();
        p.run.asking.answer(asks.opened.answer);
        expect(p.until(() => p.run.game.stage === 'meet', 15)).toBe(true);
        p.reload();
        expect(p.until(() => p.run.game.stage === 'climb', 40)).toBe(true);
        for (const line of [said.weren, said.roof, said.ladder])
            expect(p.said(line.en)).toBe(true);
        p.reload();
        p.go({ x: LADDER.x, z: -0.6 });
        p.press();
        for (const pass of [under, over, right, ladder]) {
            p.reload();
            pass(p);
        }
        p.reload();
        questions(p);
        for (const line of [said.never, said.turns, said.wish, said.did])
            expect(p.said(line.en)).toBe(true);
        expect(p.run.probe().grown).toBe(1);
        expect(p.reload().done).toBe(true);
    });

    it('can be played in one go too', () => {
        const p = onRoof(0);
        for (const pass of [under, over, right, ladder, questions]) pass(p);
    });

    it('says what is at every other place, and lets you look on', () => {
        const p = play({ pages: 2, shut: true });
        const wrong = (Object.keys(PLACES) as PlaceId[]).filter(
            (id) => id !== 'lamp',
        );
        for (const id of wrong) {
            look(p, id);
            expect(reason(p)).toMatchObject({
                text: nothing[id],
                right: false,
            });
            expect(p.run.places).not.toContain(id);
        }
        expect(p.said(said.lamp.en)).toBe(true);
        look(p, 'lamp');
        read(p, 2);
    });

    it('carries the page away until the window is shut', () => {
        const p = play({ pages: 1 });
        look(p, 'big');
        for (let i = 0; i < 4; i++) {
            p.wait(2);
            const { x, z } = p.run.sheet;
            p.go({ x, z: 0.4 });
            p.wait(0.5);
            expect(Math.abs(p.run.sheet.x - x)).toBeGreaterThan(1);
            expect(p.run.walk.near?.kind).not.toBe('page');
        }
        p.go({ x: PLACES.big.x, z: -0.5 });
        p.press();
        // It is saved that the window is shut.
        p.reload();
        expect(p.run.loose).toBe(true);
        p.wait(2);
        take(p);
    });

    it('only takes the part about the place', () => {
        const p = play({ stage: 'compare', pages: 4, shut: true });
        for (const i of [0, 2]) {
            expect(p.run.tap(i)).toEqual({ right: false });
            expect(reason(p)?.text).toBe(PARTS[i].note);
        }
        expect(p.said(said.maybe.en)).toBe(true);
        expect(p.run.game.missed.claim).toBe(2);
        expect(p.run.tap(1)).toEqual({ right: true });
        expect(p.run.tap(1)).toBeUndefined();
    });
});

describe('on the roof', () => {
    /** What went wrong, and that you may try again. */
    const tripped = (p: Player, n: number, from?: number) => {
        expect(reason(p)).toMatchObject({ text: SIGNS[n].wrong, right: false });
        expect(p.said(said.right.en)).toBe(true);
        expect(p.run.game.missed[`sign${n}`]).toBe(1);
        expect(p.until(() => !p.run.probe().falls, 5)).toBe(true);
        expect(p.run.game.signs).toBe(n);
        if (from) expect(p.run.you.x).toBeCloseTo(from, 0);
    };
    it('bumps you when you stand, or get up after the first light', () => {
        for (const early of [false, true]) {
            localStorage.clear();
            const p = onRoof(0);
            if (early) {
                p.until(() => p.run.probe().front > p.run.you.x - 2);
                p.until(() => p.run.probe().front > p.run.you.x + 4, 10, {
                    z: 1,
                });
                expect(p.run.probe().falls).toBeUndefined();
            }
            expect(p.until(() => p.run.probe().falls === 'bump', 15)).toBe(
                true,
            );
            tripped(p, 0);
            under(p);
        }
    });
    it('does not let you run away from the bridge', () => {
        const p = onRoof(0);
        p.wait(4, run);
        expect(p.run.you.x).toBeGreaterThan(119);
    });
    it('comes later without time limits', () => {
        const p = onRoof(0);
        p.run.timed(false);
        p.until(() => p.run.probe().falls, 20);
        p.until(() => !p.run.probe().falls, 5);
        p.wait(12);
        expect(p.run.probe().falls).toBeUndefined();
    });
    it('throws you into the net before the second ring', () => {
        for (const ring of [0, 1]) {
            localStorage.clear();
            const p = onRoof(1);
            p.until(() => p.run.you.x < HOLE.x1 + 1, 20, run);
            p.until(() => p.run.rings === ring, 10);
            p.until(() => p.run.probe().falls === 'net', 5, {
                ...run,
                jump: true,
            });
            tripped(p, 1, AGAIN[1]);
            over(p);
        }
    });
    it('needs a jump after the second ring', () => {
        const p = onRoof(1);
        p.until(() => p.run.you.x < HOLE.x1 + 1, 20, run);
        p.until(() => p.run.rings === 2, 10);
        expect(p.until(() => p.run.probe().falls === 'net', 5, run)).toBe(true);
        expect(reason(p)?.text.vi).toContain('phím cách');
    });
    it('slides back on the left side', () => {
        const p = onRoof(2);
        p.straight({ x: LANES.x1 + 1, z: 0.8 });
        expect(p.until(() => p.run.probe().falls === 'slide', 8, run)).toBe(
            true,
        );
        expect(p.run.you.x).toBeLessThan(SOUP.x1);
        tripped(p, 2, AGAIN[2]);
        right(p);
    });
    it('has only marks where the ladder was', () => {
        const p = onRoof(3);
        for (const [{ x, z }, text] of [
            [MARKS, SIGNS[3].wrong],
            [HATCH, hatch],
        ] as const) {
            p.straight({ x, z: z - 0.3 });
            p.press();
            expect(reason(p)).toMatchObject({ text, right: false });
        }
        expect(p.run.mark).toBeUndefined();
        ladder(p);
        expect(p.until(() => reason(p)?.text === thoughts.down, 15)).toBe(true);
    });
});
