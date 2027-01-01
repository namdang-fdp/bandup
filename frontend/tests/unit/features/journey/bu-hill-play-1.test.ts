// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { judge, sentence } from '@/features/journey/street/logic/sentence';
import { verdict } from '@/features/journey/worlds/bu-hill/place/ask';
import type { ThingId } from '@/features/journey/worlds/bu-hill/place/models';
import { inRoom } from '@/features/journey/worlds/bu-hill/place/spots';
import {
    goes,
    lies,
    people,
    strange,
    TANK_AT,
} from '@/features/journey/worlds/bu-hill/play-1/data/map';
import {
    asked,
    asks,
    itemOf,
    items,
    looks,
    notMine,
    said,
    type AskId,
} from '@/features/journey/worlds/bu-hill/play-1/data/talk';
import {
    createRun,
    type Event,
} from '@/features/journey/worlds/bu-hill/play-1/engine/run';
import {
    climb,
    fresh,
    RAIN,
    store,
    type Saved,
} from '@/features/journey/worlds/bu-hill/play-1/logic/game';
import { player } from './bu-hill-tools';

beforeEach(() => localStorage.clear());
const game = (part: Partial<Saved> = {}) => ({ ...fresh(), ...part });
const LOOKED = looks.map(({ id }) => id);
const start = (part?: Partial<Saved>) =>
    player<Event, ReturnType<typeof createRun>>((emit) =>
        createRun(game(part), emit),
    );
type Player = ReturnType<typeof start>;
const solve = (p: Player, id: AskId) => {
    p.reach('folk', asked[id], people[asked[id]]);
    p.use();
    expect(p.run.asker.now?.id).toBe(id);
    return p.run.answer(asks.find((each) => each.id === id)!.answer);
};
const take = (p: Player, id: ThingId) => {
    p.reach('item', id, lies[id]);
    p.use();
    expect(p.run.game.carry).toBe(id);
};
const bring = (p: Player, id: ThingId) => {
    const { owner } = itemOf(id);
    if (owner === 'bu') {
        p.run.walk.put(inRoom(5, 3.6, -2), 0);
        p.wait(0.1);
    } else {
        p.reach('folk', owner, people[owner]);
        p.use();
    }
    expect(p.run.game.told).toContain(id);
};
const place = (p: Player, id: ThingId, spot = 0) => {
    const at = goes[id].spots[spot];
    p.reach('spot', String(spot), {
        x: at.reach?.x ?? at.x,
        y: at.y,
        z: at.reach?.z ?? at.z,
    });
    p.use();
};

describe('the questions of chapter 1', () => {
    it('take every right answer and have a reason for each', () => {
        for (const ask of asks)
            for (const answer of [ask.answer, ...(ask.also ?? [])]) {
                expect(answer.every((each) => ask.pieces.includes(each))).toBe(
                    true,
                );
                expect(verdict(ask, answer)).toMatchObject({
                    right: true,
                    line: ask.reply,
                    because: ask.because,
                });
                expect(judge(ask, answer).right).toBe(true);
            }
        expect(sentence(asks[2], asks[2].answer)).toBe(
            'Whose helmet are you wearing?',
        );
    });
    it('answer every other order of the pieces with a reason', () => {
        for (const ask of asks) {
            for (const { says } of ask.near ?? []) {
                const words = says.replace('?', '').toLowerCase();
                const pieces: string[] = [];
                let rest = words;
                while (rest) {
                    const next = ask.pieces
                        .filter((piece) => `${rest} `.startsWith(`${piece} `))
                        .sort((a, b) => b.length - a.length)[0];
                    expect(next, `${says}: ${rest}`).toBeTruthy();
                    pieces.push(next);
                    rest = rest.slice(next.length + 1);
                }
                const result = verdict(ask, pieces);
                expect(result.right).toBe(false);
                expect(result.line).not.toBe(ask.otherwise.line);
            }
            const single = verdict(ask, [ask.pieces[0]]);
            expect(single).toMatchObject({
                right: false,
                line: ask.otherwise.line,
            });
            expect(single.because.vi.length).toBeGreaterThan(20);
        }
    });
});

describe('the rain', () => {
    it('climbs the hill in six minutes, and waits where it should', () => {
        let at = RAIN.from;
        for (let time = 0; time < 360; time++) at = climb(at, 1, false, true);
        expect(at).toBeCloseTo(RAIN.to);
        expect(climb(3, 9, true, true)).toBe(3);
        expect(climb(RAIN.gentle, 99, false, false)).toBe(RAIN.gentle);
        expect(climb(4, 99, false, false)).toBe(4);
    });
});

