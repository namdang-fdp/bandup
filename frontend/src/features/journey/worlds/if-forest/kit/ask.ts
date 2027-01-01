/** Sentences with "If": what counts as right, what you hear when it is wrong, and why. */
import type { Line, Pose, Text, Who } from '../../../data/types';

export type Wrong = {
    /** One of these was used. */
    pieces: readonly string[];
    line: Line;
    why: Text;
};
export type Ask = {
    id: string;
    /** Who listens, and how they look: at first, after a wrong one. */
    to: { who: Who; pose: Pose; wrong: Pose };
    item: Text;
    /** What Bu wants, and what this is good for. Never how to say it. */
    why: Text;
    /** In the order they lie there. */
    pieces: readonly string[];
    answer: readonly string[];
    also?: readonly (readonly string[])[];
    meaning: string;
    reply?: Line;
    wrong: readonly Wrong[];
    /** Why it is right. */
    because: Text;
    /** The page of the notebook that helps. */
    page: number;
    /** You can say it into the microphone too: then it is the nearest of these. The first is right. */
    aloud?: readonly [string, ...string[]];
};

const close = (words: string) => (/[.!?]$/.test(words) ? words : `${words}.`);
/** The sentence as Bu says it, with a comma after the part with "If" when that comes first. */
export function spoken(pieces: readonly string[]) {
    const [first, second, ...rest] = pieces;
    const words =
        first === 'If' && rest.length
            ? `If ${second}, ${rest.join(' ')}`
            : pieces.join(' ').replace(/(?<=\S )If\b/g, 'if');
    return close(words.charAt(0).toUpperCase() + words.slice(1));
}
/** Every form that is right, and what you hear back, for the voices. */
export const voicesOf = ({
    answer,
    also = [],
    meaning,
    reply,
    wrong,
}: Ask): Line[] => [
    ...[answer, ...also].map((pieces): Line => ({
        who: 'bu',
        en: spoken(pieces),
        vi: meaning,
    })),
    ...(reply ? [reply] : []),
    ...wrong.map(({ line }) => line),
];

const same = (a: readonly string[], b: readonly string[]) =>
    a.length === b.length && a.every((piece, i) => piece === b[i]);

export function judge(
    ask: Ask,
    pieces: readonly string[],
): { right: boolean; reply?: Line; why: Text } {
    if ([ask.answer, ...(ask.also ?? [])].some((each) => same(each, pieces)))
        return { right: true, reply: ask.reply, why: ask.because };
    const found = ask.wrong.find((each) =>
        each.pieces.some((piece) => pieces.includes(piece)),
    );
    if (found) return { right: false, reply: found.line, why: found.why };
    // Whoever listens says the beginning again, and waits for the rest.
    const start = spoken(pieces.slice(0, 2)).replace(/[.!?]$/, '');
    return {
        right: false,
        reply: { who: ask.to.who, en: `${start}...?`, vi: 'Rồi sao nữa?' },
        why:
            pieces.length < ask.answer.length
                ? {
                      en: 'Something is missing. Use the condition and the result.',
                      vi: 'Câu còn thiếu. Cần đủ hai phần: điều kiện và kết quả.',
                  }
                : ask.pieces.includes('If')
                  ? {
                        en: 'The condition goes right after "If": what has to happen first?',
                        vi: 'Ngay sau "If" là điều kiện: chuyện nào phải có trước?',
                    }
                  : {
                        en: 'All the words are right, but not in this order.',
                        vi: 'Đúng mảnh rồi, nhưng chưa đúng thứ tự.',
                    },
    };
}
