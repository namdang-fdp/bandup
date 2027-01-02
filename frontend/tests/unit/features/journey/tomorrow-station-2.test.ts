// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { away } from '@/features/journey/street/logic/spot';
import {
    BLOCKS,
    CORNERS,
    IN,
    SCREENS,
} from '@/features/journey/worlds/tomorrow-station/place/station';
import {
    createPaths,
    isClear,
} from '@/features/journey/worlds/tomorrow-station/kit/paths';
import {
    haunts,
    lampAt,
    NGAN,
    wireAt,
} from '@/features/journey/worlds/tomorrow-station/play-2/data/map';
import {
    BULBS,
    HAUNTS,
    mutters,
    said,
    wires,
    type BulbId,
} from '@/features/journey/worlds/tomorrow-station/play-2/data/talk';
import {
    createRun,
    FLIGHT,
    MOST,
    RADIO,
    SILLY,
    TAKE,
} from '@/features/journey/worlds/tomorrow-station/play-2/engine/run';
import { TIMES } from '@/features/journey/worlds/tomorrow-station/play-2/engine/shadow';
import {
    fresh,
    store,
    type Game,
} from '@/features/journey/worlds/tomorrow-station/play-2/logic/game';
import { createPlayer } from './tomorrow-station-tools';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

/** The same dice every time. */
function dice(seed = 1) {
    let n = seed;
    return () => (n = (n * 16807) % 2147483647) / 2147483647;
}
const begin = (from: Partial<Game> = {}, seed = 1) =>
    createPlayer((emit) =>
        createRun({ ...fresh(), ...from }, emit, dice(seed)),
    );
const ALL = [...BULBS];
/** In the lobby, behind the counter: far from the store. */
const HIDDEN = { x: 2, z: 9.5 };
const at = (id: BulbId) => ({
    x: lampAt[id].x,
    z: lampAt[id].z + (lampAt[id].z < 0 ? 0.6 : -0.6),
});
type Player = ReturnType<typeof begin>;
function look({ run, press }: Player, id: BulbId) {
    press({ x: wireAt(id).x, z: wireAt(id).z + 1 }, 'wire', id);
    expect(run.asking).toBe(id);
}

describe('the station', () => {
    const wayTo = createPaths(CORNERS, BLOCKS);
    it('has a way for the shadow between all of its places', () => {
        for (const a of HAUNTS)
            for (const b of HAUNTS) {
                const way = wayTo(haunts[a], haunts[b]);
                expect(way, `${a} to ${b}`).toBeDefined();
                let from: { x: number; z: number } = haunts[a];
                for (const spot of way!) {
                    expect(isClear(from, spot, BLOCKS)).toBe(true);
                    from = spot;
                }
            }
    });
    it('lets the shadow reach every corner, and never stand in a wall', () => {
        for (const corner of CORNERS)
            expect(
                wayTo(haunts.store, corner),
                JSON.stringify(corner),
            ).toBeDefined();
    });
    it('has something to hide behind near every bulb', () => {
        for (const id of BULBS)
            for (const haunt of HAUNTS) {
                const spots = Array.from({ length: 24 }, (_, i) => ({
                    x: lampAt[id].x + Math.sin(i) * 2.6,
                    z: lampAt[id].z + Math.cos(i) * 2.6,
                }));
                expect(
                    spots.some(
                        (spot) =>
                            !isClear(haunts[haunt], spot, SCREENS) ||
                            away(haunts[haunt], spot) > 9,
                    ),
                    `${id} from ${haunt}`,
                ).toBe(true);
            }
    });
});

