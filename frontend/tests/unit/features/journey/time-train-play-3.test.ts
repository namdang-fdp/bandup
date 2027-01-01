// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { answerTo } from '@/features/journey/worlds/time-train/place/logic/ask';
import {
    blocks,
    chances,
    LINKS,
    said,
    thoughts,
} from '@/features/journey/worlds/time-train/play-3/data/talk';
import {
    createRun,
    PAPERS,
    SCREW,
    type Event,
} from '@/features/journey/worlds/time-train/play-3/engine/run';
import {
    afterMiss,
    fresh,
    linked,
    LOST,
    SECONDS,
    store,
    TROLLEY,
    type Chain,
} from '@/features/journey/worlds/time-train/play-3/logic/game';
import { playerOf } from './time-train-player';

vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const play = (from?: Partial<Chain>) => {
    if (from) store.save({ ...fresh(), ...from });
    return playerOf((emit) =>
        createRun(store.load(), emit as (e: Event) => void),
    );
};
type Player = ReturnType<typeof play>;

function readPaper(p: Player) {
    const { links } = p.run.game;
    const { x, z } = PAPERS[links];
    p.go({ x, z: z > 0 ? 0.3 : -0.6 });
    p.press();
    expect(p.run.reads).toBe(true);
    p.run.close();
    expect(p.run.asking.ask?.id).toBe(LINKS[links].id);
}
function solve(p: Player) {
    const n = p.run.game.links;
    readPaper(p);
    expect(p.run.panel.answer(LINKS[n].ask.answer)?.right).toBe(true);
    expect(p.until(() => p.run.game.links === n + 1, 30)).toBe(true);
    // The pictures are over, and you may walk again.
    expect(p.run.reel).toBeUndefined();
}
const racing = (links = 5) => play({ stage: 'race', links });
/** Nobody moves until this chance is gone. */
const miss = (p: Player) => {
    const { chance } = p.run.probe();
    expect(
        p.until(() => p.run.probe().chance !== chance, SECONDS[chance] + 10),
    ).toBe(true);
};
/** To the end from the moment the chain is broken. */
function finish(p: Player) {
    expect(p.until(() => p.run.game.stage === 'party', 15)).toBe(true);
    expect(p.until(() => p.run.done, 80)).toBe(true);
    for (const line of [said.soup, said.eaten, said.did, said.sand, said.again])
        expect(p.said(line.en)).toBe(true);
    expect(p.count('over')).toBe(1);
}

describe('because, and what was before', () => {
    it('takes every right order, and explains every wrong one', () => {
        for (const { ask } of LINKS) {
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
    it('goes back link by link', () => {
        const all = LINKS.reduce((game) => linked(game), fresh());
        expect(all).toMatchObject({ links: 5, stage: 'race' });
        expect(linked(all)).toBe(all);
        // The box had fallen over, and so the turtle was gone: the picture of that is another one.
        LINKS.slice(1).forEach((link, i) => {
            if (link.id === 'soup') return;
            expect(link.effect).toBe(LINKS[i].cause);
        });
    });
    it('has a next chance for every miss but the last', () => {
        expect(afterMiss('screw')).toBe('pot');
        expect(afterMiss('pebble')).toBe('an');
        expect(afterMiss('an')).toBeUndefined();
    });
});

describe('the chapter', () => {
    it('can be played from start to end, with a reload at every link', () => {
        const p = play();
        for (let n = 0; n < 5; n++) {
            solve(p);
            if (n < 4) p.reload();
        }
        expect(p.said(said.first.en)).toBe(true);
        p.reload();
        expect(p.run.asking.reason?.text).toBe(thoughts.race);
        run(p);
        p.press();
        expect(p.said(said.screw.en)).toBe(true);
        expect(p.run.game.won).toBe('screw');
        finish(p);
        expect(p.reload().done).toBe(true);
    });

    /** Past both doors, over the trolley, to the screw. */
    function run(p: Player) {
        for (const who of ['vy', 'khoa'] as const) {
            if (who === 'khoa') {
                p.until(() => p.run.you.x < 38.7, 30, {
                    x: -1,
                    z: 0,
                    run: true,
                });
                p.until(() => p.run.you.x < TROLLEY.x - 1, 30, {
                    x: -1,
                    z: 0,
                    run: true,
                    jump: true,
                });
                expect(p.run.you.x).toBeLessThan(TROLLEY.box[0]);
            }
            p.until(() => p.run.asking.on, 30, { x: -1, z: 0, run: true });
            const { pick } = blocks[who];
            expect(p.run.asking.pick?.id).toBe(pick.id);
            const { left } = p.run.probe();
            const wrong = pick.options.findIndex(({ right }) => !right);
            p.run.panel.say(wrong);
            expect(p.run.probe().left).toBeCloseTo(left - LOST, 1);
            expect(p.run.probe().passed).not.toContain(who);
            p.run.panel.say(1 - wrong);
            expect(p.run.probe().passed).toContain(who);
        }
        p.straight({ x: SCREW.x, z: 0 });
    }

    it('shows what a sentence the wrong way round would mean', () => {
        const p = play();
        readPaper(p);
        const back = LINKS[0].ask.slips[0].pieces![0];
        expect(p.run.panel.answer(back)?.right).toBe(false);
        expect(p.run.reel).toMatchObject({ moment: 'stop', kind: 'mad' });
        expect(p.until(() => p.run.reel?.moment === 'pull', 5)).toBe(true);
        expect(p.until(() => !p.run.reel, 5)).toBe(true);
        expect(p.run.asking.ask?.id).toBe('handle');
        const now = LINKS[0].ask.slips[1].pieces![0];
        p.run.panel.answer(now);
        expect(p.run.reel).toMatchObject({ kind: 'frozen' });
        expect(p.run.game).toMatchObject({ links: 0, missed: { handle: 2 } });
    });

    it('does not let you through the doors or the trolley on foot', () => {
        const p = racing();
        p.until(() => p.run.asking.on, 30, { x: -1, z: 0 });
        expect(p.run.asking.pick?.id).toBe('dinner');
        p.run.panel.say(1);
        p.until(() => false, 4, { x: -1, z: 0 });
        expect(p.run.you.x).toBeGreaterThan(TROLLEY.box[1]);
    });

    it('can still be won with the pot, the box, Pebble, or An', () => {
        for (const n of [1, 2, 3, 4]) {
            const p = racing();
            for (let i = 0; i < n; i++) miss(p);
            const { chance } = p.run.probe();
            expect(p.run.goal).toBe(chances[chance].goal);
            const near = () => p.run.mark!;
            p.until(() => !!p.run.race, 5);
            for (let i = 0; i < 2 && !p.run.ends; i++) {
                p.go({ x: near().x, z: Math.max(-0.7, near().z) });
                p.press();
            }
            expect(p.run.game.won).toBe(chance);
            finish(p);
            localStorage.clear();
        }
    });

    it('starts the race again when every chance is gone', () => {
        const p = racing();
        for (let i = 0; i < 4; i++) miss(p);
        expect(p.run.probe().chance).toBe('an');
        miss(p);
        expect(p.run.probe()).toMatchObject({ chance: 'screw', passed: [] });
        expect(p.run.you.x).toBeGreaterThan(40);
    });

    it('has no clock when time limits are off', () => {
        const p = racing();
        p.run.timed(false);
        p.wait(50);
        expect(p.run.probe().chance).toBe('screw');
    });
});
