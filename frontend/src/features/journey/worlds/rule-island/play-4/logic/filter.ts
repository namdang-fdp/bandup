/** Three knobs against three noises. Each has one right place, and past it the voice is bent. */
export type Knobs = readonly [number, number, number];
export const START: Knobs = [0, 0, 0];
/** How clear one of them is, from 0 to 1. */
export const clearOf = (at: number, best: number) =>
    Math.max(0, 1 - Math.abs(at - best) / 0.45);
export const clarity = (knobs: Knobs, best: Knobs) =>
    knobs.reduce((all, at, i) => all * (0.25 + 0.75 * clearOf(at, best[i])), 1);
/** From here on every word can be heard. */
export const CLEAR = 0.6;
export const turn = (knobs: Knobs, i: number, by: number): Knobs =>
    knobs.map((at, k) =>
        k === i ? Math.max(0, Math.min(1, at + by)) : at,
    ) as unknown as Knobs;
