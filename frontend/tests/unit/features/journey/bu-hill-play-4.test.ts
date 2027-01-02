import { describe, expect, it } from 'vitest';
import {
    AT_CART,
    bellOf,
    CART_END,
} from '@/features/journey/worlds/bu-hill/play-4/data/map';
import {
    asks,
    doors,
    forks,
    road,
    said,
    SCENES,
    type CatScene,
    type DoorId,
} from '@/features/journey/worlds/bu-hill/play-4/data/talk';
import {
    heightAt,
    LANE,
} from '@/features/journey/worlds/bu-hill/play-4/engine/chase';
import {
    createRun,
    type Event,
} from '@/features/journey/worlds/bu-hill/play-4/engine/run';
import {
    fresh,
    ROUTE,
    type Saved,
} from '@/features/journey/worlds/bu-hill/play-4/logic/game';
import { player } from './bu-hill-tools';

const play = (more: Partial<Saved> = {}) =>
    player<Event, ReturnType<typeof createRun>>((emit) =>
        createRun({ ...fresh(() => 0), ...more }, emit),
    );
type Player = ReturnType<typeof play>;
const DOORS: readonly DoorId[] = ['sau', 'minh', 'linh'];

function ring(p: Player, id: DoorId) {
    p.reach('bell', id, bellOf(id));
    p.use();
    for (let i = 0; i < 40 && !p.run.choosing; i++) p.wait(0.5);
    expect(p.run.choosing).toBe(id);
}
const answerDoor = (p: Player, id: DoorId) =>
    p.run.choose(doors[id].right(p.run.game.cat));

/** Steers to a lane, or to a side, until the street asks for the next thing. */
function pass(p: Player, right: boolean) {
    const { run } = p;
    for (let i = 0; i < 900 && !run.chase?.asks; i++) p.wait(1 / 30);
    const item = run.chase!.item!;
    const to =
        item.kind === 'fork'
            ? (item.own.right === 'left') === right
                ? -LANE
                : LANE
            : (item.order.findIndex((each) => (each === 0) === right) - 1) *
              LANE;
    const n = p.events.filter(({ type }) => type === 'passed').length;
    for (let i = 0; i < 1500; i++) {
        const d = to - run.chase!.x;
        p.wait(1 / 30, { x: Math.abs(d) > 0.2 ? Math.sign(d) : 0 });
        if (p.events.filter(({ type }) => type === 'passed').length > n) break;
    }
    return item;
}

describe('the three doors', () => {
    it.each(SCENES)('takes what the cat really does: %s', (cat: CatScene) => {
        for (const { id } of doors.sau.replies) {
            const p = play({ cat });
            ring(p, 'sau');
            p.run.choose(id);
            expect(p.run.game.stage).toBe(id === cat ? 'minh' : 'sau');
            expect(p.run.notes.now?.kind).toBe(id === cat ? 'right' : 'near');
        }
    });
    it('draws one of the three scenes for every new game', () => {
        expect([0, 0.4, 0.9].map((n) => fresh(() => n).cat)).toEqual(SCENES);
    });
    it.each(DOORS)('gives a reason for every answer: %s', (id) => {
        for (const reply of doors[id].replies) {
            const p = play({ stage: id });
            ring(p, id);
            const right = reply.id === doors[id].right(p.run.game.cat);
            p.run.choose(reply.id);
            expect(p.run.notes.now?.text.vi).toContain(reply.because.vi);
            p.wait(0.6);
            if (right) continue;
            // The door stays shut, and the same question comes again.
            expect(p.said()).toContain(doors[id].hm);
            p.wait(9);
            expect(p.last()).toBe(doors[id].question.en);
            expect(p.run.choosing).toBe(id);
            answerDoor(p, id);
            expect(p.run.game.stage).not.toBe(id);
        }
    });
    it('hears the false Bu after 15 seconds, and asks again', () => {
        const p = play({ stage: 'minh' });
        ring(p, 'minh');
        p.wait(14);
        expect(p.said()).not.toContain(said.parrot);
        p.wait(2);
        expect(p.said()).toContain(said.parrot);
        expect(p.run.game.stage).toBe('minh');
        p.wait(9);
        expect(p.run.choosing).toBe('minh');
        answerDoor(p, 'minh');
        expect(p.run.game.stage).toBe('linh');
    });
    it('has no clock at the first door, and none when you do not want it', () => {
        const first = play();
        ring(first, 'sau');
        first.wait(40);
        expect(first.said()).not.toContain(said.parrot);
        const calm = play({ stage: 'linh' });
        calm.run.timed(false);
        ring(calm, 'linh');
        calm.wait(40);
        expect(calm.said()).not.toContain(said.parrot);
    });
    it('is a wall until it opens', () => {
        const p = play();
        p.run.walk.put({ x: bellOf('sau').x - 1, z: 1 }, Math.PI);
        p.wait(2, { z: -1 });
        expect(p.run.walk.you.z).toBeGreaterThan(0);
    });
});

