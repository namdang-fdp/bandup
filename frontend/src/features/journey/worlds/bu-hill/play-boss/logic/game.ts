/** What is remembered of the boss. */
import { createStore } from '../../../../street/logic/save';
import {
    surprises,
    tricks,
    type AskId,
    type SceneId,
    type SpotId,
} from '../data/talk';

export const STAGES = [
    'r1',
    'r2',
    'roof1',
    'roof2',
    'roof3',
    'teach',
    'try',
    'end',
    'done',
] as const;
export type Stage = (typeof STAGES)[number];
export type Fight = 'r1' | 'r2';
/** So often the lid of the pot holds, in each round. */
export const LIDS = 3;
/** Seconds for an answer. */
export const WAIT = 15;
export type Saved = {
    v: 1;
    stage: Stage;
    /** You have seen how it begins. */
    began: boolean;
    lids: number;
    /** What Kiki has still to ask in round 1. */
    queue: SceneId[];
    /** Which trick question of round 2. */
    turn: number;
    /** Practice after a loss, and how far. */
    drill?: number;
    lost: number;
    missed: Partial<Record<AskId | SceneId | SpotId | string, number>>;
    time: number;
};
export function shuffled(random: () => number): SceneId[] {
    const list = surprises.map(({ id }) => id);
    for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
}
export const fresh = (random: () => number = Math.random): Saved => ({
    v: 1,
    stage: 'r1',
    began: false,
    lids: LIDS,
    queue: shuffled(random),
    turn: 0,
    lost: 0,
    missed: {},
    time: 0,
});
export const store = createStore(() => fresh(), 'bu-hill/boss');
export const isFight = (stage: Stage): stage is Fight =>
    stage === 'r1' || stage === 'r2';
export const past = ({ stage }: Saved, than: Stage) =>
    STAGES.indexOf(stage) > STAGES.indexOf(than);
/** Out of four, for the plate at the top. */
export const roundOf = (stage: Stage) =>
    stage === 'r1' ? 1 : stage === 'r2' ? 2 : stage.startsWith('roof') ? 3 : 4;
export const TURNS = tricks.length;