describe('chapter 1', () => {
    it('starts with three strange things, each with a remark', () => {
        const p = start();
        expect(p.run.isNew).toBe(true);
        for (const { id, text } of looks) {
            expect(p.run.mark).toBeDefined();
            p.reach('look', id, strange[id]);
            p.use();
            expect(p.run.notes.now?.text).toEqual(text);
        }
        expect(p.last()).toBe(said.guitar.en);
        expect(p.run.goal.vi).toContain('0/6');
        expect(p.run.isNew).toBe(false);
    });

    it('lets you leave a question with the arrow keys', () => {
        const p = start({ looked: LOOKED });
        p.reach('folk', 'sau', people.sau);
        p.use();
        expect(p.run.busy).toBe(true);
        expect(p.run.asker.limit).toBeUndefined();
        p.wait(0.2, { x: 1 });
        expect(p.run.busy).toBe(true);
        p.wait(0.6, { x: 1 });
        expect(p.run.busy).toBe(false);
    });

    it('says what is wrong, and asks again', () => {
        const p = start({ looked: LOOKED });
        p.reach('folk', 'sau', people.sau);
        p.use();
        const near = p.run.answer(['are', 'you', 'playing', 'the guitar']);
        expect(near).toMatchObject({ right: false, help: false });
        expect(p.last()).toBe("Yes, I am! Can't you hear me?");
        expect(p.run.notes.now?.kind).toBe('near');
        expect(p.run.answer(['you']).help).toBe(true);
        expect(p.run.notes.now?.kind).toBe('wrong');
        expect(p.run.answer(asks[0].answer).right).toBe(true);
        expect(p.run.game.missed.guitar).toBe(2);
        expect(p.run.busy).toBe(false);
    });

    it('goes on without a limit when the time is over', () => {
        const p = start({ looked: LOOKED, asked: ['guitar'], rain: -30 });
        p.reach('folk', 'minh', people.minh);
        p.use();
        expect(p.run.asker.limit).toBeDefined();
        p.wait(40);
        expect(p.run.asker.now?.id).toBe('pot');
        expect(p.run.asker.limit).toBeUndefined();
        expect(p.run.game.missed.pot).toBe(1);
    });

    it('shakes a head at the wrong house, and shows the right one after two', () => {
        const p = start({ looked: LOOKED, asked: ['guitar'], rain: -30 });
        take(p, 'guitar');
        for (const who of ['sau', 'linh'] as const) {
            expect(p.run.mark).toBeUndefined();
            p.reach('folk', who, people[who]);
            p.use();
            expect(p.said()).toContain(notMine[who]);
            expect(p.run.notes.now?.kind).toBe('wrong');
        }
        expect(p.run.mark?.x).toBeCloseTo(people.minh.x);
        // The meaning of a habit comes once you have found whose thing it is.
        const { habit } = itemOf('guitar');
        expect(p.run.hidesMeaning(habit!)).toBe(true);
        bring(p, 'guitar');
        expect(p.run.hidesMeaning(habit!)).toBe(false);
    });

    it.each(items.map(({ id }) => id))(
        'takes %s only in one of three spots',
        (id) => {
            const p = start({
                looked: LOOKED,
                asked: asks.map((each) => each.id),
                told: [id],
                carry: id,
                rain: -33,
            });
            for (const spot of [1, 2]) {
                place(p, id, spot);
                expect(p.run.game.placed).toEqual([]);
                expect(p.run.notes.now?.text).toEqual(itemOf(id).not[spot - 1]);
                expect(p.last()).toBe(itemOf(id).place.en);
                p.wait(1);
                expect(p.run.game.carry).toBe(id);
            }
            expect(p.run.hidesMeaning(itemOf(id).place)).toBe(true);
            place(p, id);
            expect(p.run.game.placed).toEqual([id]);
            expect(p.run.game.carry).toBeUndefined();
            expect(p.run.hidesMeaning(itemOf(id).place)).toBe(false);
        },
    );

    it('stops the rain for somebody who asks right at once', () => {
        const p = start({ looked: LOOKED, asked: ['guitar'], rain: -20 });
        solve(p, 'pot');
        expect(p.said()).toContain(said.neighbour);
        const { rain } = p.run.game;
        p.wait(10);
        expect(p.run.game.rain).toBe(rain);
        p.wait(20);
        expect(p.run.game.rain).toBeGreaterThan(rain!);
    });

    it('wants a cover over what gets wet, and then it stays dry', () => {
        const p = start({
            looked: LOOKED,
            asked: ['guitar', 'chair'],
            rain: -20,
        });
        p.reach('cover', 'chair', lies.chair);
        p.wait(1.5, { hold: true });
        expect(p.run.game.cover.chair).toBe('wet');
        p.wait(1.7, { hold: true });
        expect(p.run.game.cover.chair).toBe('covered');
        take(p, 'chair');
        p.wait(3);
        expect(p.run.game.cover.chair).toBe('covered');
        expect(p.run.goal.vi).toContain('số 5');
    });

    it('can be finished, also with a reload after every step', () => {
        let p = start();
        const reload = () => {
            p.run.save();
            const saved = store.load();
            expect(saved).toEqual(p.run.game);
            p = player<Event, ReturnType<typeof createRun>>((emit) =>
                createRun(saved, emit),
            );
        };
        for (const { id } of looks) {
            p.reach('look', id, strange[id]);
            p.use();
            reload();
        }
        for (const ask of asks) {
            solve(p, ask.id);
            reload();
        }
        for (const { id } of items) {
            take(p, id);
            reload();
            bring(p, id);
            reload();
            place(p, id);
            if (id !== 'lamp') reload();
        }
        expect(p.last()).toBe(said.home.en);
        reload();
        p.stand(people.linh);
        expect(p.last()).toBe(said.fish.en);
        reload();
        p.stand(TANK_AT, 0.6, 1);
        expect(p.run.done).toBe(false);
        expect(p.run.shot).toBeDefined();
        p.wait(7);
        expect(p.run.done).toBe(true);
    });
});
