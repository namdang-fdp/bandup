/** How far you are in chapter 1. */
import { createStore } from '../../../../street/logic/save';
import type { Saved } from '../../place/desk';

export type Stage = 'ask' | 'yards' | 'help' | 'final' | 'done';
export type Game = Saved & {
    stage: Stage;
    /** Yards behind you, in `yards` and again in `final`. */
    yard: number;
    /** How often the whistle blew in `final`: after three times Hanh shows the way. */
    caught: number;
};
export const fresh = (): Game => ({
    v: 1,
    stage: 'ask',
    solved: [],
    missed: {},
    time: 0,
    yard: 0,
    caught: 0,
});
export const store = createStore<Game>(fresh, 'rule-island/play-1');
/** Hanh goes first after so many whistles. */
export const LEADS = 3;
