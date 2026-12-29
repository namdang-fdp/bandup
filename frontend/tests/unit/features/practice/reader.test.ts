import { expect, it } from 'vitest';
import {
    erase,
    limits,
    mergeMarks,
    noMarks,
    paint,
    strike,
    trimmed,
    wordAt,
    type Highlight,
    type MarkContent,
} from '@/features/practice/utils/reader';
import { readPassage } from '@/lib/exam/passage-text';

const at = (
    start: number,
    end: number,
    color: Highlight['color'] = 'YELLOW',
    note = '',
): Highlight => ({ start, end, color, note });
const content = (changes: Partial<MarkContent>): MarkContent => ({
    ...noMarks,
    ...changes,
});

it('makes one of what touches in the same colour, with both notes', () => {
    const old = [at(0, 5, 'YELLOW', 'một'), at(8, 12, 'YELLOW', 'hai')];
    expect(paint(old, at(4, 9))).toEqual([at(0, 12, 'YELLOW', 'một\nhai')]);
    expect(paint([at(0, 5)], at(5, 7))).toEqual([at(0, 7)]);
    expect(paint([at(0, 5)], at(6, 7))).toEqual([at(0, 5), at(6, 7)]);
});

it('lets another colour win, and keeps the note of what it covers', () => {
    expect(paint([at(0, 10, 'YELLOW', 'ghi')], at(4, 6, 'PINK'))).toEqual([
        at(0, 4, 'YELLOW', 'ghi'),
        at(4, 6, 'PINK'),
        at(6, 10),
    ]);
    expect(paint([at(3, 5, 'YELLOW', 'ghi')], at(0, 9, 'PINK'))).toEqual([
        at(0, 9, 'PINK', 'ghi'),
    ]);
});

it('never loses a note that has no room', () => {
    const long = at(0, 5, 'YELLOW', 'x'.repeat(300));
    const other = at(8, 12, 'YELLOW', 'y'.repeat(300));
    const all = paint([long, other], at(3, 10));
    expect(all).toEqual([{ ...long, end: 8 }, other]);
});

it('takes the colour off a part', () => {
    expect(erase([at(0, 10, 'GREEN', 'ghi')], at(4, 6))).toEqual([
        at(0, 4, 'GREEN', 'ghi'),
        at(6, 10, 'GREEN'),
    ]);
    expect(erase([at(0, 10), at(20, 22)], at(0, 10))).toEqual([at(20, 22)]);
});

it('leaves out the space around a selection', () => {
    expect(trimmed('a  bc \n', { start: 1, end: 7 })).toEqual({
        start: 3,
        end: 5,
    });
    expect(trimmed('a  b', { start: 1, end: 3 })).toBeNull();
});

it('keeps a word with its own sentence', () => {
    const { text, blocks } = readPassage(
        '# Title\n\nIt rained. The *old\nferry* sank! Nobody saw.',
    );
    const start = text.indexOf('old');
    expect(wordAt(text, blocks, { start, end: start + 9 })).toEqual({
        text: 'old ferry',
        sentence: 'The old ferry sank!',
        start,
    });
    expect(wordAt(text, blocks, { start: 0, end: 12 })).toBeNull();
    expect(
        wordAt('x'.repeat(99), [{ start: 0, end: 99 }], { start: 0, end: 81 }),
    ).toBeNull();
});

it('rules options out and lets them back in', () => {
    const once = strike({}, 'q', 'A');
    expect(strike(once, 'q', 'B')).toEqual({ q: ['A', 'B'] });
    expect(strike(once, 'q', 'A')).toEqual({});
});

it('puts what changed here on top of what another device saved', () => {
    const word = (start: number) => ({ text: 'w', sentence: 's', start });
    const base = content({
        highlights: [at(0, 5), at(10, 15)],
        scratch: 'chung',
        struck: { q1: ['A'], q2: ['A'] },
        words: [word(1), word(2)],
    });
    const mine = content({
        highlights: [at(0, 5), at(20, 25, 'PINK')],
        scratch: 'chung mình',
        struck: { q2: ['A', 'B'] },
        words: [word(2), word(3)],
    });
    const theirs = content({
        highlights: [at(0, 5), at(10, 15), at(22, 30, 'GREEN', 'kia')],
        scratch: 'chung kia',
        struck: { q1: ['A'], q2: ['A'], q3: ['C'] },
        words: [word(1), word(2), word(4)],
    });
    expect(mergeMarks(base, mine, theirs)).toEqual({
        highlights: [at(0, 5), at(20, 25, 'PINK'), at(25, 30, 'GREEN', 'kia')],
        scratch: 'chung kia\nchung mình',
        struck: { q2: ['A', 'B'], q3: ['C'] },
        words: [word(2), word(4), word(3)],
    });
    expect(mergeMarks(base, base, theirs)).toEqual(theirs);
    expect(mergeMarks(base, mine, base)).toEqual(mine);
});

it('stays within the limits when two devices filled them', () => {
    const spots = (from: number) =>
        Array.from({ length: 150 }, (_, i) =>
            at(from + i * 4, from + i * 4 + 1),
        );
    const merged = mergeMarks(
        noMarks,
        content({ highlights: spots(0), scratch: 'a'.repeat(4000) }),
        content({ highlights: spots(2), scratch: 'b'.repeat(4000) }),
    );
    expect(merged.highlights).toHaveLength(limits.highlights);
    expect(merged.scratch).toHaveLength(limits.scratch);
});
