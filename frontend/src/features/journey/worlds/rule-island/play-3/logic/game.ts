/** How far you are in chapter 3. */
import { createStore } from '../../../../street/logic/save';
import type { Saved } from '../../place/desk';
import type { OrderId } from '../data/talk';

/** The team; Bu to the wall; Bao over the wall and the mud; Bu back; Bao to the flag. */
export type Stage =
    'team' | 'first' | 'bao' | 'second' | 'flag' | 'won' | 'done';
export type Game = Saved & {
    stage: Stage;
    /** Parts of the track that have a runner. */
    legs: number;
    /** Orders that went wrong in this race. */
    wrong: readonly OrderId[];
    /** Changes what stands where on the way back. */
    round: number;
};
export const fresh = (): Game => ({
    v: 1,
    stage: 'team',
    solved: [],
    missed: {},
    time: 0,
    legs: 0,
    wrong: [],
    round: 0,
});
export const store = createStore<Game>(fresh, 'rule-island/play-3');
/** Five of six right is enough, and one may go wrong in the half you run again. */
export const MAY = 1;
/** What stands in the two places on the way back. */
export const order = (
    round: number,
): readonly ['ropes' | 'belt', 'ropes' | 'belt'] =>
    round % 2 ? ['belt', 'ropes'] : ['ropes', 'belt'];
