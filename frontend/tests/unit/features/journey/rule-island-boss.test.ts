// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRandom } from '@/features/town/engine/random';
import {
    COINS,
    DRUMS,
    GAP,
    ROPE,
    RUGS,
    SHIELDS,
} from '@/features/journey/worlds/rule-island/play-boss/data/map';
import {
    practice,
    said,
    words,
} from '@/features/journey/worlds/rule-island/play-boss/data/talk';
import { createRun } from '@/features/journey/worlds/rule-island/play-boss/engine/run';
import {
    BEAT,
    fall,
    HITS,
    play,
    rest,
} from '@/features/journey/worlds/rule-island/play-boss/logic/beat';
import {
    draw,
    fresh,
    PLUGS,
    store,
    type Game,
} from '@/features/journey/worlds/rule-island/play-boss/logic/game';
import { player } from './rule-island-tools';

vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const begin = (game: Partial<Game> = {}, seed = 4) => {
    store.save({ ...fresh(), ...game });
    return player((emit) => createRun(store.load(), emit, createRandom(seed)));
};
type Me = ReturnType<typeof begin>;
const game = (me: Me) => me.run.game;
function ready(me: Me) {
    me.until('the card', () => !!me.run.card);
    me.run.go();
    me.step();
}

/** Runs away from the nearest shadow, or nothing. */
function dodge(me: Me) {
    const { you, arena } = me.run;
    const pot = arena.pots.find(
        ({ x, z, left }) =>
            left > 0 && Math.hypot(x - you.x, z - you.z) < HITS + 0.35,
    );
    return pot
        ? { x: Math.sign(you.x - pot.x) || 1, z: Math.sign(you.z - pot.z) || 1 }
        : undefined;
}
/** One order of the first round, right or wrong. */
function obey(me: Me, right = true) {
    const { turn, turns } = game(me);
    const { plugs } = game(me);
    const order = words[turns[turn]];
    const { rugs } = me.run.arena;
    const to = right
        ? order.right
            ? RUGS[rugs.indexOf(order.right)]
            : { x: 74, z: 1.4 }
        : RUGS[rugs.findIndex((thing) => !!thing && thing !== order.right)];
    const over = () => me.run.arena.phase !== 'play';
    me.until(
        `obeyed ${order.heard.id}`,
        over,
        () => {
            const { you } = me.run;
            const [dx, dz] = [to.x - you.x, to.z - you.z];
            return (
                dodge(me) ?? {
                    x: Math.abs(dx) > 0.2 ? Math.sign(dx) : 0,
                    z: Math.abs(dz) > 0.2 ? Math.sign(dz) : 0,
                    run: true,
                }
            );
        },
        30,
    );
    if (right) expect(game(me).turn).toBe(turn + 1);
    else
        expect(
            game(me).plugs === plugs - 1 || me.run.arena.phase === 'practice',
        ).toBe(true);
}
const again = (me: Me) =>
    me.until('the next', () => me.run.arena.phase !== 'over', {}, 8);

const pairsDone = [
    (me: Me) => {
        for (const [i, { x, z }] of DRUMS.entries()) {
            me.go({ x, z: z + 1.1 }, { keys: { run: true } });
            me.until('near', () => me.run.walk.near?.id === `${i}`);
            me.use('drum');
        }
    },
    (me: Me) => {
        me.go({ x: GAP[0] - 1.6, z: 2.6 });
        let jumps = false;
        me.until(
            'over the gap',
            () => me.run.you.x > GAP[1] + 0.2,
            () => ({
                x: 1,
                run: true,
                jump: (jumps ||= me.run.you.x > GAP[0] - 0.6),
            }),
            6,
        );
    },
    (me: Me) => {
        me.go({ x: SHIELDS[0].x, z: SHIELDS[0].z + 0.8 });
        me.use('shield');
    },
];

function chase(me: Me, wrong: readonly string[] = []) {
    const run = { keys: { run: true } };
    const { length } = game(me).passed;
    if (length < 1) {
        me.until('called', () => me.run.chase.now === 'slide');
        if (wrong.includes('slide')) me.go({ x: 57, z: 0 }, run);
        else {
            me.go({ x: 64.6, z: -0.6 }, run);
            me.use('rail');
            me.until('down', () => {
                // Free of the doorway at the bottom: 20 centimetres of Bu on each side.
                if (me.run.you.x < 59)
                    expect(Math.abs(me.run.you.z)).toBeLessThan(0.75);
                return !me.run.chase.slides;
            });
        }
    }
    if (length < 2) {
        me.go({ x: 50, z: 0 }, run);
        me.until('called', () => me.run.chase.now === 'rope');
        if (wrong.includes('rope')) me.go({ x: 41.4, z: 0 }, run);
        else {
            me.go({ x: ROPE.x + 0.2, z: ROPE.z + 0.3 }, run);
            me.use('down');
            me.until('down', () => !me.run.chase.drops);
        }
    }
    if (length < 3) {
        me.go({ x: 41.2, z: 0 }, run);
        me.until('called', () => me.run.chase.now === 'coins');
        if (wrong.includes('coins')) {
            me.go({ x: COINS[0].x, z: 0.2 }, run);
            me.use('coin');
        }
    }
    me.go({ x: 24, z: 0 }, run);
    me.go({ x: 1, z: 0 }, run);
    me.until(
        'the pier',
        () => game(me).stage === 'quiet',
        { x: -1, run: true },
        20,
    );
}
function write(me: Me) {
    me.until('silence', () => !me.run.busy, {}, 20);
    if (!game(me).knows) {
        me.go({ x: me.run.noise.x + 0.9, z: me.run.noise.z });
        me.use('him');
        me.choose('deaf');
    }
    me.go({ x: -14.2, z: -1.7 });
    me.use('board');
    if (!game(me).solved.includes('loud')) me.answer('loud');
    me.answer('doctor');
    me.choose('kind');
    me.until('the end', () => me.run.done, {}, 120);
}

