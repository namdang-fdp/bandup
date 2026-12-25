import { describe, expect, it } from 'vitest';
import { createPlayer, stepPlayer } from '@/features/town/engine/player';
import { createRandom } from '@/features/town/engine/random';
import { PARTS, RECIPES, type Drink } from '@/features/town/engine/story';
import { createVisit, type Visit } from '@/features/town/engine/visit';
import { BODY, collide } from '@/features/town/engine/walk';
import { cafe } from '@/features/town/maps/cafe';

const bar = cafe.bar!;
const FRAME = 1 / 30;
type You = Parameters<Visit['step']>[1];
const at = ([x, z]: readonly [number, number], seated = false): You => ({
    x,
    z,
    seated,
});
const work = at([-4.2, bar.brew[1]]);
const brew = at(bar.brew);
const serve = at(bar.serve);
const far = at([-13, -21]);

/** Lets time pass until something is true, and fails when it never is. */
function until(visit: Visit, you: You, done: () => boolean, limit = 60) {
    for (let t = 0; t < limit; t += FRAME) {
        if (done()) return t;
        visit.step(FRAME, you, false);
    }
    throw new Error(`Still waiting: ${JSON.stringify(visit.talk)}`);
}
function wait(visit: Visit, seconds: number, you: You) {
    for (let t = 0; t < seconds; t += FRAME) visit.step(FRAME, you, false);
}
const press = (visit: Visit, you: You) => visit.step(FRAME, you, true);
/** Reads the answers first, like people do. */
function say(visit: Visit, index: number, you: You = work) {
    until(visit, you, () => !!visit.talk.replies);
    wait(visit, 0.5, you);
    visit.choose(index);
    visit.step(FRAME, you, false);
}
/** From an empty café to Tom waiting for his drink. */
function ordered(seed: number, calm = false) {
    const visit = createVisit(bar, seed, calm);
    until(visit, work, () => !!visit.talk.replies);
    while (!visit.order) say(visit, seed % 3);
    until(visit, work, () => visit.talk.offer === 'toBrew');
    return visit;
}
function mix(visit: Visit, drink: Drink) {
    press(visit, brew);
    for (const part of Object.keys(PARTS) as (keyof Drink)[]) {
        expect(visit.talk.brewing).toBe(part);
        const options: readonly unknown[] = PARTS[part];
        visit.choose(options.indexOf(drink[part]));
        visit.step(FRAME, brew, false);
    }
    expect(visit.carried).toEqual(drink);
}
function handOver(visit: Visit) {
    until(visit, serve, () => visit.talk.offer === 'serve');
    press(visit, serve);
    expect(visit.carried).toBeUndefined();
}
const other = (drink: Drink): Drink => ({
    base: drink.base === 'tea' ? 'coffee' : 'tea',
    milk: drink.milk === 'none' ? 'lots' : 'none',
    ice: !drink.ice,
});

describe('a whole visit', () => {
    it('ends well for every seed, and never touches a wall', () => {
        for (let seed = 0; seed < 60; seed++) {
            const visit = createVisit(bar, seed);
            const step = visit.step;
            let inside = 0;
            visit.step = (...now) => {
                step(...now);
                const { tom } = visit;
                if (!tom || tom.z > bar.entry[1]) return;
                inside++;
                const [x, z] = collide(cafe, tom.x, tom.z);
                expect(Math.hypot(x - tom.x, z - tom.z)).toBeLessThan(1e-6);
            };
            until(visit, work, () => !!visit.talk.replies);
            while (!visit.order) say(visit, seed % 3);
            mixWhenReady(visit, visit.order);
            handOver(visit);
            until(visit, serve, () => !!visit.talk.replies);
            expect(visit.talk.line).toMatch(/asked for|ordered|wanted/);
            say(visit, 0, serve);
            until(visit, serve, () => !visit.tom);
            expect(inside).toBeGreaterThan(300);
        }
    });

    it('can take a wrong glass and a second one', () => {
        const visit = ordered(5);
        const order = visit.order!;
        mix(visit, other(order));
        handOver(visit);
        until(visit, serve, () => !!visit.talk.replies);
        expect(visit.tom!.glass).toEqual(other(order));
        expect(visit.talk.line).toContain('I asked for');
        // Sorry, another one, or a joke
        say(visit, 1, serve);
        expect(visit.tom!.glass).toBeUndefined();
        mix(visit, order);
        handOver(visit);
        until(visit, serve, () => !!visit.talk.replies);
        expect(visit.talk.line).toMatch(/asked for|ordered|wanted/);
        expect(visit.order).toEqual(order);
    });

    it('is another one the next time', () => {
        const visit = ordered(1);
        const first = visit.talk.yours;
        leaveAlone(visit);
        expect(visit.tom).toBeUndefined();
        // Once for each time you come in
        wait(visit, 60, work);
        expect(visit.tom).toBeUndefined();
        wait(visit, 1, undefined);
        until(visit, work, () => !!visit.talk.replies);
        expect(visit.order).toBeUndefined();
        expect(visit.talk.yours).toBeUndefined();
        expect(first).not.toBe(visit.talk.line);
    });
});

