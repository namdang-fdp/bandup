/** What is kept of chapter 2, and its rules without anything to see. */
import { createStore } from '../../../../street/logic/save';
import { inSight } from '../../../../street/logic/sight';
import type { Spot } from '../../../../street/logic/spot';
import { carOf } from '../../place/map';
import { CHANGES, type Change } from '../data/talk';

export type Stage =
    /** Until you have looked at the old photo. */
    'compare' | 'find' | 'vy' | 'locker' | 'done';
export type Differences = {
    v: number;
    time: number;
    stage: Stage;
    found: readonly Change[];
    /** You have read the list in the kitchen. */
    read: boolean;
    /** You have told Khoa that you have met. */
    met: boolean;
    /** How often Mr. Quang has asked for your ticket. */
    caught: number;
    missed: Record<string, number>;
};
export const fresh = (): Differences => ({
    v: 1,
    time: 0,
    stage: 'compare',
    found: [],
    read: false,
    met: false,
    caught: 0,
    missed: {},
});
export const store = createStore(fresh, 'time-train/play-2');

export function find(game: Differences, id: Change): Differences {
    if (game.stage !== 'find' || game.found.includes(id)) return game;
    const found = [...game.found, id];
    return {
        ...game,
        found,
        stage: found.length === CHANGES.length ? 'vy' : 'find',
    };
}

/** Every third time he takes you along to the first carriage. */
export const TAKES = 3;
export const isTaken = ({ caught }: Differences) =>
    caught > 0 && caught % TAKES === 0;

/** What he sees: only the carriage he is in, and not what is behind him. */
export const sees = (quang: Spot & { face: number }, you: Spot) =>
    carOf(quang.x) === carOf(you.x) &&
    inSight(quang, you, { near: 1.2, wide: 0.5 });
