import { expect, it } from 'vitest';
import {
    findingOf,
    findingsOf,
    mainFinding,
} from '@/features/practice/utils/findings';
import { noMarks } from '@/features/practice/utils/reader';
import { group, paper, question, result, section } from './fixtures';

const answer = [{ start: 40, end: 60 }];
const find = (...highlights: [number, number][]) =>
    findingOf(
        true,
        answer,
        highlights.map(([start, end]) => ({ start, end })),
        200,
    );

it('tells who found the sentence from who did not', () => {
    expect(find([59, 70])).toBe('found');
    expect(find([60, 70])).toBe('missed');
    expect(find([0, 10], [30, 41])).toBe('found');
});

it('says nothing without a highlight that tells something', () => {
    expect(find()).toBeNull();
    // A quarter still counts, more does not.
    expect(find([20, 70])).toBe('found');
    expect(find([20, 71])).toBeNull();
    expect(find([20, 71], [0, 3])).toBe('missed');
});

it('says nothing about right answers and unknown places', () => {
    expect(findingOf(false, answer, answer, 200)).toBeNull();
    expect(findingOf(true, [], answer, 200)).toBeNull();
});

it('needs three questions that say the same', () => {
    expect(mainFinding(['found', 'found', 'missed', 'missed'])).toBeNull();
    expect(mainFinding(['found', 'found', 'found', 'missed'])).toBe('found');
    expect(mainFinding(['missed', 'missed', 'missed'])).toBe('missed');
});

it('looks at wrong answers only, part by part', () => {
    const test = paper({
        sections: [
            section(
                'READING_PASSAGE_1',
                [
                    group(
                        'MCQ_SINGLE',
                        [1, 2, 3].map((n) => question(n)),
                    ),
                ],
                { passage: 'word '.repeat(50) },
            ),
        ],
    });
    const wrong = { choices: ['B'], correct: false, points: 0 };
    const outcome = result(
        {},
        {
            'q-1': { ...wrong, evidence: answer },
            'q-2': { ...wrong, choices: [], evidence: answer },
            'q-3': { evidence: answer },
        },
        test,
    );
    const marks = (sectionId: string) => ({
        ...noMarks,
        sectionId,
        revision: 1,
        highlights: [{ start: 45, end: 50, color: 'PINK' as const, note: '' }],
    });
    expect([
        ...findingsOf(outcome, test, [marks('s-READING_PASSAGE_1')]),
    ]).toEqual([['q-1', 'found']]);
    expect(findingsOf(outcome, test, [marks('another')]).size).toBe(0);
});

it('finds nothing in the highlights of a writing task', () => {
    const test = paper();
    const [, , writing] = test.sections;
    const outcome = result(
        {},
        {
            'w-1': {
                choices: ['B'],
                correct: false,
                points: 0,
                evidence: answer,
            },
        },
        test,
    );
    const marks = {
        ...noMarks,
        sectionId: writing.id,
        revision: 1,
        highlights: [{ start: 45, end: 50, color: 'PINK' as const, note: '' }],
    };
    expect(findingsOf(outcome, test, [marks]).size).toBe(0);
});