describe('the run after the cart', () => {
    it('can be done without a mistake, and asks everything once', () => {
        const p = play({ stage: 'chase' });
        for (const id of ROUTE) {
            expect(pass(p, true).own.id).toBe(id);
            expect(p.run.notes.now?.kind).toBe('right');
        }
        p.wait(6);
        expect(p.run.game.stage).toBe('why');
        expect(p.run.game.missed).toEqual({});
        expect(p.run.chase).toBeUndefined();
    });
    it('asks again with the towels in another order, and covers your ears', () => {
        const p = play({ stage: 'chase' });
        const first = pass(p, false);
        expect(p.run.chase?.covered).toBe(true);
        const again = pass(p, false);
        expect(again.own.id).toBe('R1');
        expect('order' in again && again.order).not.toEqual(
            'order' in first && first.order,
        );
        // Now the right one is shown.
        expect(p.run.chase?.helps).toBe(true);
        pass(p, true);
        expect(p.run.game.missed.R1).toBe(2);
        expect(pass(p, true).own.id).toBe('R2');
    });
    it('every lane of every question says why', () => {
        for (const { id, answers } of road)
            for (const answer of [0, 1, 2]) {
                const p = play({ stage: 'chase', way: ROUTE.indexOf(id) });
                for (let i = 0; i < 900 && !p.run.chase?.asks; i++)
                    p.wait(1 / 30);
                const item = p.run.chase!.item!;
                if (item.kind !== 'road') throw new Error(id);
                const to = (item.order.indexOf(answer) - 1) * LANE;
                for (let i = 0; i < 600 && p.run.chase?.asks; i++) {
                    const d = to - p.run.chase.x;
                    p.wait(1 / 30, { x: Math.abs(d) > 0.2 ? Math.sign(d) : 0 });
                }
                expect(p.run.notes.now?.quote).toBe(answers[answer].text);
                expect(p.run.notes.now?.text.vi).toContain(
                    answers[answer].because,
                );
                expect(!!p.run.game.missed[id]).toBe(answer !== 0);
            }
    });
    it.each(forks)(
        'ends in a short dead end the wrong way: $id',
        ({ id, wrong }) => {
            const p = play({ stage: 'chase', way: ROUTE.indexOf(id) });
            pass(p, false);
            expect(p.run.chase?.stuck).toBeDefined();
            expect(p.run.notes.now?.text.vi).toBe(wrong);
            p.wait(5);
            expect(p.run.chase?.stuck).toBeUndefined();
            pass(p, true);
            expect(p.run.chase?.index).toBe(ROUTE.indexOf(id) + 1);
        },
    );
    it('hangs nothing over steps', () => {
        const p = play({ stage: 'chase' });
        for (const id of ROUTE) {
            const { at } = pass(p, true);
            if (id !== 'F2') expect(heightAt(at)).toBe(heightAt(at + 1));
        }
    });
    it('goes on at the same question after a reload', () => {
        const p = play({ stage: 'chase' });
        for (let i = 0; i < 4; i++) pass(p, true);
        p.wait(8);
        const again = play(structuredClone(p.run.game));
        expect(pass(again, true).own.id).toBe(ROUTE[4]);
    });
    it('keeps the meaning of a question until it is answered', () => {
        const p = play({ stage: 'chase' });
        expect(p.run.hidesMeaning(road[0].question)).toBe(true);
        pass(p, true);
        pass(p, true);
        for (let i = 0; i < 900 && !p.run.chase?.asks; i++) p.wait(1 / 30);
        expect(p.run.hidesMeaning(road[0].question)).toBe(false);
        expect(p.run.hidesMeaning(forks[0].call)).toBe(true);
        expect(p.run.hidesMeaning(said.help)).toBe(false);
    });
});

