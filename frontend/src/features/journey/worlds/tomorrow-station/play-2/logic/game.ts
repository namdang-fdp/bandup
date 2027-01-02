/** How far you are in the station. This is what is saved. */
import { createStore } from '../../../../street/logic/save';
import { BULBS, type BulbId } from '../data/talk';

export type Game = {
    v: 1;
    stage: 'meet' | 'bulbs' | 'wires' | 'done';
    /** Bulbs you have taken. */
    taken: BulbId[];
    /** Lines that shine. */
    joined: BulbId[];
    /** Wrong words at each line. */
    missed: Partial<Record<BulbId, number>>;
    /** How often you were sent back. */
    flown: number;
    time: number;
};
export const fresh = (): Game => ({
    v: 1,
    stage: 'meet',
    taken: [],
    joined: [],
    missed: {},
    flown: 0,
    time: 0,
});
export const store = createStore(fresh, 'tomorrow-station/play-2');
export const restart = () => store.save(fresh());

/** Bulbs still in your bag, in the order you took them. */
export const inBag = ({ taken, joined }: Game) =>
    taken.filter((id) => !joined.includes(id));
export const nextWire = ({ joined }: Game) =>
    BULBS.find((id) => !joined.includes(id));