function mixWhenReady(visit: Visit, drink: Drink) {
    until(visit, brew, () => visit.talk.offer === 'brew');
    mix(visit, drink);
}
function leaveAlone(visit: Visit) {
    wait(visit, 181, far);
    until(visit, far, () => !visit.tom);
}

describe('coming and going', () => {
    it('begins ten seconds after you first stand behind the counter', () => {
        const visit = createVisit(bar, 1);
        wait(visit, 60, far);
        expect(visit.tom).toBeUndefined();
        wait(visit, 1, work);
        // Then you may look around
        const t = until(visit, far, () => !!visit.tom);
        expect(t).toBeGreaterThan(8);
        expect(t).toBeLessThan(10);
    });

    it('starts over when you go out before he is there', () => {
        const visit = createVisit(bar, 1);
        wait(visit, 5, work);
        wait(visit, 20, undefined);
        wait(visit, 9, far);
        expect(visit.tom).toBeUndefined();
        expect(until(visit, work, () => !!visit.tom)).toBeGreaterThan(9);
    });

    it('waits three minutes for you, indoors or out', () => {
        for (const away of [far, undefined]) {
            const visit = ordered(2);
            wait(visit, 170, away);
            wait(visit, 1, work);
            expect(visit.order).toBeDefined();
            wait(visit, 170, away);
            expect(visit.tom).toBeDefined();
            until(visit, away, () => !visit.tom, 30);
        }
    });

    it('says so when he gives up, and leaves without a glass', () => {
        const visit = ordered(2);
        wait(visit, 179, far);
        until(visit, far, () => !!visit.talk.line, 5);
        expect(visit.talk.line).toMatch(/nobody|busy|walk/);
        expect(visit.tom!.glass).toBeUndefined();
    });

    it('does not mind a tab that was hidden for ten minutes', () => {
        const visit = ordered(2);
        visit.step(600, far, false);
        wait(visit, 5, far);
        expect(visit.tom).toBeDefined();
        expect(visit.order).toBeDefined();
    });

    it('goes after twenty quiet seconds with his drink', () => {
        const visit = ordered(3);
        mix(visit, visit.order!);
        handOver(visit);
        until(visit, serve, () => !!visit.talk.replies);
        wait(visit, 19, serve);
        expect(visit.talk.replies).toBeDefined();
        until(visit, serve, () => !visit.talk.replies, 2);
        until(visit, serve, () => !visit.tom);
    });
});