describe('the bulbs', () => {
    it('begin after the talk with Ms. Ngan', () => {
        const player = begin();
        const { run, press, until } = player;
        expect(run.goal?.en).toContain('Ms. Ngan');
        press({ x: NGAN.x, z: NGAN.z + 1.9 }, 'ngan');
        until(() => run.game.stage === 'bulbs', 40);
        expect(player.said()).toEqual(said.meet.map(({ en }) => en));
        // She has locked the door, and you are outside
        expect(run.walk.you.z).toBeGreaterThan(-5);
        expect(player.count('blink')).toBe(1);
        expect(run.mark).toMatchObject(lampAt.because);
    });
    it.each(BULBS)('%s is taken by holding E', (id) => {
        const { run, step, wait } = begin({ stage: 'bulbs' }, 3);
        run.walk.put(at(id));
        step();
        expect(run.walk.near).toMatchObject({ kind: 'bulb', id });
        wait(TAKE - 0.3, { hold: true });
        expect(run.game.taken).toEqual([]);
        wait(0.5, { hold: true });
        expect(run.game.taken).toEqual([id]);
        expect(run.reason?.right).toBe(true);
    });
    it('turn back when you let go', () => {
        const { run, step, wait } = begin({ stage: 'bulbs' });
        run.walk.put(at('because'));
        step();
        wait(1, { hold: true });
        expect(run.part).toBeGreaterThan(0.4);
        wait(1);
        expect(run.part).toBe(0);
    });
    it('all six open the studio again', () => {
        const { run, step, wait } = begin(
            { stage: 'bulbs', taken: ALL.slice(1) },
            3,
        );
        run.walk.put(at('so'));
        step();
        wait(TAKE + 0.2, { hold: true });
        expect(run.game.stage).toBe('wires');
        expect(run.goal?.en).toContain('studio');
        expect(run.mark).toMatchObject({ x: IN.studioDoor.x });
    });
});

