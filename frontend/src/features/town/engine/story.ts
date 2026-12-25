import { createRandom } from './random';

/*
 * What happens when Tom comes to the café: events go in, the next state comes out.
 * It knows no words, no clock and no Three.js, so whoever gives Tom his words can be swapped.
 */

export type Drink = {
    base: 'coffee' | 'tea';
    milk: 'none' | 'little' | 'lots';
    ice: boolean;
};
/** The three on the menu board. */
export type DrinkName = 'iced' | 'bacXiu' | 'tea';

export const RECIPES: Record<DrinkName, Drink> = {
    iced: { base: 'coffee', milk: 'little', ice: true },
    bacXiu: { base: 'coffee', milk: 'lots', ice: true },
    tea: { base: 'tea', milk: 'none', ice: true },
};

/** What can go into a glass, in the order it goes in. */
export const PARTS = {
    base: ['coffee', 'tea'],
    milk: ['none', 'little', 'lots'],
    ice: [true, false],
} as const satisfies { [K in keyof Drink]: readonly Drink[K][] };

/** Why he hesitates: `other` means another drink suddenly looks better. */
export type Doubt = 'strong' | 'sweet' | 'cold' | 'other';

export type Step =
    'arrive' | 'ask' | 'waver' | 'order' | 'wait' | 'taste' | 'leave' | 'gone';

/** What you talked about, where that changes what comes next. */
export type Topic = 'order' | 'soon' | 'chat' | 'thanks' | 'sorry' | 'another';

export type Story = {
    seed: number;
    step: Step;
    /** How many things you have said in this step. */
    said: number;
    /** The last of them. */
    heard?: Topic;
    /** The drink he would take now. */
    lean: DrinkName;
    /** The first one is on his mind, the others are still to come. */
    doubts: readonly Doubt[];
    /** Settles what is left to chance, from 0 to 1. */
    whim: number;
    order?: Drink;
    /** In his hand. */
    glass?: Drink;
};

export type StoryEvent =
    /** At the till; done ordering; no word from you; nobody there; through the door. */
    | { type: 'arrived' | 'spoken' | 'silence' | 'away' | 'out' }
    | {
          type: 'said';
          /** Whether it answers what he asked. */
          answered: boolean;
          suggested?: DrinkName;
          topic?: Topic;
      }
    | { type: 'served'; glass: Drink };

/** So many of your lines and he goes on, whatever you said. */
const PATIENCE = 2;

const names = Object.keys(RECIPES) as DrinkName[];
const pick = <T>(list: readonly T[], whim: number) =>
    list[Math.floor(whim * list.length)];

export function newStory(seed: number): Story {
    const random = createRandom(seed);
    const left: Doubt[] = ['strong', 'sweet', 'cold', 'other'];
    const doubts = Array.from(
        { length: random() < 0.5 ? 1 : 2 },
        () => left.splice(Math.floor(random(0, left.length)), 1)[0],
    );
    const lean = pick(names, random());
    return { seed, step: 'arrive', said: 0, lean, doubts, whim: random() };
}

/** The drink he leans to, with the one thing he just changed his mind about. */
function decide({ lean, doubts, whim }: Story): Drink {
    const drink = RECIPES[lean];
    const milk = PARTS.milk.indexOf(drink.milk);
    const more = PARTS.milk[milk + 1];
    const less = PARTS.milk[milk - 1];
    const changes: { [K in Doubt]?: Drink } = {
        ...(more && { strong: { ...drink, milk: more } }),
        ...(less && { sweet: { ...drink, milk: less } }),
        cold: { ...drink, ice: false },
    };
    return changes[doubts[0]] ?? pick(Object.values(changes), whim);
}

/** What happens next. An event that means nothing now changes nothing. */
export function tell(story: Story, event: StoryEvent): Story {
    const { step, said, doubts, whim } = story;
    const go = (step: Step, more: Partial<Story> = {}): Story => ({
        ...story,
        step,
        said: 0,
        heard: undefined,
        ...more,
    });
    /** On to his next doubt, or to his order when there is none left. */
    const waver = (
        lean: DrinkName,
        doubts: readonly Doubt[],
        order: () => Drink,
    ) => {
        if (!doubts.length) return go('order', { lean, order: order() });
        const others = names.filter((name) => name !== lean);
        return go('waver', {
            doubts,
            lean: doubts[0] === 'other' ? pick(others, whim) : lean,
        });
    };

    switch (event.type) {
        case 'arrived':
            return step === 'arrive' ? go('ask') : story;
        case 'spoken':
            return step === 'order' ? go('wait') : story;
        case 'served':
            return step === 'wait'
                ? go('taste', { glass: event.glass })
                : story;
        case 'silence':
            return step === 'taste' ? go('leave') : story;
        case 'away':
            return ['taste', 'leave', 'gone'].includes(step)
                ? story
                : go('leave');
        case 'out':
            return step === 'leave' ? go('gone') : story;
        case 'said': {
            const { answered, suggested, topic } = event;
            const lean = suggested ?? story.lean;
            const heard = { ...story, lean, said: said + 1, heard: topic };
            const enough = answered || heard.said >= PATIENCE;
            if (step === 'wait') return heard;
            if (step === 'taste')
                return topic === 'another'
                    ? go('wait', { glass: undefined })
                    : go('leave', { heard: topic });
            if (step !== 'ask' && step !== 'waver') return story;
            if (!enough) return heard;
            return waver(lean, step === 'ask' ? doubts : doubts.slice(1), () =>
                decide(heard),
            );
        }
    }
}

/** What is not as he ordered it. */
export const differences = (order: Drink, glass: Drink) =>
    (Object.keys(PARTS) as (keyof Drink)[]).filter(
        (part) => order[part] !== glass[part],
    );
