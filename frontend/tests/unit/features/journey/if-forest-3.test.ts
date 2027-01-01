// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    CLUE_SPOTS,
    createRun,
} from '@/features/journey/worlds/if-forest/play-3/run';
import {
    MINUTE,
    POURS,
    store,
} from '@/features/journey/worlds/if-forest/play-3/game';
import { PLACES } from '@/features/journey/worlds/if-forest/play-3/night';
import {
    clues,
    CLUES,
    hints,
    LINKS,
    links,
    said,
    sorry,
    SORRY,
    type ClueId,
    type LinkId,
} from '@/features/journey/worlds/if-forest/play-3/talk';
import { ASHES } from '@/features/journey/worlds/if-forest/place/spots';
import { checkAsks, player } from './if-forest-player';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const begin = () => player((emit) => createRun(store.load(), emit));
type Me = ReturnType<typeof begin>;

const look = (me: Me, id: ClueId, tries = false) => {
    const { x, z } = CLUE_SPOTS[id];
    // The middle of the camp is free: every way goes over it.
    me.go({ x: 63.6, z: -36 }, { near: 0.5 });
    me.go({ x: x + (id === 'camera' ? 0.6 : 0), z: z + 0.5 }, { near: 0.3 });
    me.use('clue');
    expect(me.run.looking).toBe(id);
    expect(me.run.hidesMeaning(clues[id].line)).toBe(true);
    if (tries)
        for (let at = 0; at < 4; at++) {
            if (at === clues[id].at) continue;
            me.run.place(at);
            expect(me.note?.right).toBe(false);
            expect(me.run.looking).toBe(id);
        }
    me.run.place(clues[id].at);
    expect(me.note?.right).toBe(true);
    expect(me.run.hidesMeaning(clues[id].line)).toBe(false);
};
const find = (me: Me, order: readonly ClueId[] = CLUES, tries = false) => {
    for (const id of order) look(me, id, tries);
    me.until(() => !me.run.hand.waits);
};
const toSorry = (me: Me, id: (typeof SORRY)[number]) => {
    const { x, z } = me.run[id];
    me.go({ x: 63.6, z: -36.4 }, { near: 0.5 });
    me.go({ x: x - 0.95, z: z + 0.6 }, { near: 0.4 });
    me.use('sorry');
};
const honey = (me: Me) => {
    toSorry(me, 'pip');
    me.until(() => me.run.game.honey);
    expect(me.said(said.nuts.en)).toBe(true);
};
const regret = (me: Me, tries = false) => {
    for (const id of SORRY) {
        toSorry(me, id);
        me.answer(sorry[id], tries);
    }
    me.until(() => !me.run.hand.waits);
    expect(me.run.game.nuts).toBe(3);
};
const ashes = (me: Me) => {
    me.until(() => !me.run.other && !me.run.hand.waits);
    me.go({ x: 63.6, z: -36.4 }, { near: 0.5 });
    me.go({ x: ASHES.x, z: ASHES.z + 1.5 }, { near: 0.3 });
    me.use('ashes');
};
const change = (me: Me, id: LinkId, tries = false) => {
    ashes(me);
    me.run.choose(id);
    me.answer(links[id].ask, tries);
};
/** Water, and out of the wind when it comes. */
const douse = (me: Me) =>
    me.until(
        () => me.run.last !== undefined || me.run.game.end,
        () => {
            const { night } = me.run;
            if (!night || me.run.hand.waits) return {};
            if (night.full && night.wind !== 'calm')
                return me.towards({ x: 56, z: -37.6 }, true);
            // No water while you hear it coming
            if (night.next === 'water' && night.wind !== 'calm') return {};
            if (me.run.walk.near?.kind === 'night') return { use: true };
            return me.towards(PLACES[night.next], true);
        },
        MINUTE,
    );
const watch = (me: Me) => me.until(() => me.run.done, undefined, 60);

it('has sentences that can be right and wrong', () => {
    checkAsks([
        ...Object.values(sorry),
        ...Object.values(links).map(({ ask }) => ask),
    ]);
    for (const { aloud, answer } of Object.values(sorry))
        expect(aloud![0]).toBe(`${answer.join(' ')}.`);
});

