/** How far you are in chapter 2. */
import { createStore } from '../../../../street/logic/save';
import type { Saved } from '../../place/desk';

/**
 * At the door; the three patients; the blanket; the back door; the sheep; Ms. Yen's paper.
 */
export type Stage =
    'door' | 'care' | 'blanket' | 'back' | 'herd' | 'note' | 'done';
export type Game = Saved & {
    stage: Stage;
    /** Right things that were brought: then only the advice is missing. */
    given: readonly string[];
    /** The blanket lies on the boards. */
    covered: boolean;
    /** Sheep in the garden. */
    out: number;
};
export const fresh = (): Game => ({
    v: 1,
    stage: 'door',
    solved: [],
    missed: {},
    time: 0,
    given: [],
    covered: false,
    out: 0,
});
export const store = createStore<Game>(fresh, 'rule-island/play-2');