it('can be won from the greeting to the boat', () => {
    const me = begin();
    ready(me);
    expect(game(me).turns).toHaveLength(4);
    for (let i = 0; i < 4; i++) {
        obey(me);
        if (i < 3) again(me);
    }
    me.until('round 2', () => game(me).stage === 'pairs', {}, 8);
    ready(me);
    for (const [i, done] of pairsDone.entries()) {
        done(me);
        me.until('done', () => game(me).pair === i + 1, {}, 12);
        if (i < 2) again(me);
    }
    me.until('round 3', () => game(me).stage === 'chase', {}, 8);
    ready(me);
    chase(me);
    expect(game(me).missed).toEqual({});
    write(me);
    expect(me.events.at(-1)?.type).toBe('over');
    const heard = me.heard();
    for (const { en } of Object.values(said)) expect(heard).toContain(en);
}, 30_000);

describe('round 1', () => {
    it('takes a plug for a wrong carpet, and asks the same again', () => {
        const me = begin({ met: true });
        ready(me);
        const before = game(me).turns;
        obey(me, false);
        expect(game(me)).toMatchObject({
            plugs: PLUGS - 1,
            turn: 0,
            turns: before,
        });
        expect(me.run.desk.reason?.tone).toBe('wrong');
        // Now it is written down.
        expect(me.run.desk.knows(before[0])).toBe(true);
        again(me);
        obey(me);
    });
    it('takes a plug when the time is up', () => {
        const me = begin({ met: true });
        ready(me);
        me.until(
            'too late',
            () => me.run.arena.phase === 'over',
            () => dodge(me) ?? {},
            25,
        );
        expect(game(me).plugs).toBe(PLUGS - 1);
    });
    it("knows that “mustn't stay on the carpet” is the bare floor", () => {
        const me = begin({
            met: true,
            turns: ['carpet', 'sheep', 'bell', 'sit'],
        });
        ready(me);
        obey(me);
        const you = begin({
            met: true,
            turns: ['carpet', 'sheep', 'bell', 'sit'],
        });
        ready(you);
        obey(you, false);
    });
    it('cannot be heard while the drums roll', () => {
        const me = begin({ met: true });
        ready(me);
        const times = () =>
            me.events.filter(({ type }) => type === 'hear').length;
        const before = times();
        me.run.desk.again();
        expect(times()).toBe(before + 1);
        me.until('they roll', () => me.run.arena.beat.rolls);
        me.run.desk.again();
        expect(times()).toBe(before + 1);
        expect(me.run.desk.reason?.tone).toBe('hint');
    });
    it('sends you to Ms. Yen without plugs, and then this round begins again', () => {
        const me = begin({
            met: true,
            plugs: 1,
            turn: 2,
            turns: ['sheep', 'bell', 'sit', 'wash'],
        });
        ready(me);
        obey(me, false);
        expect(me.run.arena.phase).toBe('practice');
        for (const { id } of practice.words) me.choose(id);
        me.until('again', () => me.run.arena.phase === 'play', {}, 12);
        expect(game(me)).toMatchObject({
            stage: 'words',
            turn: 0,
            plugs: PLUGS,
        });
    });
});

