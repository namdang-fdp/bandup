import { expect, it } from 'vitest';
import {
    collectionsOf,
    seriesOf,
    suggestedTests,
} from '@/features/practice/utils/collections';

const tests = [
    'Cambridge IELTS 9 – Test 2',
    'Cambridge IELTS 18 – Test 2',
    'Chuyến tàu sớm',
    'Cambridge IELTS 18 – Test 1',
    'VSTEP Collection - Đề 1',
].map((title, i) => ({ id: `t-${i}`, title }));

it('groups by book, the newest first, and keeps titles that name none', () => {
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