describe('the shadow', () => {
    it('stops chewing before it looks, and only then sees you', () => {
        const { run, until, step } = begin({ stage: 'bulbs' });
        // In the same aisle, where it looks
        run.walk.put({ x: 26.6, z: 5.6 });
        step();
        expect(run.shadow.doing).toBe('eat');
        until(() => run.shadow.doing === 'warn', 10);
        expect(run.suspicion).toBe(0);
        until(() => run.shadow.doing === 'look', 2);
        expect(TIMES.warn).toBe(1);
        const seen = () => run.suspicion > 0;
        for (let i = 0; i < 40 && !seen(); i++) {
            run.walk.put({ x: 26.6, z: 5.6 });
            until(() => seen() || run.shadow.doing === 'warn', 30);
            if (!seen()) until(() => seen() || run.shadow.doing !== 'warn', 3);
            if (run.shadow.haunt !== 'store') break;
        }
        expect(seen()).toBe(true);
        expect(run.reason?.right).toBe(false);
    });
    it('sees nobody behind a shelf', () => {
        const { run, wait } = begin({ stage: 'bulbs' });
        run.walk.put({ x: 26.4, z: 8.4 });
        for (let i = 0; i < 60 && run.shadow.haunt === 'store'; i++) {
            if (run.shadow.doing === 'go') break;
            wait(0.5);
        }
        expect(run.suspicion).toBe(0);
    });
    it('feels you when you are too near', () => {
        const { run, step } = begin({ stage: 'bulbs' });
        run.walk.put({ x: haunts.store.x, z: haunts.store.z - 0.7 });
        step();
        expect(run.suspicion).toBe(1);
        expect(run.reason?.text.en).toContain('Too near');
    });
    it('folds you into a plane the third time, and you keep the bulbs', () => {
        const { run, until, step, wait } = begin({
            stage: 'bulbs',
            taken: ['so', 'because'],
        });
        for (let i = 1; i <= MOST; i++) {
            until(() => {
                const { who } = run.shadow;
                run.walk.put({ x: who.x, z: who.z - 0.5 });
                step();
                return run.fly || run.suspicion === i;
            }, 20);
        }
        expect(run.fly).toBeDefined();
        expect(run.game.flown).toBe(1);
        wait(FLIGHT + 0.2);
        expect(run.fly).toBeUndefined();
        expect(away(run.walk.you, IN.landing)).toBeLessThan(0.5);
        expect(run.game.taken).toEqual(['so', 'because']);
        expect(run.suspicion).toBe(0);
        // Not seen at once again
        wait(3);
        expect(run.suspicion).toBe(0);
    });
    it('starts the bulb again when it has seen you at it', () => {
        const { run, step, wait } = begin({ stage: 'bulbs' });
        run.walk.put(at('because'));
        step();
        wait(1, { hold: true });
        Object.assign(run.shadow.who, {
            x: run.walk.you.x + 0.6,
            z: run.walk.you.z,
        });
        step({ hold: true });
        expect(run.suspicion).toBe(1);
        expect(run.part).toBeLessThan(0.05);
    });
    it('says where it goes, in English only, and then goes there', () => {
        const player = begin({ stage: 'bulbs' });
        const { run, until } = player;
        const been = new Set<string>();
        for (let i = 0; i < 12; i++) {
            until(() => run.shadow.doing === 'tell', 60);
            const { haunt } = run.shadow;
            expect(player.said().at(-1)).toBe(mutters[haunt].en);
            expect(run.hidesMeaning(mutters[haunt])).toBe(true);
            run.walk.put(haunt === 'lobby' ? { x: 46, z: -11.6 } : HIDDEN);
            until(() => run.shadow.doing === 'eat', 60);
            expect(away(run.shadow.who, haunts[haunt])).toBeLessThan(0.3);
            been.add(haunt);
        }
        expect([...been].sort()).toEqual([...HAUNTS].sort());
        // The Vietnamese comes when it is there
        expect(player.count('meant')).toBeGreaterThanOrEqual(12);
    });
    it('runs to the radio, listens, and sees nothing meanwhile', () => {
        const player = begin({ stage: 'bulbs' });
        const { run, until, step } = player;
        run.walk.put({ x: 17.1, z: -2.5 });
        step();
        run.decoy();
        expect(player.said()).toContain(said.story.en);
        run.walk.put({ x: 20.4, z: -3.2 });
        until(() => run.shadow.doing === 'listen', 15);
        expect(away(run.shadow.who, { x: 17.1, z: -2.5 })).toBeLessThan(0.4);
        expect(run.suspicion).toBe(0);
        // Not twice at once
        run.decoy();
        expect(run.wait).toBeLessThan(RADIO - 0.5);
        run.walk.put(HIDDEN);
        until(() => run.shadow.doing !== 'listen', TIMES.listen + 1);
        until(() => run.shadow.doing === 'eat', 20);
        until(() => run.wait === 0, RADIO);
    });
    it('comes to the radio from everywhere', () => {
        for (const spot of [
            ...BULBS.map(at),
            { x: 48.5, z: 10 },
            { x: 0.8, z: -4 },
            { x: 34, z: -12 },
        ]) {
            const { run, until, step } = begin({ stage: 'bulbs' });
            run.walk.put(spot);
            step();
            run.decoy();
            until(() => run.shadow.doing === 'listen', 25);
            expect(
                away(run.shadow.who, spot),
                JSON.stringify(spot),
            ).toBeLessThan(5);
        }
    });
});

