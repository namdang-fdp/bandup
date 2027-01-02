/** What is kept of chapter 4. */
import { createStore } from '../../../../street/logic/save';
import { HIDES, PAGES, SIGNS, type PlaceId } from '../data/talk';

export const STAGES = [
    'pages',
    'compare',
    'opened',
    'meet',
    'climb',
    'roof',
    'talk',
    'wish',
    'done',
] as const;
export type Stage = (typeof STAGES)[number];
export type Torn = {
    v: number;
    time: number;
    stage: Stage;
    /** Pages you have read. */
    pages: number;
    /** The window next to An is shut. */
    shut: boolean;
    /** Signs you have passed. */
    signs: number;
    /** He has answered the first question. */
    sea: boolean;
    missed: Record<string, number>;
};
export const fresh = (): Torn => ({
    v: 1,
    time: 0,
    stage: 'pages',
    pages: 0,
    shut: false,
    signs: 0,
    sea: false,
    missed: {},
});
export const store = createStore(fresh, 'time-train/play-4');

export const next = (game: Torn): Torn => ({
    ...game,
    stage: STAGES[Math.min(STAGES.length - 1, STAGES.indexOf(game.stage) + 1)],
});
export const collected = (game: Torn): Torn => {
    if (game.stage !== 'pages') return game;
    const pages = game.pages + 1;
    return {
        ...game,
        pages,
        stage: pages < PAGES.length ? 'pages' : 'compare',
    };
};
export const passed = (game: Torn): Torn => {
    if (game.stage !== 'roof') return game;
    const signs = game.signs + 1;
    return { ...game, signs, stage: signs < SIGNS.length ? 'roof' : 'talk' };
};
/** The page you look for lies here. */
export const isHere = (game: Torn, id: PlaceId) =>
    game.stage === 'pages' && game.pages > 0 && HIDES[id] === game.pages;

/* The bridge. It comes from the front while the train goes on. */

/** Where its two parts begin and end, seen from its front. A light hangs at each. */
export const DECKS = [
    [0, 2.6],
    [6.2, 9],
] as const;
export const BRIDGE = { pace: 3.6, long: 9 };
/** Something of it is over your head. */
export const isUnder = (front: number, x: number) =>
    // It moves towards +x, and its second part comes behind the first.
    DECKS.some(([from, to]) => x < front - from + 0.3 && x > front - to - 0.3);
export const isPast = (front: number, x: number) =>
    front - BRIDGE.long > x + 0.4;

/* The bell */

/** Seconds from your first step on the carriage to both rings. */
export const RINGS = [3.4, 6.6] as const;
/** After the first ring the steam only stops for a moment. */
export const steams = (clock: number) =>
    clock < RINGS[0] + 0.3 || (clock > RINGS[0] + 1.6 && clock < RINGS[1]);
