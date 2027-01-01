/** The rules of the chapter, and the saved game. Nothing to see. */
import { papers } from '../../../data/culprit';
import { SUSPECTS, type Line, type Suspect } from '../../../data/types';
import { load as loadProgress } from '../../../logic/progress';
import { createStore } from '../../logic/save';
import { HELP_AFTER, judge } from '../../logic/sentence';
import {
    CALL,
    FILL,
    KEYS,
    PAPER_AT,
    PARTS,
    questionOf,
    THINK,
    type Goal,
    type QuestionId,
} from '../data/case';

export type Segment =
    /** Three papers on the street. */
    | 'papers'
    /** The tape: the papers, then the camera at Bu's door. */
    | 'past'
    /** The note, and three conclusions. */
    | 'think'
    /** Back in the booth: the way to the theatre is open. */
    | 'gate'
    | 'call'
    | 'fill'
    | 'done';

export type Case = {
    v: number;
    culprit: Suspect;
    segment: Segment;
    /** In the notebook, and put on the tape. */
    papers: Suspect[];
    placed: Suspect[];
    solved: QuestionId[];
    missed: Partial<Record<QuestionId, number>>;
    /** Papers on the wrong shadow or at the wrong time. */
    lost: number;
    /** The part of the call you are at, and every word you have heard, as `line:word`. */
    part: number;
    heard: string[];
    /** How often somebody asked who is there. */
    seen: number;
    /** Seconds played. */
    time: number;
};
export const fresh = (culprit: Suspect): Case => ({
    v: 1,
    culprit,
    segment: 'papers',
    papers: [],
    placed: [],
    solved: [],
    missed: {},
    lost: 0,
    part: 0,
    heard: [],
    seen: 0,
    time: 0,
});
/** Without a saved game it gives a new one, for whoever it is: `load` looks at that. */
export const store = createStore(() => fresh('nam'), 'play-4');

/**
 * The saved game, for the one who did it in this playthrough. A browser without one gets one now,
 * and keeps it. A game about somebody else starts again.
 */
export function load(): Case {
    const { culprit } = loadProgress();
    const saved = store.load();
    return saved.culprit === culprit ? saved : fresh(culprit);
}
export const restart = () => store.save(fresh(loadProgress().culprit));

export const find = (game: Case, who: Suspect): Case =>
    game.papers.includes(who)
        ? game
        : { ...game, papers: [...game.papers, who] };
export const foundAll = ({ papers }: Case) => papers.length === SUSPECTS.length;

/** The tape runs: only with all of the papers. */
export const watchTape = (game: Case): Case =>
    game.segment === 'papers' && foundAll(game)
        ? { ...game, segment: 'past' }
        : game;

/** A paper on a shadow at this minute after eight. */
export function place(
    game: Case,
    paper: Suspect,
    who: Suspect,
    minute: number,
): { game: Case; result: 'fits' | 'breaks' | 'wrong' } {
    const { culprit, placed, papers } = game;
    const known = papers.includes(paper) && !placed.includes(paper);
    if (!known || paper !== who || PAPER_AT[who](culprit) !== minute)
        return { game: { ...game, lost: game.lost + 1 }, result: 'wrong' };
    return {
        game: { ...game, placed: [...placed, paper] },
        result: who === culprit ? 'breaks' : 'fits',
    };
}
export const placedAll = ({ placed }: Case) =>
    placed.length === SUSPECTS.length;

/** What you have to put together right now. */
export function asked(game: Case): QuestionId | undefined {
    const next = (ids: readonly QuestionId[]) =>
        ids.find((id) => !game.solved.includes(id));
    if (game.segment === 'past')
        return placedAll(game) ? next(['camera']) : undefined;
    if (game.segment === 'think') return next(THINK);
    return game.segment === 'fill' ? next(FILL) : undefined;
}

const AFTER: Partial<Record<QuestionId, Segment>> = {
    camera: 'think',
    three: 'gate',
    tell: 'done',
};
export function answer(
    game: Case,
    id: QuestionId,
    pieces: readonly string[],
): { game: Case; right: boolean; reply: Line; help: boolean } {
    const { right, reply } = judge(questionOf(game.culprit, id), pieces);
    if (!right) {
        const missed = (game.missed[id] ?? 0) + 1;
        return {
            game: { ...game, missed: { ...game.missed, [id]: missed } },
            right,
            reply,
            help: id !== 'camera' && missed >= HELP_AFTER,
        };
    }
    if (asked(game) !== id) return { game, right, reply, help: false };
    return {
        game: {
            ...game,
            solved: [...game.solved, id],
            segment: AFTER[id] ?? game.segment,
        },
        right,
        reply,
        help: false,
    };
}

export const goBehind = (game: Case): Case =>
    game.segment === 'gate' ? { ...game, segment: 'call' } : game;

/* The call */

export const wordsOf = (line: number) => CALL[line].en.split(' ');
const wordId = (line: number, word: number) => `${line}:${word}`;
export const hears = (game: Case, line: number, word: number) =>
    game.heard.includes(wordId(line, word));
export const hear = (game: Case, line: number, word: number): Case =>
    hears(game, line, word)
        ? game
        : { ...game, heard: [...game.heard, wordId(line, word)] };

/** Where the words of a key are in its line. */
export function keyWords({ line, words }: (typeof KEYS)[number]) {
    const plain = (text: string) => text.replace(/[^\w' ]/g, '');
    const all = wordsOf(line).map(plain);
    const want = words.split(' ');
    const from = all.findIndex((_, i) =>
        want.every((word, j) => all[i + j] === word),
    );
    return want.map((_, j) => from + j);
}
/** Something in this part that you did not hear, and need. */
export const misses = (game: Case, part: number) =>
    KEYS.some(
        (key) =>
            (PARTS[part] as readonly number[]).includes(key.line) &&
            keyWords(key).some((word) => !hears(game, key.line, word)),
    );
/** The caller goes on, or says it again. After the last part nobody is there any more. */
export function nextPart(game: Case): Case {
    if (game.segment !== 'call' || misses(game, game.part)) return game;
    return game.part === PARTS.length - 1
        ? { ...game, segment: 'fill' }
        : { ...game, part: game.part + 1 };
}
export const partBack = (game: Case): Case => ({
    ...game,
    part: Math.max(0, game.part - 1),
});

/** What you are doing right now, for the line that is always on the screen. */
export function goalOf(game: Case): Goal | undefined {
    const { segment } = game;
    if (segment === 'papers') return foundAll(game) ? 'tape' : 'papers';
    if (segment === 'past') return placedAll(game) ? 'door' : 'past';
    if (segment === 'call') return 'listen';
    return segment === 'done' ? undefined : segment;
}

/** What is written on the papers in this game. */
export const textOf = (culprit: Suspect, who: Suspect) =>
    papers(culprit).find((paper) => paper.who === who)!;