describe('the lines', () => {
    it.each(
        BULBS.flatMap((wire) => BULBS.map((bulb) => [wire, bulb] as const)),
    )('the line of %s with %s', (wire, bulb) => {
        const player = begin({ stage: 'wires', taken: ALL });
        const { run, wait } = player;
        look(player, wire);
        run.join(bulb);
        if (wire === bulb) {
            expect(run.game.joined).toEqual([wire]);
            expect(run.asking).toBeUndefined();
            expect(run.reason).toMatchObject({
                right: true,
                line: wires[wire].line,
            });
            return;
        }
        expect(run.game.joined).toEqual([]);
        expect(run.silly?.id).toBe(wire);
        expect(run.goal).toBe(wires[wire].silly);
        expect(run.reason?.right).toBe(false);
        wait(SILLY + 0.2);
        expect(run.silly).toBeUndefined();
        expect(run.suspicion).toBe(1);
        // The same line again, and this word is known to be wrong
        expect(run.asking).toBe(wire);
        expect(run.tried).toEqual([bulb]);
    });
    it('say the whole sentence when the gap is filled', () => {
        const word: Record<BulbId, string> = {
            so: 'so',
            because: 'because',
            although: 'Although',
            however: 'However,',
            order: 'in order to',
            despite: 'Despite',
        };
        for (const id of BULBS) {
            const { before, after, line } = wires[id];
            expect([before, word[id], after].filter(Boolean).join(' ')).toBe(
                line.en,
            );
        }
    });
    it('send you to the lobby after three wrong words', () => {
        const player = begin({ stage: 'wires', taken: ALL, joined: ['so'] });
        const { run, wait } = player;
        look(player, 'despite');
        for (const id of ['because', 'although', 'order'] as const) {
            run.join(id);
            wait(SILLY + 0.1);
        }
        expect(run.fly).toBeDefined();
        // Help after the second one
        expect(
            player.events.some(
                (event) => event.type === 'help' && event.page === 5,
            ),
        ).toBe(true);
        wait(FLIGHT + 0.2);
        expect(run.game.joined).toEqual(['so']);
        expect(run.bag).toHaveLength(5);
        look(player, 'despite');
        expect(run.tried).toHaveLength(3);
        run.join('despite');
        expect(run.game.joined).toEqual(['so', 'despite']);
    });
    it('can be left for another one', () => {
        const player = begin({ stage: 'wires', taken: ALL });
        look(player, 'however');
        player.run.leave();
        expect(player.run.asking).toBeUndefined();
        look(player, 'so');
    });
    it('give more light, one after the other', () => {
        const { run } = begin({ stage: 'wires', taken: ALL, joined: ['so'] });
        const more = begin({
            stage: 'wires',
            taken: ALL,
            joined: ALL.slice(1),
        }).run;
        expect(run.sky).toBe(run.sky);
        expect(more.sky.mood.ambientPower).toBeGreaterThan(
            run.sky.mood.ambientPower,
        );
    });
});

describe('the whole chapter', () => {
    it('can be finished in any order, and ends with the hook', () => {
        const player = begin({}, 5);
        const { run, press, until, step } = player;
        press({ x: NGAN.x, z: NGAN.z + 1.9 }, 'ngan');
        until(() => run.game.stage === 'bulbs', 40);
        for (const id of [
            'because',
            'so',
            'order',
            'despite',
            'although',
            'however',
        ] as const) {
            for (let i = 0; i < 60 && !run.game.taken.includes(id); i++) {
                if (run.fly) until(() => !run.fly, 5);
                run.walk.put(HIDDEN);
                until(() => run.shadow.doing === 'eat', 60);
                run.walk.put(at(id));
                step();
                for (let t = 0; t < 2.2; t += 1 / 30) step({ hold: true });
            }
            expect(run.game.taken).toContain(id);
        }
        for (const id of [
            'order',
            'so',
            'despite',
            'however',
            'because',
            'although',
        ] as const) {
            look(player, id);
            run.join(id);
        }
        // Now it is seen, for the first time
        expect(run.end).toBe(1);
        until(() => run.end === 2, 20);
        until(() => run.end === 3, 5);
        until(() => run.done, 60);
        expect(player.said().slice(-4)).toEqual([
            said.shown.en,
            said.news.en,
            ...said.hook.map(({ en }) => en),
        ]);
        expect(player.count('over')).toBe(1);
        expect(run.mark).toBeUndefined();
    });
    it.each([
        { stage: 'meet' },
        { stage: 'bulbs', taken: ['so'] },
        { stage: 'wires', taken: ALL, joined: ['so', 'order'] },
    ] satisfies Partial<Game>[])('goes on after a reload in $stage', (from) => {
        const { run, step, wait } = begin(from);
        step();
        run.save();
        const again = createPlayer((emit) => createRun(store.load(), emit));
        expect(again.run.game).toMatchObject(from);
        again.wait(1);
        wait(1);
        expect(again.run.goal).toEqual(run.goal);
        expect(again.run.suspicion).toBe(0);
    });
    it('still ends when it was closed after the last line', () => {
        const { run, until } = begin({
            stage: 'wires',
            taken: ALL,
            joined: ALL,
        });
        until(() => run.done, 60);
    });
});
