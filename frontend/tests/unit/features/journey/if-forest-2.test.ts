// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    createRun,
    YARD_SPOTS,
} from '@/features/journey/worlds/if-forest/play-2/run';
import { DREAM, store } from '@/features/journey/worlds/if-forest/play-2/game';
import {
    asks,
    GIFT_IDS,
    hints,
    ITEMS,
    said,
    WISHERS,
    wishes,
    type ItemId,
} from '@/features/journey/worlds/if-forest/play-2/talk';
import {
    BUCKET,
    FLOWERS,
    JAR,
    ROOF_LAMP,
} from '@/features/journey/worlds/if-forest/place/spots';
import type { Spot } from '@/features/journey/street/logic/spot';
import { checkAsks, player } from './if-forest-player';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const begin = () => player((emit) => createRun(store.load(), emit, () => 0.5));
type Me = ReturnType<typeof begin>;

const give = (me: Me, tries = false) => {
    for (const id of WISHERS) {
        const { x, z } = YARD_SPOTS[id];
        me.go({ x: x + (id === 'duy' ? -0.9 : 0.9), z: z + 0.7 });
        me.use('wisher');
        expect(me.run.giving).toBe(id);
        expect(me.run.hidesMeaning(wishes[id].wish)).toBe(true);
        if (tries)
            for (const gift of GIFT_IDS) {
                if (gift === wishes[id].gift) continue;
                me.run.give(gift);
                expect(me.run.giving).toBe(id);
                expect(me.note?.right).toBe(false);
                expect(me.said(wishes[id].wrong.en)).toBe(true);
            }
        me.run.give(wishes[id].gift);
        expect(me.note?.right).toBe(true);
        expect(me.run.hidesMeaning(wishes[id].wish)).toBe(false);
    }
    me.until(() => !me.run.hand.waits);
};
/** Waits until he has looked, and goes then. */
const calm = (me: Me) => {
    me.until(() => me.run.colonel.phase === 'looks');
    me.until(() => me.run.colonel.phase === 'march');
};
const WAY_TO: Record<ItemId, readonly Spot[]> = {
    rope: [{ x: 24, z: -27 }, FLOWERS.rope],
    lantern: [{ x: 21.4, z: -31 }, { x: 14, z: -36.5 }, FLOWERS.lantern],
    honey: [
        { x: 24, z: -27 },
        { x: 26.6, z: -31 },
        { x: 33.9, z: -35 },
        FLOWERS.honey,
    ],
};
const TO_THING: Record<ItemId, readonly Spot[]> = {
    rope: [{ x: 24, z: -36.8 }],
    lantern: [{ x: ROOF_LAMP.x, z: -41.8 }],
    honey: [
        { x: 41.2, z: -42 },
        { x: 41.2, z: -46 },
        { x: JAR.x + 0.8, z: JAR.z },
    ],
};
/** From the gate into the flowers, as quick as you can. */
const hide = (me: Me, id: ItemId) => {
    calm(me);
    for (const spot of WAY_TO[id]) me.go(spot, { near: 0.5, runs: true });
    me.use('flowers');
};
const fetch = (me: Me, id: ItemId, tries = false) => {
    hide(me, id);
    me.answer(asks[id], tries);
    for (const spot of TO_THING[id]) me.go(spot, { near: 0.4 });
    me.use('item');
    expect(me.run.game.items).toContain(id);
};
/** Back to the gate, over the water or around it. */
const home = (me: Me) => {
    me.until(() => !me.run.dream);
    me.run.walk.put({ x: 24, z: -25 });
};
const goose = (me: Me, tries = false) => {
    me.until(() => me.run.game.told);
    me.run.walk.put({ x: 24, z: -25 });
    hide(me, 'rope');
    me.answer(asks.key, tries);
    me.until(() => !me.run.hand.waits);
};
const line = (me: Me) =>
    me.until(
        () => me.run.game.key,
        () =>
            me.run.colonel.phase === 'waits' || me.run.colonel.goes
                ? { ...me.towards(me.run.colonel.slot), run: false }
                : {},
        90,
    );
const leave = (me: Me) => {
    me.run.walk.put({ x: 24, z: -46.4 });
    me.use('gate');
    me.until(() => me.run.done);
};

it('has sentences that can be right and wrong', () => {
    checkAsks(Object.values(asks));
});

it('can be played to the end, in any order', () => {
    for (const order of [
        ITEMS,
        ['honey', 'rope', 'lantern'],
        ['rope', 'honey', 'lantern'],
    ] as const) {
        localStorage.clear();
        const me = begin();
        give(me);
        order.forEach((id, i) => {
            fetch(me, id, i === 1);
            if (i < 2) home(me);
        });
        expect(me.said(said.key[0].en)).toBe(true);
        goose(me, true);
        line(me);
        leave(me);
        expect(me.said(said.end[3].en)).toBe(true);
        expect(me.events.at(-1)).toEqual({ type: 'over' });
    }
});