describe('you in his way', () => {
    /** Where he walks on his whole visit, one spot for every 40 cm. */
    function route() {
        const visit = createVisit(bar, 1);
        const spots: [number, number][] = [];
        const note = (you: You) => {
            visit.step(FRAME, you, false);
            const { tom } = visit;
            const last = spots.at(-1);
            if (
                tom &&
                tom.z < bar.entry[1] + 0.4 &&
                !(last && Math.hypot(tom.x - last[0], tom.z - last[1]) < 0.4)
            )
                spots.push([tom.x, tom.z]);
        };
        for (let i = 0; i < 6000 && !visit.order; i++) {
            if (visit.talk.replies) visit.choose(0);
            note(work);
        }
        for (let t = 0; t < 220; t += FRAME) note(far);
        expect(visit.tom).toBeUndefined();
        return spots;
    }
    const spots = route();

    it('covers the way in, along the counter, and out', () => {
        expect(spots.length).toBeGreaterThan(40);
        for (const goal of [bar.till, bar.pickup, bar.entry])
            expect(
                Math.min(
                    ...spots.map(([x, z]) =>
                        Math.hypot(x - goal[0], z - goal[1]),
                    ),
                ),
            ).toBeLessThan(0.45);
    });

    it('stops him, and he goes on once you step aside', () => {
        for (const spot of spots) {
            const visit = createVisit(bar, 1);
            wait(visit, 0.1, work);
            let nearest = Infinity;
            // Long enough to come in and stand before you
            for (let t = 0; t < 25; t += FRAME) {
                visit.step(FRAME, at(spot), false);
                const { tom } = visit;
                if (tom)
                    nearest = Math.min(
                        nearest,
                        Math.hypot(tom.x - spot[0], tom.z - spot[1]),
                    );
            }
            // Any nearer and you would push each other.
            expect(nearest).toBeGreaterThan(BODY * 2);
            until(visit, work, () => !!visit.talk.replies, 15);
        }
    });

    it('keeps him from his place at the counter, but not for good', () => {
        const visit = createVisit(bar, 4);
        until(visit, work, () => !!visit.talk.replies);
        while (!visit.order) say(visit, 0);
        wait(visit, 30, at(bar.pickup));
        expect(visit.talk.offer).toBe('toBrew');
        mix(visit, visit.order!);
        handOver(visit);
    });
});

it('never pushes you into a wall, or through one', () => {
    for (let seed = 0; seed < 8; seed++) {
        const random = createRandom(seed);
        const visit = createVisit(bar, seed);
        const me = { ...createPlayer(cafe), x: -4.2, z: bar.brew[1] };
        const input = { x: 0, z: 0, run: false, jump: false, use: false };
        let nearest = Infinity;
        for (let i = 0; i < 60 * 120; i++) {
            const { tom } = visit;
            // Half the time straight at him, or anywhere
            if (i % 20 === 0) {
                const [dx, dz] =
                    tom && random() < 0.5
                        ? [tom.x - me.x, tom.z - me.z]
                        : [random(-1, 1), random(-1, 1)];
                Object.assign(input, { x: dx, z: dz, run: random() < 0.3 });
            }
            stepPlayer(me, input, 0, 1 / 60, visit.around(cafe));
            visit.choose(0);
            visit.step(1 / 60, { ...me, seated: false }, false);
            const [x, z] = collide(cafe, me.x, me.z);
            expect(Math.hypot(x - me.x, z - me.z)).toBeLessThan(0.05);
            expect(me.z).toBeLessThan(cafe.room!.z1);
            if (visit.tom)
                nearest = Math.min(
                    nearest,
                    Math.hypot(visit.tom.x - me.x, visit.tom.z - me.z),
                );
        }
        expect(nearest).toBeGreaterThan(BODY * 2 - 0.05);
        expect(nearest).toBeLessThan(1);
    }
});

describe('making a drink', () => {
    it('is offered only while he waits, and only at the machine', () => {
        const visit = createVisit(bar, 6);
        until(visit, brew, () => !!visit.tom);
        press(visit, brew);
        expect(visit.talk.brewing).toBeUndefined();
        expect(visit.talk.offer).toBeUndefined();
        const waiting = ordered(6);
        visit.step(FRAME, work, false);
        expect(waiting.talk.offer).toBe('toBrew');
        press(waiting, work);
        expect(waiting.talk.brewing).toBeUndefined();
        waiting.step(FRAME, brew, false);
        expect(waiting.talk.offer).toBe('brew');
    });

    it('starts over with E, or when you walk away', () => {
        const visit = ordered(6);
        press(visit, brew);
        visit.choose(0);
        visit.step(FRAME, brew, false);
        expect(visit.talk.brewing).toBe('milk');
        press(visit, brew);
        expect(visit.talk.brewing).toBeUndefined();
        press(visit, brew);
        expect(visit.talk.brewing).toBe('base');
        visit.step(FRAME, work, false);
        expect(visit.talk.brewing).toBeUndefined();
        // A full glass goes away when you begin a new one.
        mix(visit, RECIPES.tea);
        expect(visit.talk.offer).toBe('remake');
        press(visit, brew);
        expect(visit.carried).toBeUndefined();
        expect(visit.talk.brewing).toBe('base');
    });

    it('ignores a key that means nothing', () => {
        const visit = ordered(6);
        press(visit, brew);
        visit.choose(2);
        visit.step(FRAME, brew, false);
        expect(visit.talk.brewing).toBe('base');
    });

    it('is not for somebody who sits', () => {
        const visit = ordered(6);
        visit.step(FRAME, at(bar.brew, true), true);
        expect(visit.talk.brewing).toBeUndefined();
        expect(visit.talk.offer).toBeUndefined();
    });

    it('leaves nothing behind when he goes, or when you do', () => {
        const visit = ordered(6);
        mix(visit, RECIPES.tea);
        visit.step(FRAME, undefined, false);
        expect(visit.carried).toBeUndefined();
        expect(visit.talk).toEqual({ busy: false });
        mix(visit, RECIPES.tea);
        wait(visit, 182, far);
        expect(visit.carried).toBeUndefined();
        press(visit, brew);
        expect(visit.talk.brewing).toBeUndefined();
    });
});

