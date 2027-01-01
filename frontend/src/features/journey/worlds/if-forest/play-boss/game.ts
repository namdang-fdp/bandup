import { createStore } from '../../../street/logic/save';
import type { Saved } from '../kit/hand';
import type { Round, TopicId } from './talk';

export const SHIELDS = 3;
export type Game = Saved & {
    met: boolean;
    round: Round;
    /** What is done in this round. */
    step: number;
    shields: number;
    topic?: TopicId;
    /** All shields are gone: three exercises come first. */
    lost: boolean;
    /** The story is told, and the flower opens. */
    open: boolean;
    end: boolean;
};
export const fresh = (): Game => ({
    v: 1,
    missed: {},
    time: 0,
    met: false,
    round: 1,
    step: 0,
    shields: SHIELDS,
    lost: false,
    open: false,
    end: false,
});
export const store = createStore(fresh, 'if-forest/boss');
/** How many things are to be done in each round. */
export const STEPS: Record<Round, number> = { 1: 3, 2: 2, 3: 2, 4: 5 };
