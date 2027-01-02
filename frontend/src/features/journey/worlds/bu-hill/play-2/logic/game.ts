/** What is remembered of chapter 2, and the two things that go by themselves: the cat and the water. */
import { createStore } from '../../../../street/logic/save';
import { CAT_STEPS } from '../data/map';
import { turns, type TurnId } from '../data/talk';

export type Part = 'line' | 'carry' | 'whose' | 'end' | 'done';
export type Saved = {
    v: 1;
    /** Orders that were carried out. */
    done: TurnId[];
    part: Part;
    /** Steps of the cat on the wall. */
    cat: number;
    /** Water in the tank. */
    level: number;
    missed: Partial<Record<TurnId, number>>;
    time: number;
};
export const FULL = 0.85;
export const fresh = (): Saved => ({
    v: 1,
    done: [],
    part: 'line',
    cat: 0,
    level: FULL,
    missed: {},
    time: 0,
});
export const store = createStore(fresh, 'bu-hill/play-2');
export const turnOf = (game: Saved) =>
    turns.find(({ id }) => !game.done.includes(id));
export const isNew = ({ done, time }: Saved) => !done.length && !time;

/** The cat thinks for twelve seconds before each step. It starts once the first order is done, and likes the ball more. */
export const CAT_WAIT = 12;
export const isHunting = ({ part, done }: Saved) =>
    part === 'line' && done.length > 0 && !done.includes('ball');
export const isThere = ({ cat }: Saved) => cat >= CAT_STEPS;

/** How high the waves go, from 0 to 1, when you walk this fast (metres a second). */
export const wavesAt = (speed: number) =>
    Math.max(0, Math.min(1, (speed - 1.3) / 1.9));
/** What is left of the water after `dt` seconds of waves. Small ones stay inside. */
export const spill = (level: number, waves: number, dt: number) =>
    Math.max(0.2, level - Math.max(0, waves - 0.6) * 0.4 * dt);
/** Half empty: the fish need water first. */
export const LOW = 0.45;
