/** How far you are against Scribble. This is what is saved. */
import { createStore } from '../../../../street/logic/save';

export const SHIELDS = 3;
export const PIECES = 8;
export type Game = {
    v: 1;
    /** 1 to 3 with planes, 4 the report, 5 after it. */
    round: number;
    /** Questions, slabs or lines of this round that are done. */
    turn: number;
    /** What was wrong already, for this question. */
    tried: number[];
    /** Papers you have caught in round 3, and those that flew away. */
    got: number[];
    gone: number[];
    shields: number;
    /** All shields are gone: so many exercises are done. */
    drill?: number;
    /** What happens after the report. See `engine/run.ts`. */
    end: number;
    /** How often something went wrong: `1-0` is the first question of round 1. */
    missed: Record<string, number>;
    time: number;
    done: boolean;
};
export const fresh = (): Game => ({
    v: 1,
    round: 1,
    turn: 0,
    tried: [],
    got: [],
    gone: [],
    shields: SHIELDS,
    end: 0,
    missed: {},
    time: 0,
    done: false,
});
export const store = createStore(fresh, 'tomorrow-station/boss');
export const restart = () => store.save(fresh());
