import { describe, expect, it } from 'vitest';
import { createRandom } from '@/features/town/engine/random';
import {
    differences,
    newStory,
    PARTS,
    RECIPES,
    tell,
    type Doubt,
    type Drink,
    type DrinkName,
    type Story,
    type StoryEvent,
} from '@/features/town/engine/story';

const names = Object.keys(RECIPES) as DrinkName[];
const seeds = Array.from({ length: 1_000 }, (_, seed) => seed);
const said = (more: object = {}): StoryEvent => ({
    type: 'said',
    answered: true,
    ...more,
});
const steps = (story: Story, ...events: StoryEvent[]) =>
    events.reduce(tell, story);
/** Goes on until Tom has ordered, always suggesting this drink. */
function ordered(seed: number, suggested?: DrinkName) {
    let story = tell(newStory(seed), { type: 'arrived' });
    while (story.step !== 'order') story = tell(story, said({ suggested }));
    return story;
}

it('always comes to an end, whatever you say', () => {
    const ends = new Set<string>();
    for (const seed of seeds) {
        const random = createRandom(seed + 5_000);
        const pick = <T>(list: readonly T[]) =>
            list[Math.floor(random(0, list.length))];
        let story = newStory(seed);
        let served = 0;
        for (let i = 0; i < 60 && story.step !== 'gone'; i++) {
            const { step } = story;
            const glass: Drink = {
                base: pick(PARTS.base),
                milk: pick(PARTS.milk),
                ice: pick(PARTS.ice),
            };
            const you = said({
                answered: random() < 0.5,
                suggested: random() < 0.5 ? pick(names) : undefined,
                topic: pick(['thanks', 'sorry', 'another'] as const),
            });
            if (step === 'wait') served++;
            story = tell(
                story,
                step === 'arrive'
                    ? { type: 'arrived' }
                    : step === 'order'
                      ? { type: 'spoken' }
                      : step === 'wait'
                        ? { type: 'served', glass }
                        : step === 'leave'
                          ? { type: 'out' }
                          : // In the end you give up on another glass.
                            step === 'taste' && served > 5
                            ? { type: 'silence' }
                            : you,
            );
        }
        expect(story.step).toBe('gone');
        ends.add(`${served > 1}`);
    }
    expect(ends.size).toBe(2);
});

it('moves on after two lines that answer nothing', () => {
    for (const seed of seeds.slice(0, 50)) {
        const mumble = said({ answered: false });
        const asked = tell(newStory(seed), { type: 'arrived' });
        const again = tell(asked, mumble);
        expect(again).toMatchObject({ step: 'ask', said: 1 });
        const doubt = tell(again, mumble);
        expect(doubt).toMatchObject({ step: 'waver', said: 0 });
        expect(tell(doubt, mumble)).toMatchObject({ step: 'waver', said: 1 });
        const next = steps(doubt, mumble, mumble);
        expect(next.step).toBe(doubt.doubts.length > 1 ? 'waver' : 'order');
        expect(next.said).toBe(0);
    }
});

it('orders what you suggested last, with exactly one thing changed', () => {
    const orders = new Set<string>();
    for (const seed of seeds)
        for (const name of names) {
            const { lean, order } = ordered(seed, name);
            expect(lean).toBe(name);
            expect(differences(RECIPES[name], order!)).toHaveLength(1);
            expect(order!.base).toBe(RECIPES[name].base);
            expect(PARTS.milk).toContain(order!.milk);
            expect(PARTS.ice).toContain(order!.ice);
            orders.add(JSON.stringify(order));
        }
    expect(orders.size).toBeGreaterThan(5);
});

it('makes up his own mind when you suggest nothing', () => {
    const leans = new Set(seeds.map((seed) => ordered(seed).lean));
    expect(leans.size).toBe(3);
});

it('changes his mind once or twice, never for the same reason', () => {
    const seen = new Set<Doubt>();
    const lengths = new Set<number>();
    for (const seed of seeds) {
        const { doubts } = newStory(seed);
        expect(new Set(doubts).size).toBe(doubts.length);
        doubts.forEach((doubt) => seen.add(doubt));
        lengths.add(doubts.length);
    }
    expect([...lengths].sort()).toEqual([1, 2]);
    expect([...seen].sort()).toEqual(['cold', 'other', 'strong', 'sweet']);
});

it('changes the thing he was worried about', () => {
    const last = (doubt: Doubt) =>
        seeds.filter((seed) => newStory(seed).doubts.at(-1) === doubt);
    for (const seed of last('cold'))
        expect(ordered(seed, 'tea').order!.ice).toBe(false);
    for (const seed of last('strong'))
        expect(ordered(seed, 'iced').order!.milk).toBe('lots');
    for (const seed of last('sweet'))
        expect(ordered(seed, 'bacXiu').order!.milk).toBe('little');
});

it('leans towards another drink when that one looks better', () => {
    const seed = seeds.find((seed) => newStory(seed).doubts[0] === 'other')!;
    for (const suggested of names) {
        const asked = tell(newStory(seed), { type: 'arrived' });
        const story = tell(asked, said({ suggested }));
        expect(story.doubts[0]).toBe('other');
        expect(story.lean).not.toBe(suggested);
    }
});

describe('the glass', () => {
    const waiting = tell(ordered(3, 'bacXiu'), { type: 'spoken' });
    const wrong: Drink = { base: 'tea', milk: 'none', ice: false };

    it('is compared part by part', () => {
        const order: Drink = { base: 'coffee', milk: 'lots', ice: false };
        expect(differences(order, order)).toEqual([]);
        expect(differences(order, wrong)).toEqual(['base', 'milk']);
        expect(differences(order, { ...order, ice: true })).toEqual(['ice']);
    });

    it('can be swapped for another one of the same order', () => {
        const tasted = tell(waiting, { type: 'served', glass: wrong });
        expect(tasted).toMatchObject({ step: 'taste', glass: wrong });
        const again = tell(tasted, said({ topic: 'another' }));
        expect(again).toMatchObject({ step: 'wait', glass: undefined });
        expect(again.order).toEqual(waiting.order);
    });

    it('goes with him, whatever is in it', () => {
        const tasted = tell(waiting, { type: 'served', glass: wrong });
        for (const event of [
            said({ topic: 'sorry' }),
            said({ answered: false }),
            { type: 'silence' } as const,
        ])
            expect(tell(tasted, event)).toMatchObject({
                step: 'leave',
                glass: wrong,
            });
    });

    it('is waited for, however much you talk', () => {
        let story = waiting;
        for (let i = 0; i < 9; i++) story = tell(story, said());
        expect(story).toMatchObject({ step: 'wait', said: 9 });
    });
});

it('lets him go when nobody is there, but not twice', () => {
    const story = tell(newStory(1), { type: 'arrived' });
    const left = tell(story, { type: 'away' });
    expect(left.step).toBe('leave');
    expect(left.glass).toBeUndefined();
    expect(tell(left, { type: 'away' })).toBe(left);
});

it('ignores what means nothing now', () => {
    const story = newStory(1);
    for (const event of [
        said(),
        { type: 'spoken' },
        { type: 'silence' },
        { type: 'out' },
        { type: 'served', glass: RECIPES.tea },
    ] as StoryEvent[])
        expect(tell(story, event)).toBe(story);
    const gone = steps(story, { type: 'away' }, { type: 'out' });
    expect(gone.step).toBe('gone');
    for (const type of ['arrived', 'away', 'out'] as const)
        expect(tell(gone, { type })).toBe(gone);
});
