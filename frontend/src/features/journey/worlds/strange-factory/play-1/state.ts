/** What is kept of this chapter, and the rules of the belt. */
import { createStore } from '../../../street/logic/save';
import type { Goods } from '../kit/things';
import { itemOf, items, WRONG } from './data';

export type Step =
    'gate' | 'cuc' | 'thoa' | 'belt' | 'report' | 'sheet' | 'done';
export type State = {
    v: 1;
    step: Step;
    /** What still comes, and what you have already decided. */
    queue: Goods[];
    pulled: Goods[];
    passed: Goods[];
    /** How many came since the belt last started: it gets faster. */
    pace: number;
    /** Wrong things in a row that got away. */
    slips: number;
    reports: number;
    missed: Record<string, number>;
    time: number;
};
export const fresh = (): State => ({
    v: 1,
    step: 'gate',
    queue: items.map(({ id }) => id),
    pulled: [],
    passed: [],
    pace: 0,
    slips: 0,
    reports: 0,
    missed: {},
    time: 0,
});
export const store = createStore(fresh, 'strange-factory/play-1');

/** Seconds from one end to the other. */
export const secondsFor = (pace: number) => (pace < 3 ? 14 : pace < 6 ? 11 : 9);
/** A wrong thing comes back after three others. */
const LATER = 3;
/** This many in a row stop the belt. */
export const JAM = 3;

/** You pulled the first one of the queue. Nothing happens to a good one: it goes on. */
export function pull(state: State): State {
    const [id, ...queue] = state.queue;
    if (!id || itemOf(id).fine) return state;
    return {
        ...state,
        queue,
        pulled: [...state.pulled, id],
        pace: state.pace + 1,
        slips: 0,
    };
}
/** It reached the end of the belt. */
export function pass(state: State): { state: State; jam: boolean } {
    const [id, ...queue] = state.queue;
    if (!id) return { state, jam: false };
    if (itemOf(id).fine)
        return {
            state: {
                ...state,
                queue,
                passed: [...state.passed, id],
                pace: state.pace + 1,
            },
            jam: false,
        };
    queue.splice(LATER, 0, id);
    const slips = state.slips + 1;
    const jam = slips >= JAM;
    return {
        state: {
            ...state,
            queue,
            pace: jam ? 0 : state.pace + 1,
            slips: jam ? 0 : slips,
        },
        jam,
    };
}
export const isChecked = ({ queue, pulled }: State) =>
    !queue.length && pulled.length === WRONG;