it('goes on after a reload, wherever that is', () => {
    const me = begin();
    const steps = [
        () => give(me),
        () => fetch(me, 'rope'),
        () => fetch(me, 'lantern'),
        // Out of the page before Mrs. Bay can speak
        () => fetch(me, 'honey'),
        () => goose(me),
        () => {
            hide(me, 'rope');
            me.until(() => me.run.dream);
            line(me);
        },
        () => leave(me),
    ];
    for (const step of steps) {
        step();
        const { items, gifts, key } = me.run.game;
        me.reload();
        expect(me.run.game).toMatchObject({ items, gifts, key });
        me.wait(0.2);
    }
    expect(me.run.done).toBe(true);
});

it('takes the wrong gifts back with a reason', () => {
    const me = begin();
    give(me, true);
    expect(me.run.game.missed).toEqual({
        'gift pip': 3,
        'gift bay': 3,
        'gift duy': 3,
    });
});

it('keeps the gate shut until everybody has something', () => {
    const me = begin();
    me.run.walk.put({ x: 24, z: -24 });
    me.wait(3, { z: -1 });
    expect(me.run.you.z).toBeGreaterThan(-26);
});

describe('Colonel', () => {
    const inside = () => {
        const me = begin();
        give(me);
        return me;
    };
    it('throws you out when he has seen you three times, and you keep what you have', () => {
        const me = inside();
        fetch(me, 'rope');
        home(me);
        me.run.walk.put({ x: 24, z: -28.2 });
        me.until(() => me.run.doubt === 1);
        me.until(() => me.run.game.missed.thrown);
        expect(me.said(said.out.en)).toBe(true);
        expect(me.run.you.z).toBeGreaterThan(-26);
        expect(me.run.doubt).toBe(0);
        expect(me.run.game.items).toEqual(['rope']);
    });
    it('does not see you in the flowers, nor in a dream', () => {
        const me = inside();
        me.run.walk.put(FLOWERS.lantern);
        calm(me);
        expect(me.run.doubt).toBe(0);
        me.use('flowers');
        me.answer(asks.lantern);
        me.go({ x: 13, z: -39.4 });
        calm(me);
        expect(me.run.doubt).toBe(0);
        expect(me.note?.text).toEqual(hints.strange);
    });
    it('goes to his bucket', () => {
        const me = inside();
        calm(me);
        me.run.walk.put({ x: BUCKET.x, z: BUCKET.z - 0.8 });
        me.use('bucket');
        me.wait(5);
        expect(me.run.colonel.phase).toBe('food');
        expect(me.run.doubt).toBe(0);
    });
    it('gets suspicious once when a sentence takes too long', () => {
        const me = inside();
        fetch(me, 'rope');
        home(me);
        hide(me, 'lantern');
        me.until(() => me.asking);
        me.wait(30);
        expect(me.run.doubt).toBe(1);
        me.wait(40);
        expect(me.run.doubt).toBe(1);
        expect(me.asking?.id).toBe('lantern');
    });
});

it('ends every dream after a while, and gives it back without the pieces', () => {
    const me = begin();
    give(me);
    hide(me, 'rope');
    me.answer(asks.rope);
    me.go({ x: 24, z: -35 });
    me.wait(DREAM + 1);
    expect(me.run.dream).toBeUndefined();
    // Not in the water
    expect(me.run.you.z).toBeGreaterThan(-34);
    me.run.walk.put(FLOWERS.rope);
    me.use('flowers');
    expect(me.asking).toBeUndefined();
    expect(me.run.dream?.id).toBe('rope');
});

it('gives nothing to somebody who is not what it takes', () => {
    const me = begin();
    give(me);
    calm(me);
    me.run.walk.put({ x: ROOF_LAMP.x, z: -41.8 });
    me.use('item');
    expect(me.run.game.items).toEqual([]);
    expect(me.note?.text).toEqual(hints.lantern);
    me.run.walk.put({ x: 41.2, z: -44 });
    me.step();
    expect(me.note?.text).toEqual(hints.stung);
    expect(me.run.you.z).toBeGreaterThan(-40);
});

it('begins the line again when you run, stay behind, or do not stop', () => {
    const me = begin();
    give(me);
    for (const id of ITEMS) {
        fetch(me, id);
        if (id !== 'honey') home(me);
    }
    goose(me);
    const join = () =>
        me.until(
            () => me.run.joined,
            () => ({ ...me.towards(me.run.colonel.slot), run: false }),
        );
    join();
    me.wait(0.2, { x: -1, run: true });
    expect(me.note?.text).toEqual(hints.ran);
    join();
    me.wait(4);
    expect(me.note?.text).toEqual(hints.far);
    join();
    me.until(
        () => !me.run.colonel.goes || !me.run.joined,
        () => ({ ...me.towards(me.run.colonel.slot), run: false }),
    );
    me.until(
        () => !me.run.joined,
        () => ({ x: 1 }),
        3,
    );
    expect(me.note?.text).toEqual(hints.moved);
    expect(me.run.inLine).toBe(0);
    line(me);
    expect(me.note?.text).toEqual(hints.trust);
});
