// Must read words as TextPolicy.java of the backend does. The server alone decides the score.

/** What Java calls \s, which is less than JavaScript's, and every other space. */
const space = String.raw`\t-\r \p{Z}`;

/** Empty when nothing but punctuation is left. Case, accents and punctuation do not matter. */
export const normalize = (text: string) =>
    text
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        // A time may be written 9:30 or 9.30.
        .replace(/(?<=\d):(?=\d)/g, '.')
        // A dot before a digit is a decimal point, so 3.5 is not 35.
        .replace(/\.(?!\d)|(?<=\p{L})\./gu, '')
        .replace(new RegExp(String.raw`[^\p{L}\p{Nd}.${space}]`, 'gu'), '')
        .replace(new RegExp(`[${space}]+`, 'gu'), ' ')
        .trim();

/** Hyphens separate words, so well-known equals well known. */
export const wordsOf = (text: string) =>
    text
        .split(new RegExp(String.raw`[${space}\p{Pd}]+`, 'u'))
        .filter((word) => normalize(word));

/**
 * What ends a word while typing. Not every kind of space: some Vietnamese input methods type a
 * narrow one (U+202F) and delete it again.
 */
const typedBreak = /[ \u00a0\p{Pd}]/u;

export const endsWord = (text: string) => typedBreak.test(text);

type Boxes = {
    typed: string[];
    words: string[];
    /** Boxes that are filled in already and cannot be typed in. */
    fixed: Set<number>;
};

/** The next box to type in after `from`, or `from` when it is the last. */
export function nextBox({ words, fixed }: Boxes, from: number, step = 1) {
    for (let i = from + step; i >= 0 && i < words.length; i += step)
        if (!fixed.has(i)) return i;
    return from;
}

/** A space or hyphen was typed in box `at`: ends that word, wherever the caret was. */
export function endWord(boxes: Boxes, at: number, value: string) {
    const word = value.replace(new RegExp(typedBreak, 'gu'), '');
    // The hyphen in "well - known" comes when the next box is still empty.
    const stay = !word && !/[ \u00a0]/.test(value);
    const { words, fixed } = boxes;
    if (word && normalize(word) !== normalize(words[at]))
        // Who types straight on also types the words that are given before this one.
        for (let i = at - 1; fixed.has(i); i--)
            if (normalize(word) === normalize(words[i]))
                return { typed: boxes.typed.with(at, ''), at };
    return {
        typed: boxes.typed.with(at, word),
        at: stay ? at : nextBox(boxes, at),
    };
}

/** Several words arrived at once in box `at`: pasted, dictated or swiped. One goes in each box. */
export function spread(boxes: Boxes, at: number, text: string) {
    const { words, fixed } = boxes;
    const typed = [...boxes.typed];
    const pieces = wordsOf(text);
    if (pieces.length > 1 && pieces.length === words.length) {
        pieces.forEach((piece, i) => {
            if (!fixed.has(i)) typed[i] = piece;
        });
        return { typed, at: nextBox(boxes, words.length, -1) };
    }
    let last = at;
    let box = at;
    typed[at] = '';
    for (const piece of pieces) {
        // The words that are given may or may not be among them.
        while (fixed.has(box) && normalize(words[box]) !== normalize(piece))
            box++;
        if (box >= words.length) break;
        if (!fixed.has(box)) {
            typed[box] = piece;
            last = box;
        }
        box++;
    }
    return {
        typed,
        at: endsWord(text.slice(-1)) ? nextBox(boxes, last) : last,
    };
}
