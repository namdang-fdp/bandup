import { createStore } from '../../../street/logic/save';
import type { Saved } from '../kit/hand';

export type Game = Saved & {
    /** Ms. Lam has explained, and you have read the board. */
    met: boolean;
    read: boolean;
    /** How many places of the tunnel you have passed. */
    cave: number;
    out: boolean;
    gate: boolean;
    bees: boolean;
    /** How many sentences you have said at the stream. */
    built: number;
    /** Rows of stones behind you. At 4 you are over. */
    row: number;
    duy: boolean;
    end: boolean;
};
export const fresh = (): Game => ({
    v: 1,
    missed: {},
    time: 0,
    met: false,
    read: false,
    cave: 0,
    out: false,
    gate: false,
    bees: false,
    built: 0,
    row: 0,
    duy: false,
    end: false,
});
export const store = createStore(fresh, 'if-forest/play-1');

/** The one stone in each row that holds you: 0 left, 1 in the middle, 2 right. */
export const SAFE = [2, 1, 2];
/** In the last row the middle one is under water. */
export const FLOODED = { row: 2, stone: 1 };
/** Seconds until the water has covered the stones. */
export const FLOOD = 40;
