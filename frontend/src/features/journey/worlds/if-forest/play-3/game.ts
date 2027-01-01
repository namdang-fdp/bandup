import { createStore } from '../../../street/logic/save';
import type { Saved } from '../kit/hand';
import type { ClueId, LinkId, SorryId } from './talk';

export type Game = Saved & {
    found: ClueId[];
    /** Pip has the honey. */
    honey: boolean;
    sorry: SorryId[];
    nuts: number;
    /** What has not saved the bridge. */
    tried: LinkId[];
    /** The right sentence is said: the way into last night is open. */
    open: boolean;
    /** How often water has reached the fire. */
    doused: number;
    end: boolean;
};
export const fresh = (): Game => ({
    v: 1,
    missed: {},
    time: 0,
    found: [],
    honey: false,
    sorry: [],
    nuts: 0,
    tried: [],
    open: false,
    doused: 0,
    end: false,
});
export const store = createStore(fresh, 'if-forest/play-3');

/** Seconds in last night. */
export const MINUTE = 60;
export const POURS = 3;
