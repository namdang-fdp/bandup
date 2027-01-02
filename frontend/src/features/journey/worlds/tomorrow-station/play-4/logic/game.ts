/** How far you are after Scribble. This is what is saved. */
import { createStore } from '../../../../street/logic/save';
import { ORDER, type PartId } from '../data/talk';

export type Game = {
    v: 1;
    stage: 'chase' | 'gates' | 'news' | 'done';
    /** Turnings behind you. */
    fork: number;
    /** Gates that are open. */
    gate: number;
    /** Papers that this gate did not take. */
    tried: number[];
    /** What hangs on the board, in your order. */
    parts: PartId[];
    /** How often a turning, a gate (`g0`) or the news went wrong. */
    missed: Record<string, number>;
    time: number;
};
export const fresh = (): Game => ({
    v: 1,
    stage: 'chase',
    fork: 0,
    gate: 0,
    tried: [],
    parts: [],
    missed: {},
    time: 0,
});
export const store = createStore(fresh, 'tomorrow-station/play-4');
export const restart = () => store.save(fresh());

/** How many sentences from the top are in the right place. */
export function holds(parts: readonly PartId[]): number {
    const wrong = parts.findIndex((id, i) => id !== ORDER[i]);
    return wrong < 0 ? parts.length : wrong;
}
