// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STEP, UP } from '@/features/journey/worlds/rule-island/place/tower';
import {
    calls,
    said,
    tapes,
} from '@/features/journey/worlds/rule-island/play-4/data/talk';
import { createRun } from '@/features/journey/worlds/rule-island/play-4/engine/run';
import {
    CLEAR,
    clarity,
    START,
    turn,
} from '@/features/journey/worlds/rule-island/play-4/logic/filter';
import {
    fresh,
    store,
    type Game,
} from '@/features/journey/worlds/rule-island/play-4/logic/game';
import {
    blow,
    silent,
    TIMES,
} from '@/features/journey/worlds/rule-island/play-4/logic/horn';
import { player } from './rule-island-tools';

vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const begin = (game: Partial<Game> = {}) => {
    store.save({ ...fresh(), ...game });
    return player((emit) =>
        createRun(store.load(), emit as Parameters<typeof createRun>[1]),
    );
};
type Me = ReturnType<typeof begin>;
const game = (me: Me) => me.run.game;

/** Holds on as long as the horn draws in its breath or blows, and does nothing else then. */
const safe = (me: Me) => () =>
    me.run.horn.phase === 'quiet'
        ? {}
        : { x: 0 as const, z: 0 as const, hold: true };
const go = (me: Me, x: number, z: number, stop?: () => boolean) =>
    me.go({ x, z }, { keys: safe(me), stop });
function use(me: Me, kind: string, id?: string) {
    me.until(
        `near ${kind} ${id ?? ''}`,
        () =>
            me.run.walk.near?.kind === kind &&
            (id === undefined || me.run.walk.near.id === id),
        safe(me),
    );
    me.step({ use: true });
}
const up = (me: Me, floor: number) =>
    go(
        me,
        floor * STEP + 1.4,
        0,
        () => game(me).floor === floor || game(me).stage === 'top',
    );

const floors: ((me: Me) => void)[] = [
    (me) => {
        go(me, 3.4, -2.9);
        use(me, 'switch', '0');
        go(me, 7.4, -2.9);
        use(me, 'switch', '1');
        me.answer('switches');
        me.until('open', () => game(me).open, safe(me));
        go(me, 8.6, 0);
        up(me, 1);
    },
    (me) => {
        go(me, 18.9, 1.8);
        use(me, 'coil', '1');
        go(me, 20, 0);
        go(me, 24.2, 0);
        expect(game(me).open).toBe(true);
        up(me, 2);
    },
    (me) => {
        go(me, 34.3, -2.9);
        use(me, 'key', '0');
        go(me, 35.6, -2.9);
        use(me, 'key', '1');
        me.answer('keys');
        me.until('told', () => me.run.desk.heard?.id === 'neither', safe(me));
        go(me, 37.6, 0.8);
        go(me, 41.2, 0.9);
        use(me, 'window');
        me.until('outside', () => game(me).floor === 3);
    },
    (me) => {
        me.until('told', () => me.run.desk.heard?.id === 'press', safe(me));
        go(me, 50.4, -2);
        use(me, 'sheep');
        go(me, 51.2, 1.7);
        use(me, 'pad', '0');
        go(me, 53, 0.4);
        go(me, 55.2, 1.8, () => game(me).open);
        expect(game(me).open).toBe(true);
        go(me, 56.8, 0);
        go(me, 65, 0, () => game(me).stage === 'top');
    },
];
function tune(me: Me) {
    me.until('a tape', () => !!me.run.tuner && !me.run.tuner.solved);
    const { tape } = me.run.tuner!;
    for (const [i, best] of tapes[tape].knobs.entries()) {
        while (me.run.tuner!.knob < i) {
            me.step({ z: 1 });
            me.step();
        }
        me.until('clear', () => me.run.tuner!.knobs[i] >= best - 0.02, {
            x: 1,
        });
    }
    return tapes[tape];
}
const solved = ['switches', 'keys'];