describe('Kiki in the box', () => {
    const open = (p: Player) => {
        p.run.walk.put(AT_CART, 0);
        p.wait(0.1);
        if (p.run.walk.near?.kind !== 'box') p.reach('box', 'box', CART_END);
        p.use();
        expect(p.run.asker.now).toBeDefined();
    };
    it('answers beside the point, twice, and flies away', () => {
        const p = play({ stage: 'why' });
        open(p);
        p.run.answer(asks[0].answer);
        expect(p.last()).toBe(said.fine.en);
        p.wait(4);
        open(p);
        p.run.answer(asks[1].answer);
        expect(p.last()).toBe(said.six.en);
        p.wait(20);
        expect(p.said()).toEqual(
            expect.arrayContaining([said.five, said.roof]),
        );
        expect(p.run.done).toBe(true);
    });
    it.each([
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [0.7, 0.7],
    ])('is in reach from every side (%d, %d)', (x, z) => {
        const p = play({ stage: 'why' });
        p.run.walk.put({ x: CART_END.x + x * 2.5, z: CART_END.z + z * 2 }, 0);
        // As near as the cart lets you come
        p.wait(2, { x: -x, z: -z });
        expect(p.run.walk.near?.kind).toBe('box');
    });
    it('does not count “Why do you hide?”, and says what is different', () => {
        const p = play({ stage: 'why' });
        open(p);
        const result = p.run.answer(['why', 'do', 'you', 'hide']);
        expect(result.right).toBe(false);
        expect(p.last()).toBe('Number five! Number one!');
        expect(p.run.notes.now?.kind).toBe('near');
        expect(p.run.game.missed.why).toBe(0);
    });
    it('counts “Are you understanding me?” and anything else', () => {
        const p = play({ stage: 'know' });
        open(p);
        p.run.answer(['are', 'you', 'understanding', 'me']);
        expect(p.last()).toBe("Yes, I am! No, I'm not!");
        expect(p.run.game.missed.know).toBe(1);
        p.run.answer(['understand', 'me']);
        expect(p.last()).toBe('Very good! Next question!');
        expect(p.run.notes.now?.kind).toBe('wrong');
        expect(p.run.game.missed.know).toBe(2);
    });
});

describe('the whole chapter', () => {
    it('can be finished from a new game', () => {
        const p = play();
        for (const id of DOORS) {
            ring(p, id);
            answerDoor(p, id);
            p.wait(id === 'linh' ? 0.1 : 5);
        }
        expect(p.run.game.stage).toBe('top');
        p.wait(22);
        expect(p.said()).toEqual(
            expect.arrayContaining([
                said.listens,
                said.look,
                said.help,
                said.photos,
            ]),
        );
        expect(p.run.game.stage).toBe('chase');
        for (let i = 0; i < ROUTE.length; i++) pass(p, true);
        p.wait(6);
        for (const { answer } of asks) {
            p.reach('box', 'box', CART_END);
            p.use();
            p.run.answer(answer);
            p.wait(4);
        }
        p.wait(20);
        expect(p.run.done).toBe(true);
    });
    it.each(['minh', 'linh', 'top', 'chase', 'why', 'know', 'end'] as const)(
        'goes on after a reload at “%s”',
        (stage) => {
            const p = play({ stage });
            p.wait(1);
            expect(p.run.game.stage).toBe(stage);
            p.wait(40);
            if (stage === 'top') expect(p.run.game.stage).toBe('chase');
            if (stage === 'end') expect(p.run.done).toBe(true);
            if (stage === 'why' || stage === 'know') {
                p.reach('box', 'box', CART_END);
            }
        },
    );
});
