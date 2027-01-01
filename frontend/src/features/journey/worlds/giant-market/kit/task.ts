/** What you are asked: a sentence to put together, or one of a few things to choose. */
import type { Line, Text } from '../../../data/types';
import { sentence, type Question } from '../../../street/logic/sentence';

export type Reaction = {
    /** What somebody says to it. */
    lines: readonly Line[];
    /** Why, about this very sentence. */
    reason: Text;
    /** Good English that leaves something out or means something else: it costs nothing. */
    free?: boolean;
    /** What is seen: the chapter knows what it means. */
    shows?: string;
};
/** A wrong sentence that somebody reacts to. `when` gets the whole sentence. */
export type Slip = Reaction & { when: RegExp };

type Base = {
    id: string;
    /** Why you say this, and what for. */
    why: Text;
    /** A short name over it. */
    item: Text;
    /** The page of the notebook that helps. */
    page: number;
    /** Why the right one is right. */
    reason: Text;
    /** Seconds to answer. Afterwards it goes on without a limit. */
    limit?: number;
};
export type Say = Base &
    Pick<
        Question,
        'meaning' | 'start' | 'rest' | 'end' | 'pieces' | 'answer' | 'also'
    > & {
        kind: 'say';
        /** The pieces are whole sentences: nothing is added to them. */
        whole?: boolean;
        slips: readonly Slip[];
        /** Any other wrong sentence. */
        other: Reaction;
    };
export type Option = {
    text: string;
    right?: boolean;
    /** What this one means, when more than one is right. */
    meaning?: string;
} & Partial<Reaction>;
export type Pick3 = Base & {
    kind: 'pick';
    /** What the right one means. Shown after the answer. */
    meaning: string;
    /** The sentence around the gap, with ___ in it. */
    frame?: string;
    options: readonly Option[];
    /** What is not one of the options' own reactions. */
    other?: readonly Line[];
};
export type Task = Say | Pick3;

export type Verdict = Reaction & {
    right: boolean;
    said: string;
    meaning?: string;
};

/** Two bottles of milk, please. Please, two bottles of milk. But: Please hold the ladder. */
const withComma = (text: string) =>
    text
        .replace(/(?<!^) please([.?!])$/, ', please$1')
        .replace(/^Please (?=(a|an|one|two|three|bottles) )/, 'Please, ');

/** The sentence, or the choice in its frame. */
export const saidOf = (task: Task, pieces: readonly string[]) =>
    task.kind === 'say'
        ? task.whole
            ? pieces.join(' ')
            : withComma(sentence(task, pieces))
        : (task.frame?.replace('___', pieces[0]) ?? pieces[0]);
export const rightOf = (task: Task) =>
    task.kind === 'say'
        ? task.answer
        : [task.options.find(({ right }) => right)!.text];

export function check(task: Task, pieces: readonly string[]): Verdict {
    const said = saidOf(task, pieces);
    const good = {
        right: true,
        said,
        lines: [],
        reason: task.reason,
        meaning: task.meaning,
    };
    if (task.kind === 'pick') {
        const option = task.options.find(({ text }) => text === pieces[0]);
        if (option?.right)
            return { ...good, meaning: option.meaning ?? task.meaning };
        return {
            right: false,
            said,
            lines: option?.lines ?? task.other ?? [],
            reason: option?.reason ?? task.reason,
            shows: option?.shows,
        };
    }
    const same = (answer: readonly string[]) =>
        answer.length === pieces.length &&
        answer.every((piece, i) => piece === pieces[i]);
    if ([task.answer, ...(task.also ?? [])].some(same)) return good;
    const slip = task.slips.find(({ when }) => when.test(said)) ?? task.other;
    return { ...slip, right: false, said };
}

/** As the word bar wants it. */
export const questionOf = (task: Say): Question => ({
    ...task,
    reply: { who: 'bu', en: '', vi: '' },
    wrong: [],
});