it('can be climbed from the first floor to the man at the drums', () => {
    const me = begin();
    me.until('told', () => me.run.desk.heard?.id === 'both');
    for (const floor of floors) floor(me);
    expect(game(me).stage).toBe('top');
    go(me, 69.4, 0);
    use(me, 'mics');
    me.answer('mics');
    me.until('the tapes', () => game(me).stage === 'tapes');
    go(me, 78.6, 0.2);
    use(me, 'recorder');
    for (const { words, heard } of tapes) {
        const now = tune(me);
        expect(now.heard.id).toBe(heard.id);
        me.run.word(words.findIndex((word) => word === heard.cover));
        me.until('understood', () => me.run.desk.knows(heard.id));
        // The next one is not given away.
        expect(tapes[me.run.tuner!.tape]).toBe(now);
        me.wait(5);
    }
    me.until('the end', () => me.run.done, {}, 90);
    expect(game(me).missed).toEqual({});
    const heard = me.heard();
    for (const line of Object.values(said))
        if (line !== said.listen) expect(heard).toContain(line.en);
    for (const { en } of calls) expect(heard).toContain(en);
});

describe('on the floors', () => {
    it('one switch goes out again', () => {
        const me = begin({ solved: [], floor: 0 });
        me.until('told', () => me.run.desk.heard?.id === 'both');
        go(me, 3.4, -2.9);
        use(me, 'switch', '0');
        me.until('dark', () => me.run.lights[0] === 0, safe(me), 8);
        expect(me.run.desk.reason?.tone).toBe('wrong');
        expect(game(me).open).toBe(false);
    });
    it('two ropes are too heavy, and either of them will do', () => {
        const me = begin({ floor: 1, solved });
        go(me, 18.4, -2.4);
        use(me, 'coil', '0');
        go(me, 18.9, 1.8);
        use(me, 'coil', '1');
        expect(me.run.desk.reason?.tone).toBe('wrong');
        me.until('put back', () => me.run.ropes.length === 0, safe(me));
        // Without one there is no way over.
        go(me, 20, 0);
        me.wait(2, { x: 1 });
        expect(me.run.you.x).toBeLessThan(21);
        go(me, 18.4, -2.4);
        use(me, 'coil', '0');
        go(me, 20, 0);
        go(me, 24.2, 0);
        expect(game(me).open).toBe(true);
    });
    it.each(['0', '1'])('door %s is full of old horns', (id) => {
        const me = begin({ floor: 2, solved });
        go(me, id === '0' ? 37.6 : 39.8, -2.8);
        use(me, 'door', id);
        expect(me.run.desk.reason?.tone).toBe('wrong');
        expect(game(me)).toMatchObject({
            floor: 2,
            open: false,
            missed: { 'floor neither': 1 },
        });
    });
    it('one button opens the door only a little', () => {
        const me = begin({ floor: 3, solved });
        go(me, 51.2, 1.9);
        me.wait(1.2);
        expect(me.run.cracked).toBeGreaterThan(0);
        go(me, 53.4, 0.4);
        expect(game(me).open).toBe(false);
        expect(me.run.desk.reason?.tone).toBe('wrong');
    });
});