describe('talking', () => {
    it('needs you to be near', () => {
        const visit = createVisit(bar, 1);
        until(visit, work, () => !!visit.talk.replies);
        visit.step(FRAME, far, false);
        expect(visit.talk.replies).toBeUndefined();
        expect(visit.talk.line).toBeDefined();
    });

    it('takes one answer for a key pressed twice', () => {
        // Two doubts, so there is something to skip
        const visit = createVisit(bar, 1);
        say(visit, 0);
        const first = visit.talk.line;
        for (let i = 0; i < 6; i++) {
            visit.choose(0);
            visit.step(FRAME, work, false);
        }
        expect(visit.talk.line).toBe(first);
        say(visit, 0);
        expect(visit.talk.line).not.toBe(first);
    });

    it('shows his order for a while, and again when you ask', () => {
        const visit = ordered(1);
        expect(visit.talk.line).toBeUndefined();
        // He walks along the counter first. The first answer asks again.
        wait(visit, 6, work);
        say(visit, 0, at([-8, bar.brew[1]]));
        expect(visit.talk.line).toMatch(/milk/);
        expect(visit.talk.yours).toBeDefined();
        wait(visit, 10, work);
        expect(visit.talk.line).toBeUndefined();
        expect(visit.talk.yours).toBeUndefined();
    });

    it('takes the number keys while he is there and you are at work', () => {
        const visit = createVisit(bar, 1);
        wait(visit, 5, work);
        expect(visit.talk.busy).toBe(false);
        until(visit, work, () => !!visit.tom);
        wait(visit, 0.1, work);
        expect(visit.talk.busy).toBe(true);
        visit.step(FRAME, far, false);
        expect(visit.talk.busy).toBe(false);
    });

    it('changes what the page shows only when something changed', () => {
        const visit = ordered(1);
        wait(visit, 6, work);
        const { talk } = visit;
        wait(visit, 2, work);
        expect(visit.talk).toBe(talk);
    });
});

describe('less motion', () => {
    it('lets him appear where he is needed', () => {
        const visit = createVisit(bar, 1, true);
        const seen = new Set<string>();
        const step = visit.step;
        visit.step = (...now) => {
            step(...now);
            const { tom } = visit;
            if (tom) seen.add(`${tom.x},${tom.z},${tom.pace},${tom.turn}`);
        };
        until(visit, work, () => !!visit.talk.replies);
        while (!visit.order) say(visit, 0);
        mixWhenReady(visit, visit.order);
        handOver(visit);
        say(visit, 0, serve);
        // Long enough to read his goodbye
        expect(until(visit, serve, () => !visit.tom)).toBeGreaterThan(2.5);
        expect([...seen]).toEqual([`${bar.till},0,0`, `${bar.pickup},0,0`]);
    });

    it('does not put him where you stand', () => {
        const visit = createVisit(bar, 1, true);
        wait(visit, 0.1, work);
        wait(visit, 20, at(bar.till));
        expect(visit.tom).toBeUndefined();
        until(visit, work, () => !!visit.tom, 1);
    });
});
