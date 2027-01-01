/** The rules of the boss, and the saved game. Nothing to see. */
import { papers } from '../../../data/culprit';
import type { Line, Suspect } from '../../../data/types';
import { load as loadProgress } from '../../../logic/progress';
import { createStore } from '../../logic/save';
import { HELP_AFTER, judge } from '../../logic/sentence';
import {
    forks,
    isProof,
    questionOf,
    reads,
    type ProofId,
    type QuestionId,
    type Way,
} from '../data/talk';

export type Stage =
    /** The back door and its password. */
    | 'door'
    | 'sneak'
    /** Three cards on the stage. */
    | 'duel'
    | 'chase'
    /** Under the roof: what happened at 8:12. */
    | 'tell'
    | 'party'
    | 'done';
export const SHIELDS = 3;
export type Round = 1 | 2 | 3;

export type Boss = {
    v: number;
    culprit: Suspect;
    stage: Stage;
    /** The last place where no light could find you. */
    hide: number;
    round: Round;
    shields: number;
    /** Signs that turned out to be true, and proofs in the light: both only for this try. */
    pulled: number[];
    shown: ProofId[];
    fork: number;
    /** The present: shut, the hat is out, and the tin too. */
    opened: 0 | 1 | 2;
    solved: QuestionId[];
    missed: Partial<Record<QuestionId, number>>;
    /** For the last card: lost rounds, and how often the light found you. */
    lost: number;
    seen: number;
    detours: number;
    /** Seconds played. */
    time: number;
};
export const fresh = (culprit: Suspect): Boss => ({
    v: 1,
    culprit,
    stage: 'door',
    hide: 0,
    round: 1,
    shields: SHIELDS,
    pulled: [],
    shown: [],
    fork: 0,
    opened: 0,
    solved: [],
    missed: {},
    lost: 0,
    seen: 0,
    detours: 0,
    time: 0,
});
/** Without a saved game it gives a new one, for whoever it is: `load` looks at that. */
export const store = createStore(() => fresh('nam'), 'boss');

/** Full shields, and the same round from its beginning. What is won stays won. */
export const again = (game: Boss): Boss => ({
    ...game,
    shields: SHIELDS,
    pulled: [],
    shown: [],
});
/**
 * The saved game, for the one who did it in this playthrough. A browser without one gets one now,
 * and keeps it. A game about somebody else starts again.
 */
export function load(): Boss {
    const { culprit } = loadProgress();
    const saved = store.load();
    if (saved.culprit !== culprit) return fresh(culprit);
    // The page was closed behind the curtain.
    return isLost(saved) ? again(saved) : saved;
}
export const restart = () => store.save(fresh(loadProgress().culprit));

export const isLost = ({ shields }: Boss) => shields <= 0;
/** Wrong English in a round. Nothing else costs a shield. */
function hurt(game: Boss): Boss {
    const shields = Math.max(0, game.shields - 1);
    return { ...game, shields, lost: game.lost + Number(shields === 0) };
}
const plays = (game: Boss, round: Round) =>
    game.stage === 'duel' && game.round === round && !isLost(game);

export const goIn = (game: Boss): Boss =>
    game.stage === 'sneak' ? { ...again(game), stage: 'duel' } : game;
/** You got as far as this hiding place. */
export const reach = (game: Boss, hide: number): Boss =>
    game.stage === 'sneak' && hide > game.hide ? { ...game, hide } : game;
export const found = (game: Boss): Boss => ({ ...game, seen: game.seen + 1 });

/** Round 1: the sign with the part that was changed. */
export function pull(
    game: Boss,
    part: number,
): { game: Boss; result?: 'right' | 'true' } {
    if (!plays(game, 1) || game.pulled.includes(part)) return { game };
    if (part === reads(game.culprit).answer)
        return { game: { ...again(game), round: 2 }, result: 'right' };
    return {
        game: { ...hurt(game), pulled: [...game.pulled, part] },
        result: 'true',
    };
}

/** Round 2: something thrown into the light, and who stands in it. */
export function show(
    game: Boss,
    who: Suspect,
    proof: ProofId,
): { game: Boss; result?: 'person' | 'note' | 'shoes' | 'one' | 'both' } {
    if (!plays(game, 2) || game.shown.includes(proof)) return { game };
    if (who !== game.culprit) return { game: hurt(game), result: 'person' };
    if (!isProof(proof))
        return {
            game: hurt(game),
            result: proof === 'note' ? 'note' : 'shoes',
        };
    const shown = [...game.shown, proof];
    if (shown.length < 2) return { game: { ...game, shown }, result: 'one' };
    return { game: { ...again(game), round: 3 }, result: 'both' };
}

/** What you have to put together right now. Round 3 asks when its storm is over. */
export function asked({ stage, round }: Boss): QuestionId | undefined {
    if (stage === 'door') return 'door';
    if (stage === 'duel' && round === 3) return 'clear';
    return stage === 'tell' ? 'tell' : undefined;
}
export function answer(
    game: Boss,
    pieces: readonly string[],
): { game: Boss; right: boolean; reply: Line; help: boolean } | undefined {
    const id = asked(game);
    if (!id || isLost(game)) return;
    const { right, reply } = judge(questionOf(game.culprit, id), pieces);
    if (!right) {
        const missed = (game.missed[id] ?? 0) + 1;
        const to = { ...game, missed: { ...game.missed, [id]: missed } };
        return {
            game: id === 'clear' ? hurt(to) : to,
            right,
            reply,
            help: missed >= HELP_AFTER,
        };
    }
    const next: Record<QuestionId, Partial<Boss>> = {
        door: { stage: 'sneak' },
        clear: { stage: 'chase' },
        tell: { stage: 'party' },
    };
    return {
        game: { ...game, ...next[id], solved: [...game.solved, id] },
        right,
        reply,
        help: false,
    };
}

/** A way in the chase. A wrong one ends at a puppet, and costs only time. */
export function turn(game: Boss, way: Way): Boss {
    const fork = forks[game.fork];
    if (game.stage !== 'chase' || !fork) return game;
    if (way === fork.right) return { ...game, fork: game.fork + 1 };
    return fork.wrong.includes(way)
        ? { ...game, detours: game.detours + 1 }
        : game;
}
/** At the end of the chase he gives up. */
export const corner = (game: Boss): Boss =>
    game.stage === 'chase' && game.fork === forks.length
        ? { ...game, stage: 'tell' }
        : game;

/** The hat, then the tin. */
export const open = (game: Boss): Boss =>
    game.stage === 'party' && game.opened < 2
        ? { ...game, opened: (game.opened + 1) as Boss['opened'] }
        : game;
export const end = (game: Boss): Boss =>
    game.stage === 'party' ? { ...game, opened: 2, stage: 'done' } : game;

/** What is written on the paper of somebody in this game. */
export const paperOf = (culprit: Suspect, who: Suspect) =>
    papers(culprit).find((paper) => paper.who === who)!;
