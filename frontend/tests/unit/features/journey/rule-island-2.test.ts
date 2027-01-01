// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    said,
    things,
    type Patient,
} from '@/features/journey/worlds/rule-island/play-2/data/talk';
import {
    createRun,
    PATIENTS,
    PLACES,
} from '@/features/journey/worlds/rule-island/play-2/engine/run';
import {
    fresh,
    store,
    type Game,
} from '@/features/journey/worlds/rule-island/play-2/logic/game';
import { createHerd } from '@/features/journey/worlds/rule-island/play-2/logic/herd';
import {
    deep,
    noise,
    sleep,
} from '@/features/journey/worlds/rule-island/play-2/logic/nap';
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

const WAITING = { x: 17.2, z: -6.5 };
const OPENING = { x: 17.2, z: -12.3 };
/** From wherever Bu is to the beds, or back to the waiting room. */
function toWard(me: Me) {
    if (me.run.you.z < -10.5) return;
    me.go({ x: me.run.you.x, z: -6.5 });
    me.go(WAITING);
    me.go(OPENING);
}
function toWaiting(me: Me) {
    if (me.run.you.z > -10.5) return;
    me.go({ x: me.run.you.x, z: -12.6 });
    me.go(OPENING);
    me.go(WAITING);
}
function visit(me: Me, who: Patient) {
    if (who === 'yen') {
        toWaiting(me);
        me.go({ x: 27.4, z: -6.6 });
        me.go({ x: 27.6, z: -7.6 });
    } else {
        toWard(me);
        me.go({ x: me.run.you.x, z: -12.8 });
        me.go({ x: who === 'hanh' ? 19.7 : 23.5, z: -12.9 });
    }
    me.until('near', () => me.run.walk.near?.kind === 'patient');
    me.use('patient');
}
function fetch(me: Me, who: Patient, right = true) {
    const { id } = things[who].find((each) => !!each.right === right)!;
    const to = PLACES[id];
    if (who === 'yen') me.go({ x: 31.4, z: -6.6 });
    else me.go({ x: to.x, z: -12.9 });
    me.go(to, { near: 0.35, stop: () => me.run.walk.near?.id === id });
    me.use('thing');
    me.wait(0.5);
    if (who === 'yen') me.go({ x: 31.2, z: -6.6 });
    else me.go({ x: me.run.you.x, z: -12.9 });
}
function heal(me: Me, who: Patient) {
    visit(me, who);
    me.until(
        'heard',
        () => me.run.desk.heard?.id === who && !me.run.desk.talking,
    );
    fetch(me, who);
    // The curtain helps from where it is.
    if (who !== 'bao') visit(me, who);
    me.answer(PATIENTS.find((each) => each.who === who)!.ask);
    me.wait(1.5);
}
function gather(me: Me) {
    me.go({ x: 26.9, z: -6.7 });
    me.use('grass');
    for (const [x, z] of [
        [29.4, -6.8],
        [27, -7.4],
        [25.6, -8.6],
        [23.8, -9],
        [22.4, -9.2],
        [22.6, -7],
        [20.6, -6.6],
    ])
        me.go({ x, z });
}
function lead(me: Me) {
    me.go({ x: 17, z: -6.8 });
    me.go({ x: 17, z: -12.2 });
    me.go({ x: 21, z: -12.2 }, { keys: { hold: false } });
    me.until(
        'it is calm',
        () =>
            !['wait', 'past'].includes(
                JSON.parse(JSON.stringify(me.run.probe())).tells,
            ),
    );
    me.go({ x: 30.6, z: -12.4 });
    me.go({ x: 31, z: -16 });
    me.go({ x: 31, z: -24 });
    me.until('all out', () => me.run.desk.heard?.id === 'gate', {}, 20);
}
const healed: Partial<Game> = {
    solved: ['rest', 'late', 'warm', 'blanket', 'open'],
    given: ['hanh', 'bao', 'yen'],
    covered: true,
};

it('can be played from the door to the paper', () => {
    const me = begin();
    me.go({ x: 24.4, z: -4 });
    me.use('door');
    me.choose('sign');
    me.until('in', () => game(me).stage === 'care');
    me.go({ x: 24.4, z: -6.5 });
    for (const { who } of PATIENTS) heal(me, who);
    expect(game(me).stage).toBe('blanket');
    me.use('yen');
    me.answer('blanket');
    expect(me.run.holds).toBe('blanket');
    toWard(me);
    me.go({ x: 23.8, z: -12.2 });
    me.use('boards');
    expect(game(me).covered).toBe(true);
    me.go({ x: 23.5, z: -12.9 });
    me.use('bao');
    me.answer('open');
    me.until('the sheep', () => game(me).stage === 'herd');
    toWaiting(me);
    me.go({ x: 24, z: -6.5 });
    gather(me);
    lead(me);
    me.go({ x: 31, z: -19.9 });
    me.until('the last one', () => game(me).out === 12);
    me.go(
        { x: 31, z: -19.7 },
        { stop: () => me.run.walk.near?.kind === 'gate' },
    );
    me.use('gate');
    me.until('shut', () => game(me).stage === 'note');
    expect(me.run.herd.list.every(({ state }) => state === 'out')).toBe(true);
    me.reload();
    me.wait(1);
    me.go({ x: 29.2, z: -7.4 });
    me.use('note');
    me.until('the end', () => me.run.done);
    expect(game(me).missed).toEqual({});
    const heard = me.heard();
    for (const line of Object.values(said))
        if (line !== said.me) expect(heard).toContain(line.en);
});

