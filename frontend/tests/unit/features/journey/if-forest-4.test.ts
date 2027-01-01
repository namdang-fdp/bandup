// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AT, createRun } from '@/features/journey/worlds/if-forest/play-4/run';
import {
    SILENCE,
    store,
    TALKS,
} from '@/features/journey/worlds/if-forest/play-4/game';
import {
    hints,
    said,
    talk,
    turns,
    ways,
    WAYS,
    type WayId,
} from '@/features/journey/worlds/if-forest/play-4/talk';
import { EXITS } from '@/features/journey/worlds/if-forest/place/spots';
import type { Spot } from '@/features/journey/street/logic/spot';
import { player } from './if-forest-player';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const begin = () => player((emit) => createRun(store.load(), emit));
type Me = ReturnType<typeof begin>;

const MIDDLE: Spot = { x: 64, z: -65 };
const hear = (me: Me, id: WayId) => {
    const { x, z } = AT[ways[id].who];
    me.until(() => !me.run.hand.waits && !me.run.broken);
    me.go(MIDDLE, { near: 0.6 });
    me.go({ x: x + 0.9, z: z + 0.9 }, { near: 0.4 });
    me.use('witness');
    me.until(() => !me.run.hand.waits);
    expect(me.run.hidesMeaning(ways[id].line)).toBe(true);
};
const look = (me: Me, id: WayId) => {
    const { x, z } = EXITS[id];
    me.go(MIDDLE, { near: 0.6 });
    me.go(id === 'mud' ? { x: x + 2.2, z } : { x, z: z + 1.2 }, { near: 0.4 });
    me.use('exit');
};
const exclude = (me: Me, tries = false) => {
    for (const id of WAYS) {
        hear(me, id);
        look(me, id);
        expect(me.run.looking).toBe(id);
        if (tries) {
            me.run.judge(0);
            expect(me.note?.right).toBe(false);
            expect(me.run.broken?.id).toBe(id);
            me.until(() => !me.run.broken);
            look(me, id);
        }
        me.run.judge(1);
        expect(me.note?.right).toBe(true);
        expect(me.run.hidesMeaning(ways[id].line)).toBe(false);
    }
    me.until(() => !me.run.hand.waits);
};
const burrow = (me: Me) => {
    me.go(MIDDLE, { near: 0.6 });
    me.go({ x: EXITS.burrow.x - 0.2, z: EXITS.burrow.z + 3 }, { near: 0.4 });
    me.use('exit');
};
const enter = (me: Me) => {
    burrow(me);
    me.until(() => me.run.game.runs);
};
/** Runs, and jumps all the time: that gets you over everything. */
const go = (me: Me, ...way: Spot[]) => {
    for (const to of way)
        me.until(
            () =>
                Math.hypot(me.run.you.x - to.x, me.run.you.z - to.z) < 0.6 ||
                me.run.game.rift,
            () => ({ ...me.towards(to, true), jump: true }),
            30,
        );
};
const FORKS: readonly { right: readonly Spot[]; wrong: readonly Spot[] }[] = [
    {
        right: [
            { x: 53.5, z: -93.6 },
            { x: 53.5, z: -98 },
        ],
        wrong: [
            { x: 66.5, z: -93.6 },
            { x: 66.5, z: -98 },
        ],
    },
    {
        right: [
            { x: 50.5, z: -107.5 },
            { x: 50.5, z: -113.4 },
        ],
        wrong: [
            { x: 57.5, z: -107.5 },
            { x: 57.5, z: -113.2 },
        ],
    },
    {
        right: [
            { x: 57.5, z: -117.5 },
            { x: 57.5, z: -122 },
        ],
        wrong: [{ x: 50.5, z: -117.5 }],
    },
];
const chase = (me: Me) => {
    go(me, { x: 60, z: -93.4 });
    FORKS.slice(me.run.game.fork).forEach(({ right }) => {
        const { fork } = me.run.game;
        go(me, ...right);
        expect(me.run.game.fork).toBe(fork + 1);
        if (fork === 0) go(me, { x: 53.5, z: -107 });
        if (fork === 1) go(me, { x: 50.5, z: -117.4 });
    });
    go(me, { x: 57.5, z: -127 }, { x: 59, z: -129.4 });
    expect(me.run.game.rift).toBe(true);
};
const speak = (me: Me, tries = false) => {
    const { talked } = me.run.game;
    me.until(() => me.run.asks);
    const { right, options } = talk[talked];
    if (tries) {
        me.run.speak(1 - right);
        expect(me.note?.right).toBe(false);
        expect(me.run.game.talked).toBe(talked);
        expect(me.said(said.nonsense.en)).toBe(true);
    }
    me.run.speak(right);
    expect(me.note?.right).toBe(true);
    expect(me.said(options[right].en)).toBe(true);
    expect(me.run.game.talked).toBe(talked + 1);
};
const over = (me: Me) => {
    while (me.run.game.talked < TALKS) speak(me);
    me.until(() => me.run.done, undefined, 60);
};

