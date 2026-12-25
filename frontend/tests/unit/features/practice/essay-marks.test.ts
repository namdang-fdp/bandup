import { expect, it } from 'vitest';
import { markEssay } from '@/features/practice/utils/essay-marks';

const fix = (quote: string) => ({ quote, replacement: '', explanation: '' });
const better = (quote: string) => ({ quote, text: '', explanation: '' });

function mark(essay: string, quotes: string[], upgrade?: string) {
    const pieces = markEssay(essay, {
        corrections: quotes.map(fix),
        upgrade: upgrade === undefined ? null : better(upgrade),
    });
    expect(pieces.map(({ text }) => text).join('')).toBe(essay);
    return pieces;
}
const marked = (...args: Parameters<typeof mark>) =>
    mark(...args)
        .filter(({ correction }) => correction !== undefined)
        .map(({ correction, text }) => [correction, text]);

it('gives equal quotes one place each, in the order of the essay', () => {
    const pieces = mark('I go. I go. I go.', ['I go', 'I go']);
    expect(pieces.map(({ correction }) => correction)).toEqual([
        0,
        undefined,
        1,
        undefined,
    ]);
});

it('looks from the start again for one that came out of order', () => {
    expect(marked('one two three', ['three', 'one'])).toEqual([
        [1, 'one'],
        [0, 'three'],
    ]);
});

it('marks only the first of two that overlap', () => {
    expect(marked('He go to school', ['He go', 'go to'])).toEqual([
        [0, 'He go'],
    ]);
});

it('leaves out what is not in the essay', () => {
    expect(marked('Dear Lan', ['dear lan', '', 'Lan'])).toEqual([[2, 'Lan']]);
    expect(mark('', ['Lan'], 'Dear')).toEqual([]);
});

it('keeps line breaks and characters that mean something elsewhere', () => {
    expect(marked('Hi $& (you)\n\nBye', ['(you)\n\nBye'])).toEqual([
        [0, '(you)\n\nBye'],
    ]);
});

it('shows both marks where a correction is in the better passage', () => {
    const pieces = mark('A b c d', ['b', 'c d'], 'b c');
    expect(
        pieces.map(({ text, correction, upgraded }) => [
            text,
            correction,
            upgraded,
        ]),
    ).toEqual([
        ['A ', undefined, false],
        ['b', 0, true],
        [' ', undefined, true],
        ['c', 1, true],
        [' d', 1, false],
    ]);
    expect(pieces.filter((piece) => piece.endsCorrection)).toHaveLength(2);
    expect(pieces.filter((piece) => piece.endsUpgrade)).toHaveLength(1);
});
