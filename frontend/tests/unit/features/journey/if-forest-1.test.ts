// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRun } from '@/features/journey/worlds/if-forest/play-1/run';
import {
    FLOOD,
    SAFE,
    store,
} from '@/features/journey/worlds/if-forest/play-1/game';
import {
    asks,
    ASKS,
    ORDER,
    RULES,
    said,
} from '@/features/journey/worlds/if-forest/play-1/talk';
import { spoken } from '@/features/journey/worlds/if-forest/kit/ask';
import { checkAsks, player } from './if-forest-player';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const begin = () => player((emit) => createRun(store.load(), emit));
type Me = ReturnType<typeof begin>;
const KEYS = [{ x: -1 }, { z: -1 }, { x: 1 }];

const meet = (me: Me) => {
    me.go({ x: 9.7, z: -0.9 });
    me.use('lam');
    me.until(() => me.run.game.met);
};
const read = (me: Me) => {
    me.go({ x: 13.2, z: -1.5 });
    me.use('board');
    expect(me.run.reading).toBe(true);
    me.run.close();
};
const whistle = (me: Me) => {
    me.go({ x: 18.5, z: 0 });
    expect(me.run.walk.torch).toBe(true);
    me.run.whistle();
};
const climb = (me: Me) => {
    me.go({ x: 22, z: 0 });
    if (me.run.walk.torch) me.run.walk.toggleTorch();
    me.until(
        () => me.run.game.cave > 1,
        () => ({ x: 1 }),
    );
};
const stand = (me: Me) => {
    me.until(
        () => me.run.wraps > 0,
        () => ({ x: 1 }),
    );
    me.until(() => me.run.game.cave > 2);
    me.until(
        () => me.run.game.out,
        () => ({ x: 1 }),
    );
};
const left = (me: Me) => {
    me.go({ x: 36, z: -3 });
    me.until(
        () => me.run.game.gate,
        () => ({ z: -1 }),
    );
};
const bees = (me: Me) => {
    me.go({ x: 36.3, z: -9.4 });
    me.until(
        () => me.run.game.bees,
        () => ({ x: 1 }),
    );
};
const branch = (me: Me, tries = false) => {
    me.go({ x: 54.6, z: -11.8 });
    me.use('stump');
    me.answer(asks.branch, tries);
};
const pip = (me: Me, tries = false) => {
    me.go({ x: 56.5, z: -12.6 });
    me.until(
        () => me.asking,
        () => ({ z: -1 }),
    );
    me.answer(asks.pip, tries);
};
const warn = (me: Me, tries = false) => {
    me.until(
        () => me.run.game.built === 3 || me.asking,
        () => me.towards({ x: 56.5, z: -19.6 }),
    );
    me.answer(asks.lam, tries);
};
const hop = (me: Me, stone: number) => {
    me.until(() => me.run.crossing);
    me.step();
    me.step();
    me.step(KEYS[stone]);
};
const stones = (me: Me) => {
    for (let row = me.run.game.row; row < 3; row++) {
        hop(me, SAFE[row]);
        me.until(() => me.run.game.row > row);
    }
    me.until(() => me.run.game.row === 4);
};
const camp = (me: Me) => {
    me.go({ x: 57.5, z: -35.6 });
    me.use('duy');
    me.until(() => me.run.game.duy);
    me.until(
        () => me.run.done,
        () => me.towards({ x: 64.5, z: -42.9 }),
    );
};
const WAY = [
    meet,
    read,
    whistle,
    climb,
    stand,
    left,
    bees,
    branch,
    pip,
    warn,
    stones,
    camp,
];

it('has sentences that can be right and wrong', () => {
    checkAsks(ASKS.map((id) => asks[id]));
    expect(spoken(asks.pip.answer)).toBe(
        "If you let me pass, I'll give you a biscuit.",
    );
    expect(spoken(asks.pip.also![0])).toBe(
        "I'll give you a biscuit if you let me pass.",
    );
    expect(asks.pip.aloud![0]).toBe(spoken(asks.pip.answer));
});

it('can be played to the end', () => {
    const me = begin();
    expect(me.run.isNew).toBe(true);
    for (const next of WAY) {
        expect(me.run.goal).toBeDefined();
        next(me);
    }
    expect(me.run.game.missed).toEqual({});
    expect(me.said(said.bridge.en)).toBe(true);
    expect(me.events.at(-1)).toEqual({ type: 'over' });
});

it('goes on after a reload, wherever that is', () => {
    const me = begin();
    for (const next of WAY) {
        next(me);
        const before = { ...me.run.game, time: 0 };
        me.reload();
        expect({ ...me.run.game, time: 0 }).toEqual(before);
        me.wait(0.2);
    }
    expect(me.run.done).toBe(true);
});