describe('the horn', () => {
    it('throws you back into the blankets, and what you have done stays done', () => {
        const me = begin({ floor: 1, solved });
        go(me, 18.9, 1.8);
        use(me, 'coil', '1');
        go(me, 20.6, 0);
        me.until('it blows', () => me.run.horn.phase === 'blows');
        me.wait(2);
        expect(me.run.you.x).toBeCloseTo(STEP + 1, 0);
        expect(me.run.you.y).toBeGreaterThan(UP - 0.1);
        expect(me.run.ropes).toEqual([1]);
        expect(me.run.desk.reason?.tone).toBe('hint');
    });
    it('does nothing to who holds on', () => {
        const me = begin({ floor: 1, solved });
        go(me, 20.4, 0);
        const { x } = me.run.you;
        me.until('it blows', () => me.run.horn.phase === 'blows', safe(me));
        me.until('it is over', () => me.run.horn.phase === 'quiet', safe(me));
        expect(Math.abs(me.run.you.x - x)).toBeLessThan(0.6);
    });
    it('cuts off Mr. Kien when you ask at the wrong time', () => {
        const me = begin({ floor: 1, solved });
        me.until('it breathes', () => me.run.horn.phase === 'breath');
        me.wait(1, { hold: true });
        me.run.desk.again();
        me.until('it blows', () => me.run.horn.phase === 'blows', {
            hold: true,
        });
        expect(me.events.some(({ type }) => type === 'hush')).toBe(true);
    });
    it('goes round and round', () => {
        let horn = silent();
        const phases = new Set<string>();
        for (
            let time = 0;
            time < TIMES.quiet + TIMES.breath + TIMES.blows + 1;
            time += 0.05
        ) {
            horn = blow(horn, 0.05).horn;
            phases.add(horn.phase);
        }
        expect(phases.size).toBe(3);
        expect(horn.phase).toBe('quiet');
    });
});

it.each(tapes.map(({ heard }, i) => [heard.id, i] as const))(
    'plays the strange rule again for the wrong word: %s',
    (id, i) => {
        const me = begin({
            stage: 'tapes',
            floor: 3,
            tapes: i,
            solved: [...solved, 'mics'],
        });
        go(me, 78.6, 0.2);
        use(me, 'recorder');
        me.wait(0.5);
        // Nothing can be chosen while it is not clear.
        me.run.word(0);
        me.run.word(1);
        expect(game(me)).toMatchObject({ tapes: i, missed: {} });
        const { words, heard } = tune(me);
        me.run.word(words.findIndex((word) => word !== heard.cover));
        expect(me.run.acts).toBe(id);
        expect(game(me)).toMatchObject({
            tapes: i,
            missed: { [`tape ${id}`]: 1 },
        });
        me.wait(5);
        expect(me.run.acts).toBeUndefined();
        me.run.word(words.findIndex((word) => word === heard.cover));
        expect(game(me).tapes).toBe(i + 1);
    },
);
it('bends the voice when a knob is turned too far', () => {
    for (const { knobs } of tapes) {
        expect(clarity(START, knobs)).toBeLessThan(CLEAR);
        expect(clarity([1, 1, 1], knobs)).toBeLessThan(CLEAR);
        expect(clarity(knobs, knobs)).toBe(1);
    }
    expect(turn([0.5, 0.5, 0.95], 2, 0.2)).toEqual([0.5, 0.5, 1]);
});

it.each<Partial<Game>>([
    { floor: 0, solved: ['switches'], open: true },
    { floor: 1, solved: ['switches'] },
    { floor: 1, solved: ['switches'], open: true },
    { floor: 2, solved: ['switches'] },
    { floor: 3, solved },
    { floor: 3, solved, open: true },
    { stage: 'top', floor: 3, solved },
    { stage: 'tapes', floor: 3, tapes: 2, solved: [...solved, 'mics'] },
])('goes on after a reload: %o', (saved) => {
    const me = begin(saved);
    me.wait(1);
    me.reload();
    me.wait(1);
    expect(game(me)).toMatchObject(saved);
    expect(me.run.goal).toBeDefined();
    if (saved.stage) return;
    if (saved.open) up(me, saved.floor! + 1);
    else floors[saved.floor!](me);
    expect(game(me).floor > saved.floor! || game(me).stage === 'top').toBe(
        true,
    );
});
it('tells the end after a reload, too', () => {
    const me = begin({
        stage: 'end',
        floor: 3,
        tapes: 4,
        solved: [...solved, 'mics'],
    });
    me.until('the end', () => me.run.done, {}, 90);
});
