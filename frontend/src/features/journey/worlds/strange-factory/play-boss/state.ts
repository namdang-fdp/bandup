import { createStore } from '../../../street/logic/save';
import type { Round, SheetId } from './data';

export const SHIELDS = 3;
export type Stage = 'fight' | 'end' | 'done';
export type State = {
    v: 1;
    stage: Stage;
    round: Round;
    /** What is done of this round. */
    n: number;
    shields: number;
    /** The last round: you have read the order, and these labels are burnt. */
    read: boolean;
    burnt: SheetId[];
    /** You were packed: so many of the three questions are done. */
    packed?: number;
    losses: number;
    missed: Record<string, number>;
    time: number;
};
export const fresh = (): State => ({
    v: 1,
    stage: 'fight',
    round: 1,
    n: 0,
    shields: SHIELDS,
    read: false,
    burnt: [],
    losses: 0,
    missed: {},
    time: 0,
});
export const store = createStore(fresh, 'strange-factory/play-boss');

/** One shield less. Without any you are packed, and the round begins again. */
export function hurt(state: State): State {
    if (state.shields > 1) return { ...state, shields: state.shields - 1 };
    return {
        ...state,
        shields: 0,
        packed: 0,
        losses: state.losses + 1,
    };
}
/** Out of the box, with three new shields. Rounds that are won stay won. */
export const unpack = (state: State): State => ({
    ...state,
    shields: SHIELDS,
    packed: undefined,
    n: 0,
    read: false,
    burnt: [],
});