describe('the tunnel', () => {
    it('stays shut until you have read the rules', () => {
        const me = begin();
        expect(() => me.go({ x: 17, z: 0 })).toThrow('Stuck');
    });
    it('wants the right rule at every place', () => {
        const me = begin();
        meet(me);
        read(me);
        // No way through the dark
        me.wait(8, { x: 1 });
        expect(me.run.you.x).toBeLessThan(20);
        expect(me.note?.right).toBeUndefined();
        me.run.whistle();
        expect(me.note?.right).toBe(true);
        // With the torch on the mushrooms close.
        me.wait(3, { x: 1 });
        expect(me.note?.right).toBe(false);
        expect(me.run.game.cave).toBe(1);
        expect(me.run.you.x).toBeLessThan(24);
        climb(me);
        me.until(
            () => me.run.wraps > 0,
            () => ({ x: 1 }),
        );
        // Still walking when they catch you: that is not pulling.
        me.wait(0.3, { x: 1 });
        expect(me.run.wraps).toBe(1);
        me.wait(0.2);
        me.wait(2, { x: 1 });
        expect(me.run.wraps).toBeGreaterThan(1);
        expect(me.note?.right).toBe(false);
        me.wait(2.2);
        expect(me.run.game.cave).toBe(3);
    });
    it('has a voice that helps when you are stuck', () => {
        const me = begin();
        meet(me);
        read(me);
        me.go({ x: 18, z: 0 });
        const rule = { who: 'lam', ...RULES[ORDER[0]] } as const;
        expect(me.run.hidesMeaning(rule)).toBe(true);
        me.wait(32);
        expect(me.said(rule.en)).toBe(true);
        me.wait(32);
        expect(me.run.hidesMeaning(rule)).toBe(false);
    });
});

it('brings you back from the wrong gates, and from the bees', () => {
    const me = begin();
    for (const next of WAY.slice(0, 5)) next(me);
    me.go({ x: 39.5, z: -3 });
    me.until(
        () => me.said(said.wet.en),
        () => ({ z: -1 }),
    );
    expect(me.note?.right).toBe(false);
    me.go({ x: 43, z: -3 });
    me.until(
        () => me.run.game.missed.gates === 2,
        () => ({ z: -1 }),
    );
    expect(me.run.you.z).toBeGreaterThan(0);
    left(me);
    me.go({ x: 36.3, z: -9.4 });
    me.until(
        () => me.run.game.missed.bees,
        () => ({ x: 1, run: true }),
    );
    expect(me.run.you.x).toBeLessThan(37);
    bees(me);
});

it('takes wrong sentences apart, and right ones in both orders', () => {
    const me = begin();
    for (const next of WAY.slice(0, 7)) next(me);
    branch(me, true);
    pip(me, true);
    expect(me.said(said.friend.en)).toBe(true);
    warn(me, true);
});

it('picks the sentence that was spoken', () => {
    const me = begin();
    for (const next of WAY.slice(0, 8)) next(me);
    me.go({ x: 56.5, z: -12.6 });
    me.until(
        () => me.asking,
        () => ({ z: -1 }),
    );
    expect(me.run.hand.heard(1)?.right).toBe(false);
    expect(me.run.hand.heard(0)?.right).toBe(true);
    expect(me.run.game.built).toBe(2);
});

describe('the stones', () => {
    const before = () => {
        const me = begin();
        for (const next of WAY.slice(0, 10)) next(me);
        return me;
    };
    it('let you try again from the last one that held', () => {
        const me = before();
        for (let row = 0; row < 3; row++) {
            for (const stone of [0, 1, 2]) {
                if (stone === SAFE[row]) continue;
                hop(me, stone);
                me.wait(3);
                expect(me.run.game.row).toBe(row);
            }
            expect(me.note).toBeDefined();
            hop(me, SAFE[row]);
            me.until(() => me.run.game.row > row);
        }
        me.until(() => me.run.game.row === 4);
        expect(me.run.game.missed).toMatchObject({
            'row 0': 2,
            'row 1': 2,
            'row 2': 1,
        });
    });
    it('come back when the water was quicker', () => {
        const me = before();
        me.until(() => me.run.crossing);
        me.wait(FLOOD * 0.6);
        expect(me.run.water).toBeGreaterThan(0.4);
        me.wait(FLOOD * 0.6);
        expect(me.run.water).toBeLessThan(0.3);
        me.run.timed(false);
        me.wait(FLOOD);
        expect(me.run.water).toBe(0);
        stones(me);
    });
});

it('hides what the English says only while it is the question', () => {
    const me = begin();
    for (const next of WAY.slice(0, 5)) next(me);
    left(me);
    expect(me.run.hidesMeaning(said.bees)).toBe(true);
    bees(me);
    expect(me.run.hidesMeaning(said.bees)).toBe(false);
    expect(me.run.hidesMeaning(said.hello[0])).toBe(false);
});
