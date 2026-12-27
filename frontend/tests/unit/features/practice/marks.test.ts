import { expect, it } from 'vitest';
import {
    formatScore,
    marksOf,
    rawScore,
    totalOf,
    writingScore,
} from '@/features/practice/utils/marks';
import { result, score, skipped, succeeded, ungraded, wrong } from './fixtures';

it('writes a scaled score the way the exam does', () => {
    expect(formatScore(score({ scaledScore: 7, scale: 'VSTEP_10' }))).toBe(
        '7.0/10',
    );
    expect(
        formatScore(score({ scaledScore: 6.5, scale: 'IELTS_BAND_9' })),
    ).toBe('6.5');
    expect(formatScore(score())).toBeNull();
});

it('writes half a mark, but no needless zeros', () => {
    expect(rawScore(score({ rawScore: 7.5, maxScore: 10 }))).toBe('7.5/10');
    expect(rawScore(score({ rawScore: 7, maxScore: 10 }))).toBe('7/10');
});

it('tells wrong from left out, and half right from both', () => {
    const marks = marksOf(
        result(
            {},
            {
                'l-1': wrong,
                'l-2': skipped,
                'r-1': {
                    choices: ['A', 'C'],
                    correct: false,
                    points: 1,
                    maxPoints: 2,
                },
                'w-1': ungraded,
            },
        ),
    );
    expect(Object.fromEntries(marks)).toEqual({
        'l-1': 'wrong',
        'l-2': 'blank',
        'r-1': 'partly',
        'r-2': 'right',
        'w-1': 'ungraded',
    });
});

it('counts a typed answer as an answer, but not spaces', () => {
    const marks = marksOf(
        result(
            {},
            {
                'l-1': { ...skipped, text: 'station' },
                'l-2': { ...skipped, text: '  ' },
            },
        ),
    );
    expect(marks.get('l-1')).toBe('wrong');
    expect(marks.get('l-2')).toBe('blank');
});

it('never counts a grade of writing as questions', () => {
    const essay = score({ skill: 'WRITING', rawScore: 6, maxScore: 10 });
    expect(totalOf(result({ scores: [essay] }))).toEqual({
        right: '0',
        total: '0',
        missed: 0,
    });
    expect(totalOf(result({ scores: [score(), essay] }))).toEqual({
        right: '7',
        total: '10',
        missed: 3,
    });
    // Neither is speaking.
    const spoken = score({ skill: 'SPEAKING', rawScore: 6.5, maxScore: 9 });
    expect(totalOf(result({ scores: [score(), spoken] })).missed).toBe(3);
    expect(writingScore(essay)).toBe('6.0/10');
    const marks = marksOf(
        result({}, { 'w-1': { ...ungraded, grading: succeeded() } }),
    );
    expect(marks.get('w-1')).toBe('graded');
});