describe('round 2', () => {
    const at = (pair: number, more: Partial<Game> = {}) => {
        const me = begin({
            met: true,
            stage: 'pairs',
            pair,
            turn: 4,
            turns: ['sheep', 'bell', 'sit', 'wash'],
            ...more,
        });
        ready(me);
        return me;
    };
    it('wants both drums', () => {
        const me = at(0);
        me.go({ x: DRUMS[0].x, z: DRUMS[0].z + 1.1 });
        me.use('drum');
        me.until('time is up', () => me.run.arena.phase !== 'play', {}, 25);
        expect(game(me)).toMatchObject({ pair: 0, plugs: PLUGS - 1 });
    });
    it.each([0, 1])('lets go of rope %i', (i) => {
        const me = at(1);
        me.go(
            { x: 72.2, z: i ? 5.8 : -0.8 },
            { stop: () => me.run.walk.near?.id === `${i}` },
        );
        me.use('rope');
        me.until('down', () => me.run.arena.phase === 'over', {}, 4);
        expect(game(me)).toMatchObject({ pair: 1, plugs: PLUGS - 1 });
        expect(me.run.you.x).toBeLessThan(GAP[0]);
    });
    it('cannot be walked over, only jumped', () => {
        const me = at(1);
        me.wait(4, { x: 1, run: true });
        expect(me.run.you.x).toBeLessThan(GAP[0]);
    });
    it.each([0, 1])('is content with shield %i, and both are too many', (i) => {
        const me = at(2);
        me.go({ x: SHIELDS[i].x, z: SHIELDS[i].z + 0.8 });
        me.use('shield');
        me.until('it held', () => game(me).pair === 3, {}, 12);
        expect(game(me).plugs).toBe(PLUGS);

        const you = at(2);
        for (const { x, z } of SHIELDS) {
            you.go({ x, z: z + 0.8 }, { keys: { run: true } });
            you.use('shield');
        }
        you.until('too heavy', () => you.run.arena.phase === 'over', {}, 4);
        expect(game(you)).toMatchObject({ pair: 2, plugs: PLUGS - 1 });
    });
    it('practises both, either and neither after a loss', () => {
        const me = at(0, { plugs: 1 });
        me.until('lost', () => me.run.arena.phase === 'practice', {}, 25);
        for (const { id } of practice.pairs) {
            me.choose(id, false);
            me.choose(id);
        }
        me.until('again', () => me.run.arena.phase === 'play', {}, 12);
        expect(game(me)).toMatchObject({
            stage: 'pairs',
            pair: 0,
            plugs: PLUGS,
        });
    });
});

describe('round 3', () => {
    const start: Partial<Game> = {
        met: true,
        stage: 'chase',
        turn: 4,
        pair: 3,
    };
    it.each(['slide', 'rope', 'coins'])('goes on after a mistake: %s', (id) => {
        const me = begin(start);
        ready(me);
        chase(me, [id]);
        expect(game(me)).toMatchObject({
            stage: 'quiet',
            missed: { [`call ${id}`]: 1 },
        });
    });
    it('calls again when you stand still', () => {
        const me = begin(start);
        ready(me);
        me.wait(4);
        expect(
            me.heard().filter((en) => en === 'Stop running and start sliding!')
                .length,
        ).toBeGreaterThan(1);
    });
});

it('tells him gently: a ban makes him sad, but costs nothing', () => {
    const me = begin({ met: true, stage: 'quiet', knows: true });
    me.wait(1);
    me.go({ x: -14.2, z: -1.7 });
    me.use('board');
    me.asked('loud');
    expect(me.say('you', "mustn't", 'be loud', 'all the time').right).toBe(
        false,
    );
    expect(me.heard()).toContain('So I have to stop?');
    expect(game(me).missed).toEqual({});
});

it.each<Partial<Game>>([
    { met: true },
    { met: true, turns: ['sheep', 'bell', 'sit', 'wash'], turn: 2, plugs: 2 },
    { met: true, stage: 'pairs', turn: 4, pair: 1 },
    { met: true, stage: 'chase', turn: 4, pair: 3, passed: ['slide'] },
    { met: true, stage: 'chase', turn: 4, pair: 3, passed: ['slide', 'rope'] },
    {
        met: true,
        stage: 'chase',
        turn: 4,
        pair: 3,
        passed: ['slide', 'rope', 'coins'],
    },
    { met: true, stage: 'quiet' },
    { met: true, stage: 'quiet', knows: true, solved: ['loud'] },
])('goes on after a reload: %o', (saved) => {
    const me = begin(saved);
    me.wait(1);
    me.reload();
    expect(game(me)).toMatchObject(saved);
    if (saved.stage === 'chase') {
        ready(me);
        chase(me);
    }
    if (saved.stage === 'quiet') write(me);
    else if (saved.stage !== 'chase') {
        ready(me);
        expect(me.run.goal).toBeDefined();
    }
});
it.each<Partial<Game>>([
    { stage: 'quiet', solved: ['loud', 'doctor'], knows: true },
    { stage: 'end', solved: ['loud', 'doctor'], knows: true },
])('tells the end after a reload, too: %o', (saved) => {
    const me = begin({ met: true, ...saved });
    if (saved.stage === 'quiet') me.choose('kind');
    me.until('the end', () => me.run.done, {}, 120);
});

it('draws four of five, the sheep first', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 30; seed++) {
        const turns = draw(createRandom(seed));
        expect(turns[0]).toBe('sheep');
        expect(new Set(turns).size).toBe(4);
        turns.forEach((id) => seen.add(id));
    }
    expect(seen.size).toBe(5);
});
it('beats and rests, and only hits who stands below', () => {
    let beat = rest();
    let rolls = 0;
    for (let time = 0; time < BEAT.rests + BEAT.rolls; time += 0.05) {
        beat = play(beat, 0.05).beat;
        rolls += Number(beat.rolls);
    }
    expect(rolls * 0.05).toBeCloseTo(BEAT.rolls, 0);
    const pot = { x: 0, z: 0, left: 0.05, n: 0 };
    expect(fall([pot], { x: 0.3, z: 0 }, 0.1).hit).toBe(true);
    expect(fall([pot], { x: 2, z: 0 }, 0.1).hit).toBe(false);
});
