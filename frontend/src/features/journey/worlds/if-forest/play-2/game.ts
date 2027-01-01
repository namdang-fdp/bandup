import { createStore } from '../../../street/logic/save';
import type { Saved } from '../kit/hand';
import type { AskId, ItemId, WisherId } from './talk';

export type Game = Saved & {
    /** Who has got the right thing. */
    gifts: WisherId[];
    items: ItemId[];
    /** Sentences that were right once: next time Bu just says them. */
    said: AskId[];
    /** Mrs. Bay has told about the key. */
    told: boolean;
    key: boolean;
    end: boolean;
};
export const fresh = (): Game => ({
    v: 1,
    missed: {},
    time: 0,
    gifts: [],
    items: [],
    said: [],
    told: false,
    key: false,
    end: false,
});
export const store = createStore(fresh, 'if-forest/play-2');

/** So often seen, and you are outside again. */
export const DOUBTS = 3;
/** Seconds: how long a dream lasts, and how long you walk in line. */
export const DREAM = 20;
export const LINE = 20;
