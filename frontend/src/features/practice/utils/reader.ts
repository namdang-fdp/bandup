import type { Span } from '@/lib/exam/passage-text';
import type { PaperSection, SectionMarks } from '../api/attempts';

/** Parts whose text can be marked. */
export const takesMarks = ({ skill }: Pick<PaperSection, 'skill'>) =>
    skill === 'READING' || skill === 'WRITING';

/** What a learner leaves on one passage. */
export type MarkContent = Pick<
    SectionMarks,
    'highlights' | 'scratch' | 'struck' | 'words'
>;
export type Highlight = MarkContent['highlights'][number];
export type Word = MarkContent['words'][number];
export type MarkColor = Highlight['color'];

export const markColors: MarkColor[] = ['YELLOW', 'GREEN', 'PINK'];

/** What the API takes. */
export const limits = {
    highlights: 200,
    note: 500,
    scratch: 5000,
    words: 100,
    word: 80,
    sentence: 500,
};

export const noMarks: MarkContent = {
    highlights: [],
    scratch: '',
    struck: {},
    words: [],
};

export const contentOf = ({
    highlights,
    scratch,
    struck,
    words,
}: MarkContent): MarkContent => ({ highlights, scratch, struck, words });

const same = (one: unknown, other: unknown) =>
    JSON.stringify(one) === JSON.stringify(other);

export const touches = (one: Span, other: Span) =>
    one.start < other.end && one.end > other.start;

/** A span without another one: nothing, one piece or two. */
const without = <Piece extends Span>(piece: Piece, hole: Span): Piece[] =>
    touches(piece, hole)
        ? [
              { ...piece, end: hole.start },
              { ...piece, start: hole.end },
          ].filter(({ start, end }) => start < end)
        : [piece];

/** The note stays with the first piece, for it was written once. */
const cut = (highlight: Highlight, hole: Span): Highlight[] =>
    without(highlight, hole).map((piece, i) =>
        i ? { ...piece, note: '' } : piece,
    );

/** One note after the other. Null when that is more than a note may hold. */
function joinNotes(notes: string[]) {
    const joined = [...new Set(notes.filter(Boolean))].join('\n');
    return joined.length > limits.note ? null : joined;
}

/**
 * Highlights a part of the text. What it touches in the same colour becomes one with it, another
 * colour gives way. Notes never get lost: a highlight whose note has no room stays as it is.
 */
export function paint(
    highlights: Highlight[],
    {
        start,
        end,
        color,
        note = '',
    }: Omit<Highlight, 'note'> & { note?: string },
): Highlight[] {
    let fresh = { start, end, color, note };
    const kept: Highlight[] = [];
    const blocked: Span[] = [];
    for (const old of highlights) {
        const joins =
            old.color === color && old.start <= end && old.end >= start;
        const covered = old.start >= start && old.end <= end;
        if (!joins && !covered) {
            kept.push(...cut(old, { start, end }));
            continue;
        }
        const joined = joinNotes(
            old.start < fresh.start
                ? [old.note, fresh.note]
                : [fresh.note, old.note],
        );
        if (joined === null) {
            kept.push(old);
            blocked.push(old);
            continue;
        }
        fresh = { ...fresh, note: joined };
        if (joins)
            fresh = {
                ...fresh,
                start: Math.min(fresh.start, old.start),
                end: Math.max(fresh.end, old.end),
            };
    }
    const pieces = blocked.reduce<Highlight[]>(
        (all, hole) => all.flatMap((piece) => without(piece, hole)),
        [fresh],
    );
    return [
        ...kept,
        ...pieces.map((piece, i) => (i ? { ...piece, note: '' } : piece)),
    ].sort((a, b) => a.start - b.start);
}

/** Takes the colour off a part of the text. */
export const erase = (highlights: Highlight[], hole: Span) =>
    highlights.flatMap((highlight) => cut(highlight, hole));

/** The selected letters without the space around them. Null when nothing is left. */
export function trimmed(text: string, { start, end }: Span): Span | null {
    const letters = text.slice(start, end);
    const from = start + letters.length - letters.trimStart().length;
    const to = from + letters.trim().length;
    return from < to ? { start: from, end: to } : null;
}

/** A word to look up later, with the sentence it stands in. Null when it is more than a phrase. */
export function wordAt(
    text: string,
    blocks: Span[],
    { start, end }: Span,
): Word | null {
    if (end - start > limits.word) return null;
    const flat = (letters: string) => letters.replace(/\s/g, ' ');
    const block = blocks.find((one) => one.start <= start && one.end >= end);
    if (!block) return null;
    // A line break ends no sentence.
    const whole = flat(text.slice(block.start, block.end));
    const at = start - block.start;
    const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });
    const sentence = [...sentences.segment(whole)].find(
        ({ index, segment }) => index <= at && index + segment.length > at,
    )!.segment;
    return {
        text: flat(text.slice(start, end)),
        sentence: sentence.trim().slice(0, limits.sentence).toWellFormed(),
        start,
    };
}

export const spanOf = ({ start, text }: Word): Span => ({
    start,
    end: start + text.length,
});

/** Rules an option out, or lets it back in. */
export function strike(
    struck: MarkContent['struck'],
    question: string,
    key: string,
): MarkContent['struck'] {
    const { [question]: old = [], ...others } = struck;
    const next = old.includes(key)
        ? old.filter((other) => other !== key)
        : [...old, key];
    return next.length ? { ...others, [question]: next } : others;
}

function mergeText(base: string, mine: string, theirs: string) {
    if (mine === base || theirs.includes(mine)) return theirs;
    if (theirs === base || mine.includes(theirs)) return mine;
    return `${theirs}\n${mine}`.slice(0, limits.scratch).toWellFormed();
}

/** What changed here since `base`, on top of what another device has saved meanwhile. */
export function mergeMarks(
    base: MarkContent,
    mine: MarkContent,
    theirs: MarkContent,
): MarkContent {
    const missing = <Item>(from: Item[], other: Item[]) =>
        from.filter((item) => !other.some((one) => same(one, item)));
    const highlights = missing(mine.highlights, base.highlights).reduce(
        (all, highlight) => {
            const painted = paint(all, highlight);
            return painted.length > limits.highlights ? all : painted;
        },
        missing(theirs.highlights, missing(base.highlights, mine.highlights)),
    );
    const words = missing(theirs.words, missing(base.words, mine.words));
    const struck = { ...theirs.struck };
    for (const id of new Set([
        ...Object.keys(base.struck),
        ...Object.keys(mine.struck),
    ])) {
        if (same(base.struck[id], mine.struck[id])) continue;
        if (mine.struck[id]) struck[id] = mine.struck[id];
        else delete struck[id];
    }
    return {
        highlights,
        scratch: mergeText(base.scratch, mine.scratch, theirs.scratch),
        struck,
        words: [
            ...words,
            ...missing(missing(mine.words, base.words), words),
        ].slice(0, limits.words),
    };
}
