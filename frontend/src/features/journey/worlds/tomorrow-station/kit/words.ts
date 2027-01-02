import type { Line, Text, Who } from '../../../data/types';
import type { Question } from '../../../street/logic/sentence';

const by =
    (who: Who) =>
    (en: string, vi: string, more?: Pick<Line, 'pose' | 'bu'>): Line => ({
        who,
        en,
        vi,
        ...more,
    });
export const bu = by('bu');
export const ngan = by('ngan');
export const khang = by('khang');
export const thu = by('thu');
export const ba = by('ba');
export const scribble = by('scribble');

export const text = (en: string, vi: string): Text => ({ en, vi });
/** The same in both languages, like a number. */
export const same = (both: string): Text => ({ en: both, vi: both });

/** The little panel that says why: in the notebook it is found again. */
export type Reason = {
    right: boolean;
    text: Text;
    line?: Line;
    /** In place of “why this is right”. */
    title?: Text;
};

/** A sentence to put together, and why it is right. */
export type Puzzle = Omit<Question, 'reply' | 'wrong'> & {
    /** Who hears it, and repeats what made no sense. */
    hears: Who;
    /** What they answer to one wrong piece, and why it does not fit. Without a piece: to anything. */
    wrong: readonly { piece?: string; line?: Line; why: Text }[];
    because: Text;
};

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** What you hear after these pieces. Somebody who understood nothing repeats how it began. */
export function judge(
    { answer, also = [], wrong, because, hears }: Puzzle,
    pieces: readonly string[],
): { right: boolean; why: Text; reply?: Line } {
    const right = [answer, ...also].some(
        (each) =>
            each.length === pieces.length &&
            each.every((piece, i) => piece === pieces[i]),
    );
    if (right) return { right, why: because };
    const found =
        wrong.find(({ piece }) => piece && pieces.includes(piece)) ??
        wrong.find(({ piece }) => !piece);
    return {
        right,
        why: found?.why ?? because,
        reply: found?.line ?? {
            who: hears,
            en: `${capital(pieces[0] ?? '')}...?`,
            vi: '',
        },
    };
}
/** What `WordBar` wants to know. */
export const toQuestion = (puzzle: Puzzle): Question => ({
    ...puzzle,
    reply: { who: puzzle.hears, en: '', vi: '' },
    wrong: [],
});
