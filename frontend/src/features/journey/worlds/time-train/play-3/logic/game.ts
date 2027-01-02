/** What is kept of chapter 3. */
import { createStore } from '../../../../street/logic/save';
import { CHANCES, LINKS, type Chance } from '../data/talk';

export type Chain = {
    v: number;
    time: number;
    /** Links you have found, from the end to the beginning. */
    links: number;
    stage: 'trace' | 'race' | 'party' | 'done';
    /** What you have stopped it with. */
    won?: Chance;
    missed: Record<string, number>;
};
export const fresh = (): Chain => ({
    v: 1,
    time: 0,
    links: 0,
    stage: 'trace',
    missed: {},
});
export const store = createStore(fresh, 'time-train/play-3');

export const linked = (game: Chain): Chain => {
    if (game.stage !== 'trace') return game;
    const links = game.links + 1;
    return { ...game, links, stage: links === LINKS.length ? 'race' : 'trace' };
};
/** Seconds for every chance. The first is the longest way. */
export const SECONDS: Record<Chance, number> = {
    screw: 35,
    pot: 14,
    box: 14,
    pebble: 20,
    an: 26,
};
/** A wrong answer in the door costs so many of them. */
export const LOST = 5;
/** What is left to stop after this one. Nothing: the train stops again. */
export const afterMiss = (chance: Chance): Chance | undefined =>
    CHANCES[CHANCES.indexOf(chance) + 1];

/** The suitcases slide from one wall to the other. */
export const SLIDERS = [
    { x: 43.4, from: 0 },
    { x: 41.6, from: 2.1 },
    { x: 32.6, from: 1 },
] as const;
export const sliderAt = (i: number, clock: number) => {
    const { x, from } = SLIDERS[i];
    return { x, z: 0.35 + Math.sin(clock * 1.5 + from) * 1.25 };
};
/** It lies across the whole kitchen: only a jump helps. */
export const TROLLEY = {
    x: 37.6,
    z: 0.45,
    box: [37.3, 37.9, -1.25, 2.2, 0.3] as const,
};