describe('the patients', () => {
    it.each(PATIENTS)('take only the right thing: $who', ({ who, ask }) => {
        const before = PATIENTS.slice(
            0,
            PATIENTS.findIndex((each) => each.who === who),
        );
        const me = begin({
            stage: 'care',
            solved: before.map((each) => each.ask),
            given: before.map((each) => each.who),
        });
        visit(me, who);
        expect(me.run.offers).toHaveLength(who === 'bao' ? 0 : 3);
        me.until('heard', () => me.run.desk.heard?.id === who);
        expect(me.run.offers).toHaveLength(3);
        fetch(me, who, false);
        expect(me.run.holds).toBeUndefined();
        expect(me.run.desk.reason?.tone).toBe('wrong');
        expect(game(me)).toMatchObject({ missed: { [`thing ${who}`]: 1 } });
        expect(me.run.desk.knows(who)).toBe(false);
        fetch(me, who);
        expect(me.run.desk.reason?.tone).toBe('right');
        // The right thing is not forgotten, and then only the words are missing.
        if (who !== 'bao') visit(me, who);
        me.until('given', () => game(me).given.includes(who));
        me.reload();
        visit(me, who);
        me.answer(ask);
        expect(game(me).solved).toContain(ask);
    });
});

describe('the sheep', () => {
    it('ring the bell when you take the short way, and the whistle brings them back', () => {
        const me = begin({ ...healed, stage: 'herd' });
        gather(me);
        me.until('told', () => me.run.desk.heard?.id === 'desk');
        me.go({ x: 22.6, z: -7 });
        me.go({ x: 22.4, z: -9.4 });
        me.go({ x: 17, z: -9.7 });
        expect(me.run.stir).toBeGreaterThan(0);
        expect(
            me.events.some(
                (event) => event.type === 'effect' && event.name === 'bell',
            ),
        ).toBe(true);
        expect(me.run.desk.knows('desk')).toBe(false);
        // Loud steps do the rest.
        me.until(
            'the whistle',
            () => me.heard().includes(said.me.en),
            { x: 1, run: true },
            20,
        );
        expect(me.run.herd.line).toHaveLength(0);
        expect(game(me).stage).toBe('herd');
    });
    it('lose you when you run', () => {
        const me = begin({ ...healed, stage: 'herd' });
        gather(me);
        const long = me.run.herd.line.length;
        expect(long).toBeGreaterThan(5);
        me.go({ x: 30, z: -6.6 }, { keys: { run: true } });
        expect(me.run.herd.line.length).toBeLessThan(long);
    });
    it('do not care for a step while somebody turns over, but he does', () => {
        const me = begin({ ...healed, stage: 'herd' });
        gather(me);
        me.go({ x: 17, z: -6.8 });
        me.go({ x: 17, z: -12.2 });
        me.go({ x: 20.9, z: -12.2 });
        me.until('told', () => me.run.desk.heard?.id === 'wait');
        me.wait(1.5);
        me.wait(0.8, { x: 1 });
        expect(me.run.desk.reason?.tone).toBe('wrong');
        expect(me.run.stir).toBe(1);
        me.wait(4);
        expect(me.run.desk.knows('wait')).toBe(true);
    });
    it('come back through an open gate, and can be led out again', () => {
        const me = begin({ ...healed, stage: 'herd', out: 11 });
        me.wait(18);
        expect(game(me).out).toBe(9);
        expect(me.run.desk.reason?.tone).toBe('wrong');
        me.go({ x: 26.9, z: -6.7 });
        me.use('grass');
        toWard(me);
        me.go({ x: 29.6, z: -12.6 });
        me.go({ x: 31.4, z: -13 });
        me.until('following', () => me.run.herd.line.length === 3, {}, 6);
        me.go({ x: 31, z: -16 });
        me.go({ x: 31, z: -23 });
        me.until('out', () => game(me).out === 12, {}, 12);
        me.go(
            { x: 31, z: -19.7 },
            { stop: () => me.run.walk.near?.kind === 'gate' },
        );
        me.use('gate');
        me.until('shut', () => game(me).stage === 'note');
    });
    it('go behind each other, and the newest right behind you', () => {
        const herd = createHerd([
            { x: 1, z: 0 },
            { x: 4, z: 0 },
            { x: 9, z: 9 },
        ]);
        const you = { x: 0, z: 0 };
        for (; you.x < 7; you.x += 0.08) herd.step(you, true, 1 / 30);
        expect(herd.line.map(({ id }) => id)).toEqual([1, 0]);
        expect(herd.line[0].x).toBeGreaterThan(herd.line[1].x);
    });
});

it('wakes him with three noises, and not with one now and then', () => {
    let { nap } = noise(deep());
    expect(noise(nap).blows).toBe(false);
    expect(noise(noise(nap).nap)).toEqual({ nap: deep(), blows: true });
    for (let time = 0; time < 9; time += 0.1) nap = sleep(nap, 0.1);
    expect(nap.stir).toBe(0);
});

it.each<Partial<Game>>([
    { stage: 'care' },
    { stage: 'care', solved: ['rest'], given: ['hanh', 'bao'] },
    {
        stage: 'blanket',
        solved: ['rest', 'late', 'warm'],
        given: ['hanh', 'bao', 'yen'],
    },
    {
        stage: 'blanket',
        solved: ['rest', 'late', 'warm', 'blanket'],
        given: ['hanh', 'bao', 'yen'],
    },
    {
        stage: 'back',
        solved: ['rest', 'late', 'warm', 'blanket'],
        given: ['hanh', 'bao', 'yen'],
        covered: true,
    },
    { ...healed, stage: 'herd', out: 5 },
    { ...healed, stage: 'note', out: 12 },
])('goes on after a reload: %o', (saved) => {
    const me = begin(saved);
    me.wait(1);
    expect(game(me)).toMatchObject(saved);
    expect(me.run.goal).toBeDefined();
    expect(me.run.mark).toBeDefined();
});
