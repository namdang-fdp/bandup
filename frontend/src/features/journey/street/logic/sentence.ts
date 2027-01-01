/** Sentences put together from pieces, and the time for them: the rules, without anything to see. */
import type { Line, Text } from '../../data/types';

export type Question<Id extends string = string> = {
    id: Id;
    /** What Bu holds. */
    item: Text;
    /** Why Bu asks this. Never says how. */
    why: Text;
    /** The whole question in Vietnamese, once it is said. */
    meaning: string;
    /** The part that is already said. With it, only one piece fits behind it. */
    start?: string;
    /** How the sentence ends. Without it, it is a question. */
    end?: '.' | '!';
    /** The pieces on offer, in the order they lie there. */
    pieces: readonly string[];
    answer: readonly string[];
    reply: Line;
    /** What a wrong question is taken for: the first one whose piece was used. */
    wrong: readonly { piece?: string; line: Line }[];
    /** The page of the notebook that helps. */
    page: number;
};

/** So many wrong tries at one question make the notebook blink. */
export const HELP_AFTER = 2;

/** What you say with these pieces, as a sentence. */
export function sentence(
    { start, end }: Pick<Question, 'start' | 'end'>,
    pieces: readonly string[],
) {
    const words = [start, ...pieces].filter(Boolean).join(' ');
    const text = words.charAt(0).toUpperCase() + words.slice(1);
    const stop = end ?? '?';
    return text.endsWith(stop) ? text : `${text.replaceAll(stop, '')}${stop}`;
}

export function judge(
    question: Question,
    pieces: readonly string[],
): { right: boolean; reply: Line } {
    const right =
        pieces.length === question.answer.length &&
        pieces.every((piece, i) => piece === question.answer[i]);
    if (right) return { right, reply: question.reply };
    const found = question.wrong.find(
        ({ piece }) => !piece || pieces.includes(piece),
    );
    return { right, reply: (found ?? question.wrong[0]).line };
}

/** Seconds for a question of many pieces, and for one where only the end is missing. */
const TIME = { tiles: 25, tag: 15 };

export type Limit = { total: number; left: number };
/** How long you have for a question. The first one of all takes as long as you like. */
export function limitOf(
    { start }: Pick<Question, 'start'>,
    first: boolean,
    timed: boolean,
): Limit | undefined {
    if (first || !timed) return;
    const total = start ? TIME.tag : TIME.tiles;
    return { total, left: total };
}
/** `over` is true once. After that there is no limit any more. */
export function count(
    limit: Limit | undefined,
    dt: number,
): { limit?: Limit; over: boolean } {
    if (!limit) return { over: false };
    const left = limit.left - dt;
    return left > 0
        ? { limit: { ...limit, left }, over: false }
        : { over: true };
}
