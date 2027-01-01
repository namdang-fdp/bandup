/** Sentences you put together and answers you choose, with a reason for each of them. */
import type { Line, Text } from '../../../../data/types';
import { sentence, type Question } from '../../../../street/logic/sentence';

/** What somebody makes of one sentence that is not the one you need. */
export type Slip = {
    /** Every way to say it. Without any it is for all the rest. */
    pieces?: readonly (readonly string[])[];
    line: Line;
    /** What is the matter with it, in short. */
    note: Text;
};
export type Ask<Id extends string = string> = Omit<
    Question<Id>,
    'wrong' | 'reply'
> & {
    /** All that is said after the right one. */
    replies: readonly Line[];
    /** Why this is how you say it. */
    because: Text;
    slips: readonly Slip[];
};
const same = (a: readonly string[], b: readonly string[]) =>
    a.length === b.length && a.every((piece, i) => piece === b[i]);

export type Answer = {
    right: boolean;
    /** What Bu has said. */
    line: Line;
    replies: readonly Line[];
    note: Text;
};
export function answerTo(ask: Ask, pieces: readonly string[]): Answer {
    const right = [ask.answer, ...(ask.also ?? [])].some((answer) =>
        same(answer, pieces),
    );
    const line: Line = {
        who: 'bu',
        en: sentence(ask, pieces),
        vi: right ? ask.meaning : '',
    };
    if (right) return { right, line, replies: ask.replies, note: ask.because };
    const slip = ask.slips.find(
        (each) => !each.pieces || each.pieces.some((own) => same(own, pieces)),
    )!;
    return { right, line, replies: [slip.line], note: slip.note };
}
/** For `WordBar`, which only needs what is on offer. */
export const questionOf = (ask: Ask): Question => ({
    ...ask,
    reply: ask.replies[0],
    wrong: [],
});

/** Say one of these. */
export type Pick<Id extends string = string> = {
    id: Id;
    /** Whom you answer. */
    asked: Text;
    why: Text;
    options: readonly (Text & {
        right?: boolean;
        note: Text;
        replies?: readonly Line[];
    })[];
};
