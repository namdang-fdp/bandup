// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRandom } from '@/features/town/engine/random';
import { within } from '@/features/journey/street/logic/spot';
import { GRASS, RED } from '@/features/journey/worlds/rule-island/place/spots';
import { said } from '@/features/journey/worlds/rule-island/play-1/data/talk';
import {
    createRun,
    RING,
} from '@/features/journey/worlds/rule-island/play-1/engine/run';
import {
    fresh,
    store,
    type Game,
} from '@/features/journey/worlds/rule-island/play-1/logic/game';
import {
    tick,
    watch,
} from '@/features/journey/worlds/rule-island/play-1/logic/watch';
import { player } from './rule-island-tools';

vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const begin = (game: Partial<Game> = {}) => {
    store.save({ ...fresh(), ...game });
    return player((emit) => createRun(store.load(), emit, createRandom(4)));
};
type Me = ReturnType<typeof begin>;
const game = (me: Me) => me.run.game;
const face = (me: Me, back: boolean) => {
    if (me.run.back !== back) me.run.turn();
};
/** Stands still a little before the bell rings, and as long as it does. */
const listens = (me: Me) => () =>
    me.run.ring > -0.4 && me.run.ring < RING.lasts + 0.1 && game(me).yard === 3
        ? undefined
        : {};
/** From the beginning of the square to the tower, by all the rules. */
function cross(me: Me, from = 0) {
    const ways = [
        () => {
            me.go({ x: 3.4, z: 0 });
            face(me, true);
            me.go({ x: 12.6, z: 0 });
            face(me, false);
        },
        () => {
            me.go({ x: 13.1, z: 3.3 });
            me.go({ x: 21.5, z: 3.3 });
        },
        () => {
            me.go({ x: 22.6, z: 1.8 });
            me.go({ x: 29.7, z: 1 });
        },
        () => me.go({ x: 37.7, z: 0 }, { keys: listens(me) }),
        () => {
            me.go({ x: 38.7, z: 0 });
            me.go(
                { x: 46.8, z: 0 },
                { keys: { run: true }, stop: () => game(me).yard === 5 },
            );
        },
    ];
    for (const way of ways.slice(from)) way();
    expect(game(me).yard).toBe(5);
}
const hop = (me: Me) =>
    me.until('hopped', () => me.run.hops === undefined, { jump: true });

const yards: Partial<Game> = { stage: 'yards', solved: ['backwards', 'run'] };

it('can be played from the pier to the next morning', () => {
    const me = begin();
    me.go({ x: 1.5, z: -1 });
    me.use('kien');
    me.answer('backwards');
    me.answer('run');
    me.until('the first rule', () => me.run.desk.heard?.id === 'red');
    me.wait(1.2);
    cross(me);
    expect(game(me)).toMatchObject({ stage: 'help', missed: {} });
    me.go({ x: 38, z: 0 });
    me.go({ x: 26.9, z: 2.1 });
    me.use('bao');
    me.answer('umbrella');
    me.go({ x: 21.4, z: 3.3 });
    me.go({ x: 13, z: 3.3 });
    me.go({ x: 12.8, z: 0 });
    me.go({ x: 3.4, z: 0 });
    me.go({ x: 0.8, z: 2 });
    me.use('hanh');
    me.answer('grass');
    me.until('once more', () => game(me).stage === 'final');
    cross(me);
    me.go({ x: 51.4, z: -2 });
    me.use('kien');
    me.until('the end', () => me.run.done);
    expect(me.events.at(-1)?.type).toBe('over');
    expect(me.run.sheep).toHaveLength(12);
    const heard = me.heard();
    for (const line of Object.values(said))
        if (line !== said.caught) expect(heard).toContain(line.en);
    expect(game(me).missed).toEqual({});
});

