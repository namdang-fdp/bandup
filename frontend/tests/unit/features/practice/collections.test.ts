import { expect, it } from 'vitest';
import {
    collectionsOf,
    seriesOf,
    suggestedTests,
} from '@/features/practice/utils/collections';

const booked = (title: string, book?: string, bookTest?: number) => ({
    title,
    examCode: book?.startsWith('VSTEP') ? 'VSTEP' : 'IELTS',
    book: book ?? null,
    bookTest: bookTest ?? null,
});
const tests = [
    booked('Second of nine', 'Cambridge IELTS 9', 2),
    booked('Second of eighteen', 'Cambridge IELTS 18', 2),
    booked('Chuyến tàu sớm'),
    booked('First of eighteen', 'Cambridge IELTS 18', 1),
    booked('VSTEP đầu', 'VSTEP Collection', 1),
].map((test, i) => ({ id: `t-${i}`, ...test }));

it('groups by book, the newest first, and keeps the tests of no book', () => {
    const books = collectionsOf(tests, 'Đề khác');
    expect(books.map((book) => book.name)).toEqual([
        'VSTEP Collection',
        'Cambridge IELTS 18',
        'Cambridge IELTS 9',
        'Đề khác',
    ]);
    expect(books[1].tests.map((entry) => entry.label)).toEqual([
        'Test 1',
        'Test 2',
    ]);
    expect(books[0].tests[0].label).toBe('Đề 1');
    expect(books[3].tests[0].test.title).toBe('Chuyến tàu sớm');
});

it('suggests what is not taken, from the book last worked on first', () => {
    const books = collectionsOf(tests, 'Đề khác');
    const ids = suggestedTests(books, new Map([['t-1', 'done']]), 't-1').map(
        (entry) => entry.test.id,
    );
    expect(ids).toEqual(['t-3', 't-4', 't-0', 't-2']);
    expect(suggestedTests(books, new Map(), undefined)[0].test.id).toBe('t-4');
});

it('makes one series of the books that differ only by their number', () => {
    const series = seriesOf(collectionsOf(tests, 'Đề khác'));
    expect(series.map((one) => one.name)).toEqual([
        'VSTEP Collection',
        'Cambridge IELTS',
        'Đề khác',
    ]);
    expect(series[1].books.map((book) => book.name)).toEqual([
        'Cambridge IELTS 18',
        'Cambridge IELTS 9',
    ]);
});
