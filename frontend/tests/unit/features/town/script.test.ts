import { describe, expect, it } from 'vitest';
import { repliesTo, tomSays } from '@/features/town/engine/script';
import {
    newStory,
    PARTS,
    tell,
    type Drink,
    type Story,
    type Topic,
} from '@/features/town/engine/story';

const seeds = Array.from({ length: 300 }, (_, seed) => seed);
const drinks = PARTS.base.flatMap((base) =>
    PARTS.milk.flatMap((milk) =>
        PARTS.ice.map((ice): Drink => ({ base, milk, ice })),
    ),
);

/** Every moment of one visit, by name. `glass` is what you hand him. */
function visit(seed: number, glass?: Drink) {
    const moments: Record<string, Story> = {};
    let story = newStory(seed);
    moments.arrive = story;
    story = moments.ask = tell(story, { type: 'arrived' });
    const answer = () =>
        (story = tell(story, { type: 'said', ...repliesTo(story)[0] }));
    answer();
    while (story.step === 'waver') {
        moments[`waver ${story.doubts[0]}`] = story;
        answer();
    }
    moments.order = story;
    story = moments.wait = tell(story, { type: 'spoken' });
    for (const topic of ['order', 'soon', 'chat'] as Topic[])
        moments[`wait ${topic}`] = tell(story, {
            type: 'said',
            answered: true,
            topic,
        });
    moments.nobody = tell(story, { type: 'away' });
    story = tell(story, { type: 'served', glass: glass ?? story.order! });
    moments.taste = story;
    moments.quiet = tell(story, { type: 'silence' });
    for (const topic of ['thanks', 'sorry'] as Topic[])
        moments[topic] = tell(story, { type: 'said', answered: true, topic });
    return moments;
}
const wrong = ({ order }: Story): Drink => ({
    base: order!.base === 'tea' ? 'coffee' : 'tea',
    milk: order!.milk === 'none' ? 'lots' : 'none',
    ice: !order!.ice,
});

it('has at least three lines for every moment', () => {
    const lines: Record<string, Set<string>> = {};
    for (const seed of seeds)
        for (const [moment, story] of Object.entries(visit(seed)))
            if (moment !== 'wait')
                (lines[moment] ??= new Set()).add(tomSays(story)!);
    expect(Object.keys(lines)).toHaveLength(15);
    for (const [moment, { size }] of Object.entries(lines))
        expect(size, moment).toBeGreaterThanOrEqual(3);
});

it('never says the same thing two visits in a row', () => {
    for (const seed of seeds) {
        const [now, next] = [visit(seed), visit(seed + 1)];
        for (const moment of Object.keys(now)) {
            if (moment === 'wait' || !next[moment]) continue;
            expect(tomSays(now[moment]), moment).not.toBe(
                tomSays(next[moment]),
            );
        }
    }
});

it('does not repeat himself when you ask again', () => {
    const { wait } = visit(4);
    const ask = (story: Story) =>
        tell(story, { type: 'said', answered: true, topic: 'order' });
    const once = ask(wait);
    expect(tomSays(once)).not.toBe(tomSays(ask(once)));
});

it('keeps quiet until you talk to him while he waits', () => {
    expect(tomSays(visit(1).wait)).toBeUndefined();
});

describe('your answers', () => {
    it('are three different ones, or none', () => {
        for (const seed of seeds)
            for (const [moment, story] of Object.entries(visit(seed))) {
                const texts = repliesTo(story).map(({ text }) => text);
                const talks = /^(ask|waver|wait|taste)/.test(moment);
                expect(texts, moment).toHaveLength(talks ? 3 : 0);
                expect(new Set(texts).size).toBe(texts.length);
            }
    });

    it('suggest a drink each, not always in the same place', () => {
        const first = new Set<string>();
        for (const seed of seeds)
            for (const [moment, story] of Object.entries(visit(seed))) {
                if (!/^(ask|waver)/.test(moment)) continue;
                const drinks = repliesTo(story).map((r) => r.suggested!);
                expect([...drinks].sort()).toEqual(['bacXiu', 'iced', 'tea']);
                first.add(drinks[0]);
            }
        expect(first.size).toBe(3);
    });

    it('offer another glass only when this one is wrong', () => {
        const topics = (story: Story) => repliesTo(story).map((r) => r.topic);
        for (const seed of seeds.slice(0, 20)) {
            expect(topics(visit(seed).taste)).toEqual(Array(3).fill('thanks'));
            const glass = wrong(visit(seed).order);
            expect(topics(visit(seed, glass).taste).sort()).toEqual([
                'another',
                'sorry',
                'thanks',
            ]);
        }
    });
});

/** What a sentence says about a drink. */
const told = (line: string) => ({
    base: /\btea\b/.test(line)
        ? 'tea'
        : /\b(coffee|bạc xỉu)/.test(line)
          ? 'coffee'
          : undefined,
    milk: /\bno milk/.test(line)
        ? 'none'
        : /a little milk/.test(line)
          ? 'little'
          : /lots of milk/.test(line)
            ? 'lots'
            : undefined,
    ice: /\bno ice/.test(line) ? false : /\bice\b/i.test(line) || undefined,
});

it('says drink, milk and ice when he orders, and whenever you ask', () => {
    for (const seed of seeds) {
        const { order, ...rest } = visit(seed);
        expect(told(tomSays(order)!)).toEqual(order.order);
        expect(told(tomSays(rest['wait order'])!)).toEqual(order.order);
    }
});

it('gives his order away nowhere else', () => {
    for (const seed of seeds) {
        const moments = visit(seed);
        for (const moment of ['wait soon', 'wait chat', 'nobody'])
            expect(told(tomSays(moments[moment])!)).toEqual({});
    }
});

it('names every part of the glass that is not as ordered, and no other', () => {
    const { order } = visit(7);
    const says = {
        base: /This is (tea|coffee), and I asked for (tea|coffee)/,
        milk: /milk/,
        ice: /\bice\b/,
    };
    for (const wanted of drinks)
        for (const glass of drinks) {
            const line = tomSays({
                ...order,
                step: 'taste',
                order: wanted,
                glass,
            })!;
            const right = JSON.stringify(wanted) === JSON.stringify(glass);
            if (right) {
                expect(line).toMatch(/asked for|ordered|wanted/);
                continue;
            }
            for (const part of ['base', 'milk', 'ice'] as const)
                expect(says[part].test(line), `${part}: ${line}`).toBe(
                    wanted[part] !== glass[part],
                );
        }
});

it('fits under his feet', () => {
    for (const seed of seeds)
        for (const glass of [undefined, wrong(visit(seed).order)])
            for (const story of Object.values(visit(seed, glass))) {
                const lines = [
                    tomSays(story) ?? '',
                    ...repliesTo(story).map(({ text }) => text),
                ];
                for (const line of lines) {
                    expect(line.length).toBeLessThanOrEqual(200);
                    expect(line).not.toMatch(/[{}]|undefined/);
                }
            }
});
