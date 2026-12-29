import { expect, it } from 'vitest';
import {
    nameOf,
    suggestions,
    takenBy,
    unitsOf,
} from '@/features/practice/utils/parts';
import { paper, part } from './part-fixtures';

const tests = [paper('t-1', 'Test 1')];
const none = takenBy([]);
const read = takenBy(
    ['READING_PASSAGE_1', 'READING_PASSAGE_2'].map((partCode) => ({
        testId: 't-1',
        partCode,
        rawScore: null,
        maxScore: null,
        submittedAt: '2026-12-01T00:00:00Z',
    })),
);

it('reads a numbered title as no name', () => {
    for (const title of [null, ' ', 'Passage 1', 'Part 2', 'Writing Task 1'])
        expect(nameOf(part('s', 'READING_PASSAGE_1', { title }))).toBeNull();
    expect(
        nameOf(part('s', 'READING_PASSAGE_1', { title: 'Part of the sea' })),
    ).toBe('Part of the sea');
});

it('counts a card as done only when all its parts are', () => {
    const [both] = unitsOf(tests, 'READING', [1, 2], read);
    expect(both.done).toBe(true);
    expect(both.score).toBeUndefined();
    expect(unitsOf(tests, 'READING', [1, 3], read)).toEqual([]);
});

it('suggests never practised skills before the one left longest', () => {
    const found = suggestions(tests, none, [], {
        READING: '2026-12-20T00:00:00Z',
        LISTENING: null,
    });
    expect(found.map(({ reason }) => reason.kind)).toEqual([
        'NEVER',
        'LONG_AGO',
    ]);
    const older = suggestions(tests, none, [], {
        READING: '2026-12-20T00:00:00Z',
        LISTENING: '2026-12-12T00:00:00Z',
    });
    expect(older[0].unit.parts[0].skill).toBe('LISTENING');
});

it('suggests nothing done, and nothing it knows nothing about', () => {
    expect(suggestions(tests, read, [], { READING: null })).toEqual([]);
    expect(suggestions(tests, none, [], {})).toEqual([]);
});
