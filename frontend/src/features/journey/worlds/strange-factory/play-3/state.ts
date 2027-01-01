import { createStore } from '../../../street/logic/save';

export type ThingId = 'glasses' | 'helmet' | 'roll';
export type Step = 'ask' | 'who' | 'hall' | 'wheel' | 'room' | 'done';
export type State = {
    v: 1;
    step: Step;
    asked: ThingId[];
    /** How many places in the corridor are free. */
    jobs: number;
    /** From 0 to 10. */
    pressure: number;
    vents: number;
    missed: Record<string, number>;
    time: number;
};
export const fresh = (): State => ({
    v: 1,
    step: 'ask',
    asked: [],
    jobs: 0,
    pressure: 0,
    vents: 0,
    missed: {},
    time: 0,
});
export const store = createStore(fresh, 'strange-factory/play-3');

export const TOP = 10;
/** Seconds for one of ten, what a mistake costs, and where the hand goes back to. */
export const NOTCH = 25;
export const SLIP = 0.5;
const AFTER = 5;

/** The hand goes up. At the top the valve opens by itself. */
export function press(
    pressure: number,
    by: number,
): { pressure: number; vents: boolean } {
    const now = pressure + by;
    return now >= TOP
        ? { pressure: AFTER, vents: true }
        : { pressure: now, vents: false };
}
