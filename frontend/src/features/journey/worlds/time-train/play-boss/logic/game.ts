/** What is kept of the boss, and its rules. */
import { createStore } from '../../../../street/logic/save';
import {
    GATES,
    ORDER,
    PAPERS,
    questions,
    type CardId,
    type Round,
} from '../data/talk';

export const STAGES = [
    'rules',
    'one',
    'two',
    'three',
    'four',
    'clock',
    'speak',
    'end',
    'done',
] as const;
export type Stage = (typeof STAGES)[number];
export const TICKETS = 3;
export type Boss = {
    v: number;
    time: number;
    stage: Stage;
    /** Papers done, gates passed or questions answered in this round. */
    step: number;
    tickets: number;
    /** Lost, and not practised yet. */
    drill?: number;
    missed: Record<string, number>;
    lost: number;
};
export const fresh = (): Boss => ({
    v: 1,
    time: 0,
    stage: 'rules',
    step: 0,
    tickets: TICKETS,
    missed: {},
    lost: 0,
});
export const store = createStore(fresh, 'time-train/boss');

const LENGTH: Partial<Record<Stage, number>> = {
    one: PAPERS.length,
    three: GATES.length,
    four: questions.length,
};
/** One thing done. Every round begins with all tickets. */
export const forward = (game: Boss): Boss => {
    const step = game.step + 1;
    if (step < (LENGTH[game.stage] ?? 1)) return { ...game, step };
    return {
        ...game,
        stage: STAGES[
            Math.min(STAGES.length - 1, STAGES.indexOf(game.stage) + 1)
        ],
        step: 0,
        tickets: TICKETS,
    };
};
/** He turns: one ticket less. Without any you practise first. */
export const turned = (game: Boss): Boss => {
    const tickets = Math.max(0, game.tickets - 1);
    return tickets
        ? { ...game, tickets }
        : { ...game, tickets, drill: 0, lost: game.lost + 1 };
};
export const DRILLS = 3;
/** Practised: three tickets, and the same round from its beginning. */
export const practised = (game: Boss): Boss => {
    if (game.drill === undefined) return game;
    const drill = game.drill + 1;
    return drill < DRILLS
        ? { ...game, drill }
        : { ...game, drill: undefined, step: 0, tickets: TICKETS };
};
/** The rounds you can lose. */
export const roundOf = (stage: Stage): Round =>
    stage === 'two' || stage === 'four' ? stage : 'one';

/** Seconds until the sand is up. */
export const SECONDS = { paper: 18, page: 60, letter: 70, question: 40 };
/** Without a time limit the sand is three times as slow. */
export const SLOW = 3;
/** Sand on your head costs so many of the next ones. */
export const DEBT = 3;
/** The whistle of the first paper. */
export const WHISTLE = 8;

/** Which cards are right where they lie. */
export const rightCards = (slots: readonly (CardId | undefined)[]) =>
    slots.map((id, i) => id !== undefined && id === ORDER[i]);
/** The first one that lies wrong is explained. */
export const firstWrong = (slots: readonly (CardId | undefined)[]) =>
    slots.find((id, i) => id !== undefined && id !== ORDER[i]);

/** 0 is the far lane. */
export const laneOf = (z: number) => (z < -1 ? 0 : z < 1 ? 1 : 2);
