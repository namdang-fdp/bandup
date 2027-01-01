// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    legs,
    said,
} from '@/features/journey/worlds/rule-island/play-3/data/talk';
import { createRun } from '@/features/journey/worlds/rule-island/play-3/engine/run';
import { holds } from '@/features/journey/worlds/rule-island/play-3/logic/blocks';
import {
    fresh,
    order,
    store,
    type Game,
} from '@/features/journey/worlds/rule-island/play-3/logic/game';
import {
    HIS,
    ropesIn,
    ROUND,
    share,
    spotAt,
} from '@/features/journey/worlds/rule-island/play-3/logic/track';
import { player } from './rule-island-tools';

vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const begin = (game: Partial<Game> = {}) => {
    store.save({ ...fresh(), ...game });
    return player((emit) => createRun(store.load(), emit));
};
type Me = ReturnType<typeof begin>;
const game = (me: Me) => me.run.game;
const RUN = { run: true };
const probe = (me: Me) => me.run.probe() as { now?: string; judged: string[] };

/** From the line to Bao. `bad` are the orders that are not followed. */
function first(me: Me, bad: string[] = []) {
    me.until('go', () => probe(me).now === 'sheep');
    if (bad.includes('sheep')) {
        me.go({ x: 12.5, z: 7 }, { keys: RUN });
        me.wait(1);
    }
    me.go({ x: 20, z: 7 }, { keys: RUN });
    me.go({ x: 25, z: 7 }, { keys: bad.includes('wet') ? RUN : {} });
    if (!bad.includes('drink')) {
        me.go({ x: 30.4, z: 6.9 });
        me.use('water');
        me.wait(1.5);
    }
    me.go({ x: 36, z: 7 }, { keys: RUN });
    me.go(
        { x: 36.2, z: 11.9 },
        { keys: RUN, stop: () => game(me).stage === 'bao' },
    );
    expect(game(me).stage).toBe('bao');
}
function relay(me: Me) {
    let down = false;
    const tap = () => ({ jump: (down = !down) });
    me.until('over the wall', () => me.run.relay.phase !== 'climbs', tap);
    me.answer('talk');
    me.until('blocks', () => me.run.relay.phase === 'hops');
    me.until(
        'over the mud',
        () => game(me).stage === 'second',
        () => {
            const { clock, on } = me.run.relay;
            const good =
                on === 4 ||
                (holds(clock, on + 1) && holds(clock + 0.05, on + 1));
            return { jump: good && !down ? (down = true) : (down = false) };
        },
    );
}
function second(me: Me, bad: string[] = []) {
    me.until('told', () => !!probe(me).now && me.run.game.stage === 'second');
    for (const { id, area } of me.run.places) {
        if (id === 'ropes') {
            if (bad.includes('ropes')) {
                me.go({ x: area[1] + 0.3, z: 15.4 }, { keys: RUN });
                me.go({ x: area[1] - 1.1, z: 15.4 });
                me.wait(2.5);
            }
            for (const { x, z0 } of ropesIn(area)) {
                const z = z0 > area[2] + 0.5 ? 15.4 : 17.6;
                me.go({ x: x + 0.75, z }, { near: 0.2 });
                me.go({ x: x - 0.6, z }, { near: 0.2 });
            }
            me.go({ x: area[0] - 0.3, z: 17.4 });
        } else {
            const z = bad.includes('belt') ? 15.6 : 17.5;
            me.go({ x: area[1] + 0.5, z });
            me.go({ x: area[0] - 0.3, z }, { keys: RUN });
        }
    }
    if (bad.includes('bell')) {
        me.go({ x: 3.4, z: 16.4 }, { keys: RUN });
        me.go({ x: 3.4, z: 13 }, { keys: RUN, near: 0.6 });
        expect(probe(me).judged).toContain('bell');
        expect(me.run.rung).toBe(false);
        me.go({ x: 3.4, z: 16.4 });
    }
    me.go({ x: 8.4, z: 16 });
    me.use('bell');
    me.go({ x: 3.4, z: 16.4 }, { keys: RUN });
    me.go(
        { x: 3.4, z: 11.2 },
        { keys: RUN, stop: () => game(me).stage === 'flag' },
    );
}
const team: Partial<Game> = { solved: ['coach', 'climbing', 'win'], legs: 3 };

