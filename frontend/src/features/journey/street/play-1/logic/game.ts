/** How far you are in chapter 1, and what you may answer now. */
import type { Line } from '../../../data/types';
import { createStore } from '../../logic/save';
import { HELP_AFTER, judge } from '../../logic/sentence';
import { stepOf, type PhotoId, type StepId } from '../data/talk';

export type Game = {
    v: number;
    solved: StepId[];
    /** You stood where the driver stood, and both pictures agree. */
    matched: boolean;
    /** You have seen the footprints. */
    done: boolean;
    /** Wrong tries, by sentence. */
    missed: Partial<Record<StepId, number>>;
    /** How often you were cut off. */
    cuts: number;
    /** Seconds played. */
    time: number;
};

export const fresh = (): Game => ({
    v: 1,
    solved: [],
    matched: false,
    done: false,
    missed: {},
    cuts: 0,
    time: 0,
});
export const store = createStore(fresh, 'play-1');

/** After the last sentence of each of these, lightning strikes and the signal is somewhere else. */
export const CLUSTERS = [
    ['contact', 'cutOff', 'signal'],
    ['hangUp', 'image'],
    ['clear'],
    ['callBack'],
    ['request', 'strange', 'report'],
] as const satisfies readonly (readonly StepId[])[];
/** At your own door, after the photo. */
export const LAST = CLUSTERS.length - 1;
export const IN_PHOTO: readonly PhotoId[] = ['parcel', 'ground', 'theatre'];

export type Part = 'chat' | 'photo' | 'compare' | 'order' | 'hook' | 'done';
export function partOf({ solved, matched, done }: Game): Part {
    const all = (ids: readonly StepId[]) =>
        ids.every((id) => solved.includes(id));
    if (done) return 'done';
    if (!all(CLUSTERS.slice(0, LAST).flat())) return 'chat';
    if (!matched) return 'photo';
    if (!all(IN_PHOTO)) return 'compare';
    return all(CLUSTERS[LAST]) ? 'hook' : 'order';
}

/** Which signal you need: the number of its cluster, or nothing while you need none. */
export function clusterOf(game: Game): number | undefined {
    const part = partOf(game);
    if (part !== 'chat' && part !== 'order') return;
    return CLUSTERS.findIndex((ids) =>
        ids.some((id) => !game.solved.includes(id)),
    );
}

/** What comes next in the signal. In the photo you choose yourself. */
export function nextStep(game: Game): StepId | undefined {
    const cluster = clusterOf(game);
    if (cluster === undefined) return;
    return CLUSTERS[cluster].find((id) => !game.solved.includes(id));
}
export const canAnswer = (game: Game, id: StepId) =>
    !game.solved.includes(id) &&
    (partOf(game) === 'compare'
        ? IN_PHOTO.some((each) => each === id)
        : nextStep(game) === id);

export function answer(
    game: Game,
    id: StepId,
    pieces: readonly string[],
): { game: Game; right: boolean; reply: Line; help: boolean } {
    const { right, reply } = judge(stepOf(id), pieces);
    if (!right) {
        const missed = (game.missed[id] ?? 0) + 1;
        return {
            game: { ...game, missed: { ...game.missed, [id]: missed } },
            right,
            reply,
            help: missed >= HELP_AFTER,
        };
    }
    return {
        game: canAnswer(game, id)
            ? { ...game, solved: [...game.solved, id] }
            : game,
        right,
        reply,
        help: false,
    };
}

export const match = (game: Game): Game =>
    partOf(game) === 'photo' ? { ...game, matched: true } : game;
export const finish = (game: Game): Game =>
    partOf(game) === 'hook' ? { ...game, done: true } : game;
