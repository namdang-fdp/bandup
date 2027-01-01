/** How far you are in chapter 4. */
import { createStore } from '../../../../street/logic/save';
import type { Saved } from '../../place/desk';

export type Stage = 'floor' | 'top' | 'tapes' | 'end' | 'done';
export type Game = Saved & {
    stage: Stage;
    /** 0 to 3, while you are on the way up. */
    floor: number;
    /** What is to be done on this floor is done: the way up is free. */
    open: boolean;
    /** Tapes that are understood. */
    tapes: number;
};
export const fresh = (): Game => ({
    v: 1,
    stage: 'floor',
    solved: [],
    missed: {},
    time: 0,
    floor: 0,
    open: false,
    tapes: 0,
});
export const store = createStore<Game>(fresh, 'rule-island/play-4');
