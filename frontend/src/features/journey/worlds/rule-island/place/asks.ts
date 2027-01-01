/** Sentences to put together on the island: which ones are right, and why each answer is what it is. */
import type { Line, Text } from '../../../data/types';
import { sentence, type Question } from '../../../street/logic/sentence';

/** What a wrong sentence is taken for. */
export type Slip = {
    /** The whole sentence, without its end. */
    is?: readonly string[];
    /** Or this piece is in it. */
    piece?: string;
    /** Nothing is wrong, only something is missing: it does not count. */
    free?: boolean;
    line: Line;
    why: Text;
};
export type Ask<Id extends string = string> = Omit<Question<Id>, 'wrong'> & {
    /** Why the right answer is right. */
    right: Text;
    /** The answer is only to be heard, so it is not said with the rest. */
    quiet?: boolean;
    /** The first one that fits. The last one fits everything. */
    wrong: readonly Slip[];
};

const plain = (text: string) => text.toLowerCase().replace(/[.?!]+$/, '');

export type Verdict = {
    right: boolean;
    /** Counts as a mistake. */
    miss: boolean;
    reply: Line;
    why: Text;
    /** Right so far, only something is missing. */
    free?: boolean;
    /** What Bu has said. */
    text: string;
};
export function judge(ask: Ask, pieces: readonly string[]): Verdict {
    const text = sentence(ask, pieces);
    const right = [ask.answer, ...(ask.also ?? [])].some(
        (answer) => plain(sentence(ask, answer)) === plain(text),
    );
    if (right)
        return { right, miss: false, reply: ask.reply, why: ask.right, text };
    const slip =
        ask.wrong.find(
            ({ is, piece }) =>
                (!is && !piece) ||
                is?.some((each) => plain(each) === plain(text)) ||
                (!!piece && pieces.includes(piece)),
        ) ?? ask.wrong[ask.wrong.length - 1];
    return {
        right,
        miss: !slip.free,
        free: slip.free,
        reply: slip.line,
        why: slip.why,
        text,
    };
}

/** One of a few things to choose, with the reason for each. */
export type Choice = {
    id: string;
    /** What Bu wants to know. */
    ask: Text;
    /** Why this helps. */
    so?: Text;
    options: readonly {
        text: Text;
        right?: boolean;
        why: Text;
        line?: Line;
    }[];
};
