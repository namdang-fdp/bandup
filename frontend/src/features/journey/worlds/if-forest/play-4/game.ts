import { createStore } from '../../../street/logic/save';
import type { Saved } from '../kit/hand';
import type { WayId } from './talk';

export type Game = Saved & {
    /** Whose sentence you have heard, by the way it is about. */
    heard: WayId[];
    /** Ways that Pip has not taken. */
    out: WayId[];
    /** You are in the burrow, and after him. */
    runs: boolean;
    /** Forks behind you. */
    fork: number;
    /** You stand at the rift. */
    rift: boolean;
    /** Sentences that have become planks. */
    talked: number;
    end: boolean;
};
export const fresh = (): Game => ({
    v: 1,
    missed: {},
    time: 0,
    heard: [],
    out: [],
    runs: false,
    fork: 0,
    rift: false,
    talked: 0,
    end: false,
});
export const store = createStore(fresh, 'if-forest/play-4');

/** Planks for every sentence, and how many you need. */
export const PLANKS = 2;
export const TALKS = 4;
/** Seconds without a word before a plank fades. */
export const SILENCE = 8;