it('can be won from the team to the key', () => {
    const me = begin();
    me.until(
        'greeted',
        () => me.heard().includes(said.prize.en) && !me.run.busy,
    );
    me.go({ x: 4.5, z: 8.6 });
    me.use('hanh');
    me.answer('coach');
    me.wait(1);
    me.go({ x: 2.4, z: 7.4 });
    me.use('bao');
    me.answer('climbing');
    for (const { id } of legs) me.choose(id);
    me.until('the team', () => me.run.walk.near !== undefined || !me.run.busy);
    me.wait(3);
    me.go({ x: 4.4, z: 7 });
    me.use('kien');
    me.answer('win');
    first(me);
    relay(me);
    second(me);
    expect(game(me).wrong).toEqual([]);
    me.answer('flag');
    me.until('the end', () => me.run.done, {}, 90);
    expect(game(me)).toMatchObject({ round: 0, missed: {} });
    const heard = me.heard();
    for (const line of Object.values(said))
        if (line !== said.again) expect(heard).toContain(line.en);
});

describe('the orders', () => {
    it.each(['sheep', 'wet', 'drink'])(
        'on the way out can go wrong: %s',
        (id) => {
            const me = begin({ ...team, stage: 'first' });
            first(me, [id]);
            expect(game(me).wrong).toEqual([id]);
            expect(game(me).missed).toEqual({ [`order ${id}`]: 1 });
            // Afterwards it is written down.
            expect(me.run.desk.knows(id)).toBe(true);
        },
    );
    it.each(['ropes', 'belt', 'bell'])(
        'on the way back can go wrong: %s',
        (id) => {
            const me = begin({ ...team, stage: 'second' });
            second(me, [id]);
            expect(game(me)).toMatchObject({ stage: 'flag', wrong: [id] });
            // One mistake is allowed.
            me.answer('flag');
            me.until('won', () => game(me).stage === 'won');
        },
    );
    it('cost the race when two go wrong, and then only the second half is run again, in another order', () => {
        const me = begin({ ...team, stage: 'second', wrong: ['wet'] });
        second(me, ['ropes']);
        me.answer('flag');
        me.until('once more', () => game(me).round === 1);
        expect(me.heard()).toContain(said.again.en);
        expect(game(me)).toMatchObject({ stage: 'second', wrong: [] });
        expect(me.run.places.map(({ id }) => id)).toEqual(order(1));
        me.until('told', () => probe(me).now === 'belt');
        second(me);
        me.until('won', () => game(me).stage === 'won');
    });
});

it('only lets the right runner do each part', () => {
    const me = begin({ solved: ['coach', 'climbing'] });
    me.wait(1);
    me.go({ x: 2.4, z: 7.4 });
    me.use('bao');
    me.choose('water', false);
    expect(me.heard()).toContain("I said wet! I can't stand it!");
    expect(game(me).legs).toBe(0);
    me.choose('water');
    me.choose('wall', false);
    me.choose('wall');
    me.reload();
    expect(game(me).legs).toBe(2);
    me.wait(1);
    me.go({ x: 2.4, z: 7.4 });
    me.use('bao');
    me.choose('tiles');
    expect(game(me).legs).toBe(3);
});

it('lets Bao fall into the mud when a block is down, and he tries again from there', () => {
    const me = begin({
        ...team,
        stage: 'bao',
        solved: [...team.solved!, 'talk'],
    });
    let down = false;
    me.until(
        'over the wall',
        () => me.run.relay.phase !== 'climbs',
        () => ({ jump: (down = !down) }),
    );
    me.answer('talk');
    me.until('blocks', () => me.run.relay.phase === 'hops');
    me.until('it is down', () => !holds(me.run.relay.clock, 0));
    me.step({ jump: true });
    me.until('splash', () => me.run.relay.phase === 'wet');
    me.until('back', () => me.run.relay.phase === 'hops');
    expect(me.run.relay.on).toBe(-1);
});

it('keeps Mr. Kien near, and behind you at the flag', () => {
    const me = begin({ ...team, stage: 'first' });
    me.wait(20);
    // He waits when you do.
    expect(me.run.share.his).toBeLessThan(0.15);
    expect(spotAt(HIS, 1)).toEqual(HIS.at(-1));
    expect(share(ROUND[1], 0)).toBeCloseTo(share(ROUND[1], 1));
});

it.each<Partial<Game>>([
    { solved: ['coach'] },
    { ...team, stage: 'first' },
    { ...team, stage: 'bao' },
    { ...team, stage: 'second', round: 1, wrong: [] },
    { ...team, stage: 'flag', wrong: ['wet'] },
])('goes on after a reload: %o', (saved) => {
    const me = begin(saved);
    me.wait(1.2);
    me.reload();
    me.wait(1.2);
    expect(game(me)).toMatchObject(saved);
    expect(me.run.goal).toBeDefined();
});
it('gives the key after a reload, too', () => {
    const me = begin({ ...team, stage: 'won' });
    me.until('the end', () => me.run.done, {}, 90);
});