it('can be played to the end', () => {
    const me = begin();
    exclude(me);
    enter(me);
    expect(me.said(said.way.en)).toBe(true);
    chase(me);
    for (const { line } of turns) expect(me.said(line.en)).toBe(true);
    over(me);
    expect(me.run.game.missed).toEqual({});
    expect(me.said(said.tree.en)).toBe(true);
    expect(me.events.at(-1)).toEqual({ type: 'over' });
});

it('goes on after a reload, wherever that is', () => {
    const me = begin();
    const steps = [
        () => hear(me, 'bell'),
        () => {
            look(me, 'bell');
            me.run.judge(1);
            for (const id of ['mud', 'wall'] as const) {
                hear(me, id);
                look(me, id);
                me.run.judge(1);
            }
        },
        () => enter(me),
        () => {
            go(me, { x: 60, z: -93.4 }, ...FORKS[0].right);
        },
        () => go(me, { x: 53.5, z: -107 }, ...FORKS[1].right),
        () => go(me, { x: 50.5, z: -117.4 }, ...FORKS[2].right),
        () => go(me, { x: 57.5, z: -127 }, { x: 59, z: -129.4 }),
        () => speak(me),
        () => speak(me),
        () => speak(me),
        () => speak(me),
        () => me.until(() => me.run.done, undefined, 60),
    ];
    for (const step of steps) {
        step();
        const before = { ...me.run.game, time: 0 };
        me.reload();
        expect({ ...me.run.game, time: 0 }).toEqual(before);
        me.wait(0.2);
    }
    expect(me.run.done).toBe(true);
});

describe('the four ways', () => {
    it('show what would have happened when you take a wrong one', () => {
        const me = begin();
        exclude(me, true);
        expect(me.run.game.missed).toEqual({
            'way mud': 1,
            'way bell': 1,
            'way wall': 1,
        });
    });
    it('want the sentence before the place, and all three before the burrow', () => {
        const me = begin();
        me.until(() => !me.run.hand.waits);
        look(me, 'mud');
        expect(me.run.looking).toBeUndefined();
        expect(me.note?.text).toEqual(hints.first);
        burrow(me);
        expect(me.note?.text).toEqual(hints.dark);
        expect(me.run.game.runs).toBe(false);
    });
    it('can be left for later', () => {
        const me = begin();
        hear(me, 'mud');
        look(me, 'mud');
        me.run.leave();
        expect(me.run.looking).toBeUndefined();
        expect(me.run.game.out).toEqual([]);
    });
});

describe('the chase', () => {
    it('says why at every wrong turn, and lets you come back', () => {
        const me = begin();
        exclude(me);
        enter(me);
        go(me, { x: 60, z: -93.4 });
        FORKS.forEach(({ right, wrong }, fork) => {
            expect(me.run.hidesMeaning(turns[fork].line)).toBe(true);
            go(me, ...wrong);
            if (fork === 2)
                me.until(
                    () => me.run.game.missed['fork 3'],
                    () => ({ z: -1 }),
                    10,
                );
            expect(me.note?.text).toEqual(turns[fork].wrong);
            expect(me.run.game.fork).toBe(fork);
            go(me, wrong[0], ...right);
            expect(me.note?.text).toEqual(turns[fork].right);
            expect(me.run.hidesMeaning(turns[fork].line)).toBe(false);
            if (fork === 0) go(me, { x: 53.5, z: -107 });
            if (fork === 1) go(me, { x: 50.5, z: -117.4 });
        });
    });
    it('calls again when you wait at a fork', () => {
        const me = begin();
        exclude(me);
        enter(me);
        go(me, { x: 60, z: -93.4 });
        me.wait(22);
        const calls = me.events.filter(
            (event) => event.type === 'say' && event.lines[0] === turns[0].line,
        );
        expect(calls.length).toBeGreaterThan(1);
    });
    it('has trunks that only a jump gets you over', () => {
        const me = begin();
        exclude(me);
        enter(me);
        me.wait(4, { z: -1, run: true });
        expect(me.run.you.z).toBeGreaterThan(-87.3);
    });
});

describe('the bridge of words', () => {
    const before = () => {
        const me = begin();
        exclude(me);
        enter(me);
        chase(me);
        return me;
    };
    it('explains every sentence that makes no sense', () => {
        const me = before();
        for (let i = 0; i < TALKS; i++) speak(me, true);
        expect(Object.keys(me.run.game.missed)).toHaveLength(TALKS);
    });
    it('takes planks away from who is silent, but not what was said', () => {
        const me = before();
        speak(me);
        me.until(() => me.run.asks);
        me.wait(SILENCE + 3);
        expect(me.run.faded).toBe(1);
        me.wait(SILENCE);
        expect(me.run.stands).toBe(0);
        expect(me.note?.text).toEqual(hints.back);
        expect(me.run.game.talked).toBe(1);
        over(me);
    });
    it('stays when there is no limit', () => {
        const me = before();
        me.run.timed(false);
        speak(me);
        me.until(() => me.run.asks);
        me.wait(SILENCE * 4);
        expect(me.run.stands).toBe(2);
    });
});