it('can be played to the end', () => {
    const me = begin();
    find(me);
    honey(me);
    regret(me);
    change(me, 'fire');
    douse(me);
    watch(me);
    expect(me.run.game.missed).toEqual({});
    expect(me.said(said.gone.en)).toBe(true);
    expect(me.events.at(-1)).toEqual({ type: 'over' });
});

it('goes on after a reload, wherever that is', () => {
    const me = begin();
    const steps = [
        () => look(me, 'flag'),
        () => find(me, ['hole', 'camera', 'sign']),
        () => honey(me),
        () => regret(me),
        () => change(me, 'wind'),
        () => change(me, 'fire'),
        () => {
            ashes(me);
            me.until(
                () => me.run.game.doused === 1,
                () => {
                    const { night } = me.run;
                    if (me.run.walk.near?.kind === 'night')
                        return { use: true };
                    return me.towards(PLACES[night!.next], true);
                },
            );
        },
        () => {
            ashes(me);
            douse(me);
        },
        () => watch(me),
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

it('explains every wrong time, and every wrong sentence', () => {
    const me = begin();
    find(me, ['hole', 'flag', 'camera', 'sign'], true);
    expect(me.run.game.missed['clue hole']).toBe(3);
    honey(me);
    regret(me, true);
    change(me, 'fire', true);
    // Bad grammar costs nothing.
    expect(me.run.game.nuts).toBe(2);
});

describe('the wrong link', () => {
    it('costs a nut, shows what comes of it, and is out of the game', () => {
        const me = begin();
        find(me);
        honey(me);
        regret(me);
        for (const [i, id] of LINKS.filter(
            (each) => each !== 'fire',
        ).entries()) {
            change(me, id, true);
            expect(me.run.other).toBe(id);
            expect(me.run.game.nuts).toBe(2 - i);
            expect(me.said(links[id].result!.en)).toBe(true);
            me.until(() => !me.run.hand.waits);
            expect(me.note?.text).toEqual(links[id].why);
            me.until(() => !me.run.other);
        }
        // No nut left: say once more what somebody is sorry about.
        expect(me.note?.text).toEqual(hints.empty);
        expect(me.run.goal?.en).toContain('nut');
        toSorry(me, 'lam');
        me.answer(sorry.lam);
        expect(me.run.game.nuts).toBe(1);
        change(me, 'fire');
        douse(me);
        watch(me);
    });
    it('can be looked at without choosing', () => {
        const me = begin();
        find(me);
        honey(me);
        regret(me);
        ashes(me);
        me.run.choose();
        expect(me.run.choosing).toBe(false);
        expect(me.run.game.nuts).toBe(3);
    });
});

describe('last night', () => {
    const night = () => {
        const me = begin();
        find(me);
        honey(me);
        regret(me);
        change(me, 'fire');
        me.until(() => me.run.night && !me.run.hand.waits);
        return me;
    };
    it('takes the water when you stand in the wind, and says why', () => {
        const me = night();
        for (const place of ['hook', 'water'] as const) {
            me.go(PLACES[place], { near: 0.5, runs: true });
            me.use('night');
        }
        expect(me.run.night?.full).toBe(true);
        me.until(() => me.run.night?.wind === 'warn');
        expect(me.said(said.tent.en)).toBe(true);
        expect(me.run.hidesMeaning(said.tent)).toBe(true);
        me.until(() => me.note?.right === false);
        expect(me.note?.text).toEqual(hints.spilled);
        expect(me.run.night?.full).toBe(false);
        expect(me.run.hidesMeaning(said.tent)).toBe(false);
    });
    it('ends after a minute without costing a nut, and the fire stays small', () => {
        const me = night();
        const { nuts } = me.run.game;
        me.until(
            () => me.run.game.doused === 1,
            () => {
                const { near } = me.run.walk;
                return near?.kind === 'night'
                    ? { use: true }
                    : me.towards(PLACES[me.run.night!.next], true);
            },
        );
        me.wait(MINUTE);
        expect(me.run.night).toBeUndefined();
        expect(me.run.game).toMatchObject({ nuts, doused: 1, open: true });
        ashes(me);
        expect(me.asking).toBeUndefined();
        douse(me);
        expect(me.run.game.doused).toBe(POURS);
        watch(me);
    });
    it('waits for who does not want a limit', () => {
        const me = night();
        me.run.timed(false);
        me.wait(MINUTE * 1.5);
        expect(me.run.night).toBeDefined();
    });
});
