/** Sentences from pieces, as this factory wants them: a reason for every answer, right or wrong. */
import type { Line, Pose, Text, Who } from '../../../data/types';
import { sentence, type Question } from '../../../street/logic/sentence';

export const t = (en: string, vi: string): Text => ({ en, vi });
export const say = (who: Who, en: string, vi: string): Line => ({
    who,
    en,
    vi,
});

/** What somebody hears when this piece, or this order, is in the sentence. */
export type Slip = {
    when: string | ((pieces: readonly string[]) => boolean);
    line?: Line;
    /** Nobody says anything: what happens is the answer. */
    quiet?: boolean;
    why: string;
};
export type Ask<Id extends string = string> = {
    id: Id;
    /** Who listens, and the faces they make. */
    to: Who;
    faces?: { right: Pose; wrong: Pose };
    /** What it is about, and why it is said now. */
    item: Text;
    why: Text;
    pieces: readonly string[];
    answer: readonly string[];
    also?: readonly (readonly string[])[];
    /** A comma comes after this piece, unless it is the last one. */
    comma?: string;
    /** How it ends. Without it, it is a question. */
    end?: '.' | '!';
    meaning: string;
    /** In Vietnamese: why this is right, and what to look at when the order is wrong. */
    right: string;
    order: string;
    slips: readonly Slip[];
    /** The page of the notebook. */
    page: number;
};

/** For `WordBar`, `sentence` and the list of spoken sentences. */
export const questionOf = (ask: Ask): Question => ({
    ...ask,
    reply: say(ask.to, '', ''),
    wrong: [],
});

/** The sentence these pieces make. */
export const spokenBy = (ask: Ask, pieces: readonly string[]) =>
    sentence(
        ask,
        pieces.map((piece, i) =>
            piece === ask.comma && i < pieces.length - 1 ? `${piece},` : piece,
        ),
    );

const big = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** They repeat how it began. */
const echo = (who: Who, [first]: readonly string[]) =>
    say(who, `${big(first)}...?`, 'Hả? Nói lại đi!');

export function judgeAsk(
    ask: Ask,
    pieces: readonly string[],
): { right: boolean; line?: Line; why: string } {
    const right = [ask.answer, ...(ask.also ?? [])].some(
        (each) => each.join('|') === pieces.join('|'),
    );
    if (right) return { right, why: ask.right };
    const slip = ask.slips.find(({ when }) =>
        typeof when === 'string' ? pieces.includes(when) : when(pieces),
    );
    if (slip)
        return {
            right,
            line: slip.line ?? (slip.quiet ? undefined : echo(ask.to, pieces)),
            why: slip.why,
        };
    const short = pieces.length < ask.answer.length;
    return {
        right,
        line: echo(ask.to, pieces),
        why: short ? `Câu còn thiếu mảnh. ${ask.order}` : ask.order,
    };
}
