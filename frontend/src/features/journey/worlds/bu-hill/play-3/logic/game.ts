/** What is remembered of chapter 3. */
import { createStore } from '../../../../street/logic/save';
import type { FolderId, LegId, NoiseId } from '../data/talk';

/** One after the other, from Mr. Binh to the truck and out again. */
export const STAGES = [
    'hole',
    'tanks',
    'bin',
    'table',
    'ladders',
    'wall',
    'door',
    'cab',
    'leave',
    'meet',
    'end',
    'done',
] as const;
export type Stage = (typeof STAGES)[number];
export type Saved = {
    v: 1;
    stage: Stage;
    /** How sure Kiki is. */
    level: number;
    /** Sent back to the fence. The way you know is a short one. */
    sent: boolean;
    /** Times you were sent back. */
    outs: number;
    searched: FolderId[];
    read: boolean;
    /** Minutes after four. */
    minute: number;
    missed: Partial<Record<NoiseId | 'answer', number>>;
    time: number;
};
export const fresh = (): Saved => ({
    v: 1,
    stage: 'hole',
    level: 0,
    sent: false,
    outs: 0,
    searched: [],
    read: false,
    minute: 0,
    missed: {},
    time: 0,
});
export const store = createStore(fresh, 'bu-hill/play-3');
export const isNew = ({ stage, time }: Saved) => stage === 'hole' && !time;
export const isLeg = (stage: Stage): stage is LegId =>
    stage === 'hole' ||
    stage === 'tanks' ||
    stage === 'table' ||
    stage === 'ladders';
export const past = (game: Saved, stage: Stage) =>
    STAGES.indexOf(game.stage) > STAGES.indexOf(stage);
export const after = (stage: Stage): Stage => STAGES[STAGES.indexOf(stage) + 1];

/** The clock in the yard. Outside it waits before lunch; in the cab a minute is ten seconds. */
export const LUNCH_TIME = 10;
export const tick = ({ minute, stage }: Saved, dt: number) =>
    stage === 'cab' || stage === 'leave'
        ? Math.min(59, minute + dt / 10)
        : Math.max(minute, Math.min(5, minute + dt / 40));
