/** How far you are at the boss. */
import { createStore } from '../../../../street/logic/save';
import type { Saved } from '../../place/desk';
import type { CallId, WordId } from '../data/talk';

export type Stage = 'words' | 'pairs' | 'chase' | 'quiet' | 'end' | 'done';
export type Game = Saved & {
    stage: Stage;
    /** He has greeted you. */
    met: boolean;
    /** The four orders of the first round, and how many are done. */
    turns: readonly WordId[];
    turn: number;
    /** Done in the second round. */
    pair: number;
    plugs: number;
    /** Calls that are behind you in the third round. */
    passed: readonly CallId[];
    /** He has understood why nobody answers. */
    knows: boolean;
};
export const PLUGS = 3;
export const fresh = (): Game => ({
    v: 1,
    stage: 'words',
    solved: [],
    missed: {},
    time: 0,
    met: false,
    turns: [],
    turn: 0,
    pair: 0,
    plugs: PLUGS,
    passed: [],
    knows: false,
});
export const store = createStore<Game>(fresh, 'rule-island/play-boss');

const ALL: readonly WordId[] = ['bell', 'wash', 'sit', 'carpet'];
/** Four of the five. The sheep comes first: that word you know best by now. */
export function draw(random: () => number): WordId[] {
    const rest = [...ALL];
    for (let i = rest.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    return ['sheep', ...rest.slice(0, 3)];
}