describe('the rules', () => {
    it('blow the whistle for who walks forwards on the red path, and cost only that yard', () => {
        const me = begin(yards);
        me.until('read', () => me.run.desk.heard?.id === 'red');
        me.go({ x: 12, z: 0 }, { stop: () => me.run.hops !== undefined });
        expect(within(RED, me.run.you)).toBe(true);
        expect(me.heard()).toContain(said.caught.en);
        hop(me);
        expect(me.run.you.x).toBeCloseTo(3.2);
        expect(me.run.desk.reason?.tone).toBe('wrong');
        expect(me.run.desk.knows('red')).toBe(false);
    });
    it('write a rule down after three whistles', () => {
        const me = begin(yards);
        me.until('read', () => me.run.desk.heard?.id === 'red');
        for (let i = 0; i < 3; i++) {
            me.go({ x: 12, z: 0 }, { stop: () => me.run.hops !== undefined });
            hop(me);
        }
        expect(me.run.desk.knows('red')).toBe(true);
    });
    it('forbid the grass', () => {
        const me = begin({ ...yards, yard: 1 });
        me.until('read', () => me.run.desk.heard?.id === 'grass');
        me.go({ x: 20.4, z: 0 }, { stop: () => me.run.hops !== undefined });
        expect(within(GRASS, me.run.you)).toBe(true);
        expect(game(me).yard).toBe(1);
    });
    it('leave the umbrella to you: it is only slow', () => {
        const me = begin({ ...yards, yard: 2 });
        me.until('read', () => me.run.desk.heard?.id === 'umbrella');
        me.go({ x: 23.2, z: 1 });
        me.use('stand');
        expect(me.run.umbrella).toBe(true);
        expect(me.run.desk.reason?.tone).toBe('hint');
        const from = me.run.you.x;
        me.wait(1, { x: 1 });
        expect(me.run.you.x - from).toBeLessThan(1.1);
        me.go({ x: 29.7, z: 1 });
        expect(game(me)).toMatchObject({ yard: 3, missed: {} });
        expect(me.run.umbrella).toBe(false);
    });
    it('catch who walks on while the bell rings', () => {
        const me = begin({ ...yards, yard: 3 });
        me.until('read', () => me.run.desk.heard?.id === 'bell');
        me.go({ x: 37.7, z: 0 }, { stop: () => me.run.hops !== undefined });
        expect(me.run.hops).toBeDefined();
        hop(me);
        me.go({ x: 37.7, z: 0 }, { keys: listens(me) });
        expect(game(me).yard).toBe(4);
    });
    it('let you run on the bridge only, and only who runs comes over', () => {
        const me = begin({ ...yards, yard: 4 });
        me.until('read', () => me.run.desk.heard?.id === 'bridge');
        me.go({ x: 46.8, z: 0 }, { stop: () => !!me.run.desk.reason });
        expect(me.run.desk.reason?.tone).toBe('wrong');
        expect(me.run.you.x).toBeLessThan(39.2);
        me.until('flat', () => me.run.bridge.phase === 'down');
        me.go(
            { x: 46.8, z: 0 },
            { keys: { run: true }, stop: () => game(me).yard === 5 },
        );
        expect(game(me).stage).toBe('help');
    });
    it('catch who runs in the square', () => {
        const me = begin({ ...yards, yard: 2 });
        me.until('read', () => me.run.desk.heard?.id === 'umbrella');
        me.go(
            { x: 29, z: 1 },
            { keys: { run: true }, stop: () => me.run.hops !== undefined },
        );
        expect(me.run.hops).toBe(5);
    });
});

it('shows what a wrong word does', () => {
    const me = begin({ ...yards, stage: 'help', yard: 5 });
    me.go({ x: 38, z: 0 });
    me.go({ x: 26.9, z: 2.1 });
    me.use('bao');
    me.asked('umbrella');
    expect(me.say('you', "mustn't", 'carry an umbrella').right).toBe(false);
    expect(me.run.baoHolds).toBe('thrown');
    me.wait(5);
    expect(me.run.baoHolds).toBe('holds');
    me.answer('umbrella');
    expect(me.run.baoHolds).toBe('down');
    expect(game(me).missed).toEqual({ umbrella: 1 });
});

it('does not count what is only missing', () => {
    const me = begin({ solved: ['backwards'] });
    me.go({ x: 1.5, z: -1 });
    me.use('kien');
    me.asked('run');
    me.say('can', 'I', 'run');
    expect(game(me).missed).toEqual({});
    expect(me.run.desk.reason?.tone).toBe('hint');
});

it('lets Hanh go first after three whistles', () => {
    const solved = ['backwards', 'run', 'umbrella', 'grass'];
    const me = begin({ stage: 'final', solved, caught: 3 });
    me.wait(3);
    expect(me.run.hanh.x).toBeGreaterThan(3);
    cross(me);
    me.wait(8);
    expect(me.run.hanh.x).toBeGreaterThan(44);
});

it.each<Partial<Game>>([
    { stage: 'ask', solved: ['backwards'] },
    { ...yards, yard: 2 },
    { ...yards, yard: 4 },
    { stage: 'help', yard: 5, solved: ['backwards', 'run'] },
    { stage: 'help', yard: 5, solved: ['backwards', 'run', 'umbrella'] },
    {
        stage: 'final',
        yard: 3,
        solved: ['backwards', 'run', 'umbrella', 'grass'],
    },
    {
        stage: 'final',
        yard: 5,
        solved: ['backwards', 'run', 'umbrella', 'grass'],
    },
])('goes on after a reload: %o', (saved) => {
    const me = begin(saved);
    me.wait(1);
    me.reload();
    me.wait(2);
    expect(game(me)).toMatchObject(saved);
    expect(me.run.done).toBe(false);
    expect(me.run.goal).toBeDefined();
    if (saved.stage === 'yards') {
        cross(me, saved.yard);
        expect(game(me).stage).toBe('help');
    }
    if (saved.stage === 'final') {
        if (saved.yard! < 5) cross(me, saved.yard);
        me.go({ x: 51.4, z: -2 });
        me.use('kien');
        me.until('the end', () => me.run.done);
    }
});

it('only sees you when he looks', () => {
    let now = watch(5);
    const step = (wrong: boolean, seconds: number) => {
        for (let time = 0; time < seconds; time += 0.05) {
            const next = tick(now, wrong, 0.05, () => 0);
            now = next.watch;
            if (next.caught) return true;
        }
        return false;
    };
    // A short step is not heard. A long one is.
    expect(step(true, 0.6)).toBe(false);
    expect(step(false, 0.5)).toBe(false);
    expect(now.look).toBe('writes');
    expect(step(true, 3)).toBe(true);
    // He writes, warns and looks, again and again.
    const looks = new Set<string>();
    for (let i = 0; i < 400; i++) {
        now = tick(now, false, 0.05, () => 0).watch;
        looks.add(now.look);
    }
    expect([...looks].toSorted()).toEqual(['looks', 'warns', 'writes']);
});
